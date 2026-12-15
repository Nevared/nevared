import { DatabaseSync } from "node:sqlite";
export function localDb(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec("pragma journal_mode=WAL");
  function prepare(query, args = []) {
    const exec = () => db.prepare(query);
    return {
      bind: (...a) => prepare(query, a),
      run() {
        const { changes } = exec().run(...args);
        return { meta: { changes } };
      },
      first: () => exec().get(...args),
      all: () => ({ results: exec().all(...args) }),
    };
  }
  return {
    prepare,
    batch(list) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const r = list.map((s) => s.run());
        db.exec("COMMIT");
        return r;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    close() {
      db.close();
    },
  };
}
