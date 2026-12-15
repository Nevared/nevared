import { execFileSync, spawn } from "node:child_process";
import { preview } from "./serve.mjs";
import { once } from "node:events";
import assert from "node:assert/strict";
const run = (...args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
delete process.env.LOCAL_BATCH_PREVIEW;
run("export-public.mjs");
run("tools/check.mjs");
run("--test", "test.mjs", "tests/commerce.mjs");
if (!process.argv.includes("--build-only")) {
  const local = preview().listen(0, "127.0.0.1");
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
      }),
      "exit",
    );
    assert.equal(status, 0);
  } finally {
    local.close();
  }
  run("tests/orders.mjs");
  run("tools/measure.mjs");
}
