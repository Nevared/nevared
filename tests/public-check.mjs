import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { pages } from "../store/pages.mjs";
const origin = process.argv[2] || "http://127.0.0.1:4533";
const remote = origin.startsWith("https://");
const b = await chromium.launch({ channel: "chrome" }),
  ctx = await b.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    hasTouch: true,
    reducedMotion: "reduce",
  });
const p = await ctx.newPage();
p.setDefaultTimeout(remote ? 18000 : 6500);
const errors = [],
  audit = [],
  times = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (
    r.status() >= 400 &&
    r.url().startsWith(origin) &&
    !r.url().includes("/unlock")
  )
    errors.push([r.status(), r.url()]);
});
const go = async (route) => {
  const resp = await p.goto(origin + route);
  assert.equal(resp.status(), 200, route);
  await p.locator("h1").waitFor();
  await p.locator("body[data-ready]").waitFor();
};
const click = (css) => p.locator(css).first().click();
const val = async (css) => p.locator(css).first().innerText();
const fill = (name, value) =>
  p
    .locator('[name="' + name + '"]')
    .first()
    .fill(value);
const sizes = process.env.QUICK ? [390, 1440] : [320, 390, 768, 1440];
const routes = Object.keys(pages).map((k) => (k ? "/" + k + "/" : "/"));
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
mkdirSync("test-results", { recursive: true });
try {
  if (
    remote &&
    ["https://v3.nevared.pages.dev", "https://main.nevared.pages.dev"].includes(
      origin,
    ) &&
    process.env.REVIEW === "1"
  ) {
    const login = await ctx.request.post(origin + "/unlock", {
      form: { key: readFileSync(".local/v3/review.txt", "utf8") },
      maxRedirects: 0,
    });
    assert.equal(login.status(), 303);
  }
  for (let width of sizes) {
    await p.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    for (const route of routes) {
      if (remote && width === 1440 && process.env.QUICK && route !== "/")
        continue;
      await go(route);
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images]
            .filter((im) => !im.closest("dialog"))
            .map(async (im) => {
              im.loading = "eager";
              await im.decode();
            }),
        );
      });
      let results = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
      ]);
      if (results[0] > 1) errors.push([width, route, "overflow", results[0]]);
      if (route === "/") {
        times.push([width, results[1]]);
        await p.screenshot({ path: "test-results/hero-" + width + ".png" });
      }
      if (!remote && width === 390 && !process.env.QUICK) {
        await p.evaluate(readFileSync(axePath, "utf8"));
        let findings = await p.evaluate(async () => {
          const r = await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
            },
          });
          return r.violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target.join(" ")).slice(0, 5),
          ]);
        });
        if (findings.length) audit.push([route, findings]);
      }
      if (width === 390 && (await p.locator(".gallery").count())) {
        for (const thumb of await p.locator(".thumbs button").all()) {
          await thumb.click();
          await p.locator(".photo img").evaluate((i) => i.decode());
          assert.equal(await thumb.getAttribute("aria-pressed"), "true");
        }
        await click(".photo");
        await p.locator("dialog[open]").waitFor();
        await click("dialog button");
      }
    }
    console.log(width, "layouts checked", errors.slice(0, 3));
  }
  writeFileSync(
    "test-results/summary.json",
    JSON.stringify({ times, audit, errors }, null, 2),
  );
  console.log(
    "Homepage samples",
    times,
    "axe violations",
    JSON.stringify(audit).slice(0, 650),
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await go("/");
  await click("#menu");
  await click('nav a[href="/calculator/"]');
  await p.locator("body[data-ready]").waitFor();
  assert.equal(await val("#monthly"), "$467.10");
  await fill("daily", "0");
  assert.equal(await val("#n-payback"), "No payback");
  await fill("daily", "10");
  await fill("count", "3");
  assert.equal(await p.locator("#estimate [name=method]").count(), 0);
  assert.equal(await p.locator('[name="venue"]').count(), 1);
  await fill("days", "25");
  await p.locator("body[data-ready]").waitFor();
  assert.equal(await val("#monthly"), "$3,892.50");
  await click("#choose");
  await p.waitForURL("**/cart/");
  await p.locator(".sum").waitFor();
  assert.match(await val(".sum"), /3,147/);
  await go("/stations/12/");
  await click(".add button");
  await go("/accessories/");
  await click(".add button");
  await go("/cart/");
  assert.equal(await p.locator(".cartRow").count(), 3);
  await p.fill('[data-qty="8"]', "1");
  await p.press('[data-qty="8"]', "Tab");
  await p.locator(".sum").waitFor();
  assert.match(await val(".sum"), /2,248/);
  await click('[data-remove="bank"]');
  await click("#share");
  await p.waitForFunction(() =>
    document.querySelector("#toast").innerText.includes("copied"),
  );
  await go("/preorder/?slots=12&qty=3");
  assert.equal(await val("#total"), "$3,447");
  await p.selectOption("#plan select", "custom");
  assert.equal(await val("#total"), "Quote required");
  await go("/demo/");
  for (const t of ["Rentals", "Stations", "Locations", "Pricing"])
    await p.getByRole("button", { name: t, exact: true }).click();
  assert.match(await val("#guest"), /\$6/);
  await fill("hourly", "4");
  assert.match(await val("#guest"), /\$4/);
  await fill("charge", "25");
  assert.match(await val("#guest"), /\$25/);
  await click("#apply");
  await p.selectOption("#device", "1");
  assert.equal(await p.inputValue("[name=hourly]"), "4");
  await p.selectOption("#location", "1");
  assert.equal(await p.inputValue("[name=hourly]"), "6");
  await click("#reset");
  await p.locator(".chart").waitFor();
  if (
    (origin === "http://127.0.0.1:" + new URL(origin).port && !remote) ||
    (origin === "https://v3.nevared.pages.dev" &&
      process.env.WRITE_FIXTURES === "1")
  ) {
    for (const path of ["contact", "support", "bulk", "checkout"]) {
      await go("/" + path + "/");
      for (const [k, v] of Object.entries({
        name: "NevaRed QA",
        email: "qa@example.invalid",
        message: "Fictional QA request",
        ...(path === "checkout" ? { zip: "33440" } : {}),
      }))
        await fill(k, v);
      if (path === "checkout") await p.check("[name=agree]");
      await click("form.stack button");
      await p.waitForURL("**/tracking/**");
      await p.locator("#copyKey").waitFor();
      assert.match(await val("#record"), /Request received/);
      if (path === "checkout") {
        p.once("dialog", (d) => d.accept());
        await click("#cancel");
        await p.getByText("Cancelled", { exact: true }).first().waitFor();
      }
      await click("#forget");
    }
    await go("/manage/");
    await fill(
      "secret",
      (!remote && process.env.LOCAL_VERIFY_KEY) ||
        readFileSync(".local/v3/manager.txt", "utf8"),
    );
    await click("#login button");
    await p.locator("#results article").first().waitFor();
    await click('[data-tab="Activity"]');
    await p.getByRole("heading", { name: "Store activity" }).waitFor();
    assert.match(await val("#adminBody"), /Equipment quote requests/);
    await click('[data-tab="Customers"]');
    assert.match(await val("#adminBody"), /qa@example.invalid/);
    await click('[data-tab="Batches"]');
    await p.locator("#month").waitFor();
    if (!remote && process.env.LOCAL_VERIFY_KEY) {
      const operation = async (selector) => {
        const done = p.waitForResponse(
          (r) => r.url() === origin + "/api/manage",
        );
        await click(selector);
        const r = await done;
        assert.equal(r.status(), 200, selector);
        await p.waitForFunction(
          () => !document.querySelector("#dashboard").inert,
        );
        return r.json();
      };
      const day = (n) =>
        new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
      await fill("cutoff", day(8));
      await fill("start", day(10));
      await fill("end", day(20));
      assert.equal(await p.locator("[name=qty-4]").count(), 0);
      await fill("qty-8", "3");
      await p.check("[name=enabled]");
      const saved = await operation("[data-submit=batch] button");
      assert.equal(saved.settings.batches["2027-02"].capacity["8"], 3);
      await fill("cents", "2100");
      const prices = await operation("[data-submit=accessory] button");
      assert.equal(prices.settings.accessories.bank, 2100);
      await click('[data-tab="Requests"]');
      await click("#results article summary");
      await fill("reply", "QA reply");
      const reply = await operation(
        "#results article [data-submit=reply] button",
      );
      assert.equal(reply.orders[0].reply, "QA reply");
      assert.equal(
        (await operation("[data-action=pause]")).settings.mode,
        "closed",
      );
      const download = p.waitForEvent("download");
      await click("#export");
      assert.match(
        readFileSync(await (await download).path(), "utf8"),
        /cancelled/,
      );
      console.log(
        "Manager capacity, accessory pricing, customer update, pause and accounting export passed",
      );
    }

    await click('[data-tab="Requests"]');
    await click('[data-action="sweep"]');
    await p.waitForFunction(() => !document.querySelector("#dashboard").inert);
    await click("#out");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(audit, []);
  console.log("Navigation, gallery, pricing, demo, cart and planner passed");
} finally {
  await b.close();
}
