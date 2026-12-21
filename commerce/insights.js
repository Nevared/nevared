// Keep counts only. Browser events are directional. Confirmed quotes and
// settlements come from durable orders, never client-supplied events.
const signals = new Set([
  "page_view",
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
    if (Object.keys(body).length !== 1 || !signals.has(body.type)) return false;
    const today = Math.floor(Date.now() / day);
    const row = await sql(
      "INSERT INTO activity(day,type,hits) VALUES(?,?,1) ON CONFLICT(day,type) DO UPDATE SET hits=hits+1 RETURNING hits",
      today,
      body.type,
    ).first();
    if (row.hits === 1)
      await sql("DELETE FROM activity WHERE day<?", start()).run();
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
      `SELECT count(*) AS requests,
        count(CASE WHEN json_extract(data,'$.kind')='order' THEN 1 END) AS quotes,
        count(CASE WHEN json_extract(data,'$.kind')='order' AND json_extract(data,'$.status') IN ('paid','delay','shipped') THEN 1 END) AS paid
        FROM records WHERE created>=?`,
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
    return {
      since: since * day,
      counts: Object.fromEntries(totals.map((t) => [t.type, t.hits])),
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
