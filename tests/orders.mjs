import { chromium } from "playwright";
import assert from "node:assert/strict";
import { create } from "../server.mjs";
import { once } from "node:events";
const { server, data, origin } = create({ port: 4289, key: "testing" });
server.listen(4289, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  const go = (path) => page.goto(origin + path);
  for (const [width, height] of [
    [1360, 940],
    [390, 844],
    [320, 740],
    [820, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of [
      "/",
      "/preorder",
      "/stations/4",
      "/stations/8",
      "/quote",
      "/marketplace",
      "/terms",
    ]) {
      await go(path);
      if (path === "/" && [1360, 390].includes(width))
        await page.screenshot({ path: "test-results/" + width + ".png", animations: "disabled" });
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push([width, path]);
    }
  }
  await go("/");
  console.log(await page.locator("output").allTextContents());
  await page.fill("[name=rentals]", "0");
  assert.equal(await page.locator("output").last().textContent(), "$0.00");
  await go("/admin");
  const submit = async (loc) => {
    await Promise.all([
      page.waitForNavigation(),
      page
        .locator(loc + " button")
        .first()
        .click(),
    ]);
  };
  await page.fill("[name=key]", "testing");
  await submit("form");
  console.log(
    await page
      .locator("main")
      .innerText()
      .then((t) => t.slice(0, 160)),
  );
  await page.locator("summary").first().click();
  const days = (n) =>
    new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  for (const [k, v] of Object.entries({
    qty8: "10",
    qty4: "3",
    cutoff: days(2),
    start: days(18),
    end: days(24),
  }))
    await page
      .locator("[name=" + k + "]")
      .first()
      .fill(v);
  await page.locator("[name=enabled]").first().check();
  await submit("details form");
  await go("/preorder");
  for (const [k, v] of Object.entries({
    qty: "2",
    name: "Demo",
    email: "demo@example.invalid",
    street: "Test",
    city: "Test",
    state: "FL",
    zip: "33440",
  }))
    await page.fill("[name=" + k + "]", v);
  await submit("#request");
  const url = page.url();
  console.log(url.split("/").slice(0, 4));
  await go("/admin");
  await page.locator("summary").filter({ hasText: "quote" }).click();
  await page.fill("[name=rate]", "12");
  await page.check("[name=confirm]");
  await submit('form[action="/admin/approve"]');
  await page.goto(url);
  await page.check("[name=terms]");
  await submit("form");
  console.log(
    await page
      .locator("main")
      .innerText()
      .then((t) => t.slice(0, 160)),
  );
  assert.equal(data.orders()[0].status, "paid");
  assert.equal(data.orders()[0].total, 172200);
  await submit("form");
  console.log(
    await page
      .locator("main")
      .innerText()
      .then((t) => t.slice(0, 160)),
  );
  assert.equal(data.orders()[0].status, "refunded");
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
