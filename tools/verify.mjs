import { execFileSync, spawn } from "node:child_process";
import { hash, random } from "../commerce/providers.js";
import { preview } from "./serve.mjs";
import { once } from "node:events";
import assert from "node:assert/strict";
const run = (...args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
delete process.env.LOCAL_BATCH_PREVIEW;
run("export-public.mjs");
run("tools/check.mjs");
run(
  "--test",
  "test.mjs",
  "tests/commerce.mjs",
  "tests/film.mjs",
  "tests/activation.mjs",
);
if (!process.argv.includes("--build-only")) {
  const key = random();
  const local = preview("dist", ":memory:", await hash(key)).listen(
    0,
    "127.0.0.1",
  );
  await once(local, "listening");
  try {
    const origin = "http://127.0.0.1:" + local.address().port;
    for (const path of [
      "/.local/admin.key",
      "/admin",
      "/pricing.json",
      "/server.mjs",
      "/archive/dist/",
    ])
      assert.equal((await fetch(origin + path)).status, 404);
    const [status] = await once(
      spawn(process.execPath, ["tests/public-check.mjs", origin], {
        stdio: "inherit",
        env: { ...process.env, LOCAL_VERIFY_KEY: key },
      }),
      "exit",
    );
    assert.equal(status, 0);
  } finally {
    local.close();
  }
  run("tests/plans.mjs");
  run("tests/practice.mjs");
  run("tests/orders.mjs");
  run("tools/measure.mjs");
  run("tests/studio.mjs");
}
