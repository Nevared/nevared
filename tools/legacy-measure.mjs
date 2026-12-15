import { preview } from "./serve.mjs";
import { once } from "node:events";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const local = preview().listen(0, "127.0.0.1");
await once(local, "listening");
const origin = process.argv[2] || "http://127.0.0.1:" + local.address().port;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(origin + "/");
  await p.waitForFunction(
    () => document.querySelector(".machine img").naturalWidth > 0,
  );
  const metrics = await p.evaluate(() => ({
    animation: getComputedStyle(document.querySelector(".machine"))
      .animationName,
    loadMs: Math.round(
      performance.getEntriesByType("navigation")[0].loadEventEnd,
    ),
    resourceBytes: performance
      .getEntriesByType("resource")
      .reduce((s, r) => s + r.encodedBodySize, 0),
    images: Array.from(document.images).map((i) => i.getAttribute("src")),
  }));
  assert.equal(metrics.animation, "appear");
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator(".machine")
      .evaluate((e) => getComputedStyle(e).animationName),
    "none",
  );
  await p.goto(origin + "/stations/8/");
  await p.click('[data-image="detail"]');
  await p.waitForFunction(
    () =>
      document.querySelector(".photo img").src.endsWith("detail.webp") &&
      document.querySelector(".photo img").naturalWidth > 0,
  );
  await p.click('[data-image="eight"]');
  await p.waitForFunction(
    () =>
      document.querySelector(".photo img").src.endsWith("eight.webp") &&
      document.querySelector(".photo img").naturalWidth > 0,
  );
  console.log(metrics);
} finally {
  await browser.close();
  local.close();
}
