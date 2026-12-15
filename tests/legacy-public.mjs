import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = process.argv[2] || "http://127.0.0.1:4519";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const ctx = await b.newContext({
    isMobile: true,
    hasTouch: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(origin))
      errors.push([r.url(), r.status()]);
  });
  const go = async (path) => {
    let r = await p.goto(origin + path);
    assert(r.ok(), path + " " + r.status());
    await p.locator("h1").first().waitFor();
  };
  for (const width of [390, 320, 768, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    for (const path of [
      "/",
      "/stations/4/",
      "/stations/8/",
      "/marketplace/",
      "/preorder/?slots=4&qty=3",
      "/terms/",
    ]) {
      await go(path);
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        errors.push([width, path, "overflow"]);
      if (width === 390 && (path === "/" || path.includes("/preorder"))) {
        await p.screenshot({
          path:
            path === "/" ? "test-results/phone.png" : "test-results/plan.png",
          animations: "disabled",
        });
      }
      if (path.includes("/preorder"))
        assert.equal(await p.locator("#total").textContent(), "$2,097.00");
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await go("/");
  await p.tap("#menu");
  await p.tap('nav a[href="/#calculator"]');
  assert.equal(await p.locator(".calc output").last().textContent(), "$405.00");
  await p.fill("[name=rentals]", "200");
  assert.equal(await p.locator(".calc output").last().textContent(), "$810.00");
  await p.tap(".pitch a.btn:not(.ghost)");
  await p.waitForFunction(
    () => document.querySelector("#total")?.textContent === "$849.00",
  );
  await p.fill("#units", "2");
  assert.equal(await p.locator("#total").textContent(), "$1,698.00");
  await p.tap("#copy");
  await p.waitForFunction(
    () => document.querySelector("#notice").textContent.length > 0,
  );
  console.log(await p.locator("#notice").textContent());
  await p.selectOption("#model", "custom");
  assert.equal(await p.locator("#total").textContent(), "Quote required");
  assert.deepEqual(errors, []);
  console.log("Public storefront tests passed");
} finally {
  await b.close();
}
