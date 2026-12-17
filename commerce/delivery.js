import { validMailId } from "./providers.js";
// Messages and order transitions commit together. Keep recipient addresses
// and tracking tokens out of delivery reports and error logs.
export function delivery(sql, provider, env) {
  const live = env.STAGE === "production";
  const scoped = live || env.MAIL_MODE === "test";
  const prefix = live ? "mp" : "mt";
  const record = (id, outcome, ref = null) =>
    sql(
      "INSERT OR REPLACE INTO mail_attempts VALUES(?,?,?,?)",
      id,
      Date.now(),
      outcome,
      ref,
    ).run();
  async function flush() {
    const queue = (
      await sql(
        "SELECT * FROM outbox WHERE due<=? AND tries<8 AND (?=0 OR (substr(id,1,2)=? AND (?=1 OR recipient=?))) ORDER BY due,rowid LIMIT 5",
        Date.now(),
        Number(scoped),
        prefix,
        Number(live),
        env.TEST_INBOX || "",
      ).all()
    ).results;
    for (const m of queue) {
      const claim = await sql(
        "UPDATE outbox SET tries=tries+1,due=? WHERE id=? AND tries=? AND due<=?",
        Date.now() + Math.min(3600, 60 * 2 ** m.tries) * 1000,
        m.id,
        m.tries,
        Date.now(),
      ).run();
      if (!claim.meta.changes) continue;
      if (scoped && !validMailId(m.id, live)) {
        await sql("UPDATE outbox SET tries=8 WHERE id=?", m.id).run();
        await record(m.id, "expired");
        continue;
      }
      try {
        const ref = await provider.mail(m);
        await record(m.id, "accepted", typeof ref === "string" ? ref : null);
      } catch (error) {
        await record(
          m.id,
          Number.isInteger(error?.mailStatus)
            ? "HTTP " + error.mailStatus
            : "unconfirmed",
        );
        continue;
      }
      await sql(
        "DELETE FROM outbox WHERE id=? AND tries=?",
        m.id,
        m.tries + 1,
      ).run();
    }
  }
  async function problems() {
    return (
      await sql(
        "SELECT id,subject,tries,due,outcome FROM outbox LEFT JOIN mail_attempts USING(id) WHERE tries>0 ORDER BY tries DESC,due LIMIT 20",
      ).all()
    ).results;
  }
  async function retry(id) {
    if (scoped && !validMailId(id, live)) return false;
    const result = await sql(
      "UPDATE outbox SET tries=0, due=0 WHERE id=? AND tries>=8 AND due<=?",
      id,
      Date.now(),
    ).run();
    return result.meta.changes === 1;
  }
  return { flush, problems, retry };
}
