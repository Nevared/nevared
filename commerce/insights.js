// Keep counts only. Browser events are directional. Confirmed quotes and
// settlements come from durable orders, never client-supplied events.
const signals = new Set([
  "page_view",
  "phone",
  "desktop",
  "direct",
  "referral",
  "campaign",
  "search",
  "social",
  "starter",
  "standard",
  "product_view",
  "demo_start",
  "demo_complete",
  "model_open",
  "calculator_used",
  "add_to_cart",
  "checkout_start",
]);
const day = 86400000;
export function insights(sql) {
  const start = () => Math.floor(Date.now() / day) - 29;
  async function count(body) {
    const list =
      Object.keys(body).length === 1 && Array.isArray(body.types)
        ? body.types
        : Object.keys(body).length === 1 && typeof body.type === "string"
          ? [body.type]
          : null;
    if (!list || list.length < 1 || list.length > 5) return false;
    const unique = [...new Set(list)];
    if (!unique.every((t) => signals.has(t))) return false;
    const today = Math.floor(Date.now() / day);
    let prune = false;
    for (const type of unique) {
      const row = await sql(
        "INSERT INTO activity(day,type,hits) VALUES(?,?,1) ON CONFLICT(day,type) DO UPDATE SET hits=hits+1 RETURNING hits",
        today,
        type,
      ).first();
      if (row.hits === 1) prune = true;
    }
    if (prune) await sql("DELETE FROM activity WHERE day<?", start()).run();
    return true;
  }
  async function report() {
    const since = start();
    const totals = (
      await sql(
        "SELECT type,sum(hits) AS hits FROM activity WHERE day>=? GROUP BY type",
        since,
      ).all()
    ).results;
    const orders = await sql(
      `WITH summary AS (
      SELECT created,json_extract(data,'$.status') AS state,json_extract(data,'$.kind') AS kind,
        json_extract(data,'$.direct') AS direct,json_extract(data,'$.end') AS deadline,
        json_extract(data,'$.reply') AS reply,json_extract(data,'$.lines[0].plan') AS plan,
        json_extract(data,'$.lines[0].qty') AS qty,json_extract(data,'$.total') AS total,
        json_extract(data,'$.shipping') AS freight,json_extract(data,'$.tax') AS tax FROM records
      ), flagged AS (
       SELECT *, created>=? AS recent, created>=? AND state IN ('paid','delay','shipped') AS kept FROM summary)
       SELECT count(*) FILTER(WHERE recent) AS requests,
        count(*) FILTER(WHERE recent AND kind='order' AND direct IS NULL) AS quotes,
        count(*) FILTER(WHERE kept) AS paid,
        coalesce(sum(total-freight-tax) FILTER(WHERE kept),0) AS sales,
        coalesce(sum(tax) FILTER(WHERE kept),0) AS tax,
        coalesce(sum(qty) FILTER(WHERE kept AND plan='starter'),0) AS starter,
        coalesce(sum(qty) FILTER(WHERE kept AND plan='standard'),0) AS standard,
        count(*) FILTER(WHERE state='refunded' AND recent) AS refunded,
        count(*) FILTER(WHERE state IN ('paid','delay')) AS pending,
        count(*) FILTER(WHERE state IN ('paid','delay') AND deadline<=date('now','+7 days')) AS urgent,
        count(*) FILTER(WHERE kind='support' AND state='received' AND reply IS NULL) AS support FROM flagged`,
      since * day,
      since * day,
    ).first();
    const queue = await sql(
      "SELECT count(*) AS waiting, count(CASE WHEN tries>=8 THEN 1 END) AS blocked, count(CASE WHEN due<? AND tries<8 THEN 1 END) AS overdue FROM outbox",
      Date.now() - 900000,
    ).first();
    const last = await sql(
      "SELECT checked,errors FROM jobs WHERE id=1",
    ).first();
    const mail = await sql(
      "SELECT count(*) AS accepted FROM mail_attempts WHERE updated>=? AND outcome='accepted'",
      since * day,
    ).first();
    const today = Math.floor(Date.now() / day);
    const dailyRows = (
      await sql(
        "SELECT day, hits FROM activity WHERE type='page_view' AND day>=? ORDER BY day",
        today - 13,
      ).all()
    ).results;
    const dailyMap = new Map(dailyRows.map((r) => [r.day, r.hits]));
    const daily = Array.from({ length: 14 }, (_, i) => {
      const d = today - 13 + i;
      return { day: d, hits: dailyMap.get(d) || 0 };
    });
    return {
      since: since * day,
      counts: Object.fromEntries(totals.map((t) => [t.type, t.hits])),
      daily,
      orders,
      queue,
      last: last || null,
      accepted: mail.accepted,
    };
  }
  async function pulse(errors) {
    await sql(
      "INSERT OR REPLACE INTO jobs(id,checked,errors) VALUES(1,?,?)",
      Date.now(),
      errors,
    ).run();
  }
  return { count, report, pulse };
}
