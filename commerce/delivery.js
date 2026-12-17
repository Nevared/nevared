// Messages and order transitions commit together. Keep recipient addresses
// and tracking tokens out of delivery reports and error logs.
export function delivery(sql, provider) {
  async function flush() {
    const queue = (
      await sql(
        "SELECT * FROM outbox WHERE due<=? AND tries<8 ORDER BY due,rowid LIMIT 5",
        Date.now(),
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
      try {
        await provider.mail(m);
      } catch {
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
        "SELECT id,subject,tries,due FROM outbox WHERE tries>0 ORDER BY tries DESC,due LIMIT 20",
      ).all()
    ).results;
  }
  async function retry(id) {
    const result = await sql(
      "UPDATE outbox SET tries=0, due=0 WHERE id=? AND tries>=8 AND due<=?",
      id,
      Date.now(),
    ).run();
    return result.meta.changes === 1;
  }
  return { flush, problems, retry };
}
