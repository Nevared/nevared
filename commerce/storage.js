// Add schema changes in a single D1 batch. The marker and indexes must land
// atomically. A failed upgrade preserves all existing rows and can retry.
const schema = [
  "CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)",
  "CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, version INTEGER, secret TEXT UNIQUE, data TEXT, created INTEGER)",
  "CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS guard (ok INTEGER NOT NULL CHECK(ok=1))",
  "CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, recipient TEXT, subject TEXT, body TEXT, tries INTEGER DEFAULT 0, due INTEGER)",
  "CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, hits INTEGER, expires INTEGER)",
  "CREATE UNIQUE INDEX IF NOT EXISTS payment_intent_idx ON records(json_extract(data,'$.intent')) WHERE json_extract(data,'$.intent') IS NOT NULL",
  "CREATE INDEX IF NOT EXISTS checked_idx ON records(coalesce(json_extract(data,'$.checked'),0),created) WHERE json_extract(data,'$.status') IN ('creating','pending','refunding','delay','paid')",
  "CREATE INDEX IF NOT EXISTS created_idx ON records(created)",
  "CREATE INDEX IF NOT EXISTS mail_idx ON outbox(due)",
  "CREATE INDEX IF NOT EXISTS limit_idx ON limits(expires)",
];
const initialized = new WeakSet();
export async function initialize(db, sql, initial) {
  if (!initialized.has(db)) {
    // An additive schema marker avoids repeated DDL for each Workers binding.
    const installed = await sql(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='commerce_schema_1'",
    ).first();
    if (!installed)
      await db.batch([
        db.prepare(
          "CREATE TABLE IF NOT EXISTS commerce_schema_1 (version INTEGER)",
        ),
        ...schema.map((s) => db.prepare(s)),
        sql(
          "INSERT OR IGNORE INTO settings VALUES(1,1,?)",
          JSON.stringify(initial),
        ),
      ]);
    if (
      !(await sql(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='mail_attempts'",
      ).first())
    )
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS mail_attempts (id TEXT PRIMARY KEY, updated INTEGER, outcome TEXT, provider_id TEXT)",
        )
        .run();
    if (
      !(await sql(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='activity'",
      ).first())
    )
      await db.batch([
        db.prepare(
          "CREATE TABLE IF NOT EXISTS activity(day INTEGER NOT NULL, type TEXT NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(day,type))",
        ),
        db.prepare(
          "CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, checked INTEGER NOT NULL, errors INTEGER NOT NULL)",
        ),
      ]);
    initialized.add(db);
  }
}
