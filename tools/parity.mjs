import { chromium } from "playwright";
import { preview } from "./serve.mjs";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const roots = ["archive/dist", "dist"];
const servers = roots.map((r) => preview(r).listen(0, "127.0.0.1"));
await Promise.all(servers.map((s) => once(s, "listening")));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 860 },
      reducedMotion: "reduce",
    });
    for (const path of [
      "/",
      "/stations/8/",
      "/stations/4/",
      "/marketplace/",
      "/preorder/?slots=4&qty=2",
      "/terms/",
    ]) {
      const hashes = [];
      for (const srv of servers) {
        await page.goto("http://127.0.0.1:" + srv.address().port + path);
        await page.evaluate(async () => {
          await Promise.all(
            Array.from(document.images)
              .filter((i) => !!i.src)
              .map((i) => {
                i.loading = "eager";
                return i.decode();
              }),
          );
          await document.fonts.ready;
        });
        const shot = await page.screenshot({
          fullPage: true,
          animations: "disabled",
        });
        hashes.push(createHash("sha256").update(shot).digest("hex"));
      }
      assert.equal(hashes[0], hashes[1], path + " at " + width);
      console.log("Identical full page", width, path);
    }
    await page.close();
  }
} finally {
  await browser.close();
  servers.forEach((s) => s.close());
}
