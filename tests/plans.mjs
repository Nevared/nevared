import assert from "node:assert/strict";
import { chromium } from "playwright";
import { once } from "node:events";
import { preview } from "../tools/serve.mjs";
const local = preview().listen(0, "127.0.0.1");
await once(local, "listening");
const base = "http://127.0.0.1:" + local.address().port;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const go = async (path) => {
    await p.goto(base + path);
    await p.waitForSelector("body[data-ready]");
  };
  const fill = async (obj) => {
    for (const [k, v] of Object.entries(obj))
      await p.fill('[name="' + k + '"]', v);
  };
  const submit = async (data) => {
    await fill({
      name: "Preview Buyer",
      email: "preview@example.invalid",
      ...data,
    });
    if (await p.locator("[name=agree]").count()) await p.check("[name=agree]");
    await p.click("form.stack button");
    await p.waitForSelector("#copyKey");
    assert(!(await p.locator("#pay").count()));
  };
  await go("/");
  assert.deepEqual(
    await p
      .locator("main > section")
      .evaluateAll((els) =>
        els
          .slice(0, 5)
          .map((el) =>
            el.querySelector("h1,h2").innerText.replace(/\s+/g, " "),
          ),
      ),
    [
      "Your station. Your business.",
      "Power on the move.",
      "Run your numbers.",
      "Choose your plan.",
      "Inside the NevaRed 8.",
    ],
  );
  assert.doesNotMatch(
    await p.innerText(".hero"),
    /commission|processing|preorder|shipping/i,
  );
  assert.equal(await p.locator(".bundleRows").count(), 0);
  assert.equal(await p.inputValue("#estimate [name=plan]"), "standard");
  assert.equal(await p.innerText("#sample-total"), "$6.00");
  for (const route of [
    "/stations/4/",
    "/downloads/nevared-4.pdf",
    "/studio/nevared-4.glb.gz",
  ])
    assert.equal((await p.request.get(base + route)).status(), 404);
  await go("/pricing/");
  assert.equal(await p.locator(".bundleRows").count(), 0);
  for (const [qty, a, b] of [
    [1, "$849", "$1,099"],
    [3, "$2,457", "$3,147"],
    [5, "$3,995", "$4,995"],
    [10, "$7,790", "$9,490"],
    [20, "Custom quote", "Custom quote"],
  ]) {
    await p.click('[data-quantity="' + qty + '"]');
    assert.deepEqual(await p.locator("[data-price]").allTextContents(), [a, b]);
  }
  await p.fill("#bundleQty", "7");
  assert.equal(await p.locator("[data-saving]").first().innerText(), "—");
  assert.equal(
    await p.getAttribute("[data-custom-quote]", "href"),
    "/quote/?qty=7",
  );
  await p.click("[data-plan=standard] a");
  await p.waitForSelector("body[data-ready]");
  assert.equal(await p.inputValue("[name=plan]"), "standard");
  assert.equal(await p.inputValue("[name=qty]"), "7");
  assert.equal(await p.locator("[name=street]").count(), 0);
  await submit({ zip: "33440" });
  assert.match(await p.innerText("#record"), /7 × NevaRed 8 · Standard · 10%/);
  await p.locator("details:has(#delivery) summary").click();
  await fill({ street: "Example Lane", city: "Sample", state: "FL" });
  await p.click("#delivery button");
  await p
    .getByText("Delivery address received", { exact: true })
    .waitFor({ state: "attached" });
  assert(!(await p.locator("#delivery").count()));
  for (const route of ["upgrade", "financing", "for-venues"]) {
    await go("/" + route + "/");
    await submit({
      message: "Location 01",
      ...(route === "for-venues" ? { place: "Example Hotel" } : {}),
    });
  }
  await go("/calculator/");
  for (const n of [1, 3, 6]) {
    await p.click('[data-traffic="' + n + '"]');
    assert.equal(await p.inputValue("[name=daily]"), String(n));
  }
  assert.equal(await p.inputValue("[name=plan]"), "standard");
  assert.equal(await p.locator("[name=model] option[value='4']").count(), 0);
  const option = p.locator("[name=model] option[value='8']");
  assert.equal(await option.textContent(), "NevaRed 8 · $1,099");
  assert.match(await p.innerText(".readerFee"), /2\.7% \+ \$0\.05/);
  await p.selectOption("[name=plan]", "starter");
  assert.equal(await option.textContent(), "NevaRed 8 · $849");
  assert.equal(await p.innerText("#n-cost"), "$849");
  await p.selectOption("[name=plan]", "standard");
  await fill({ count: "5", venue: "10" });
  assert.equal(await p.innerText("#n-cost"), "$4,995");
  assert.equal(await option.textContent(), "NevaRed 8 · $999 each");
  assert.equal(await p.innerText("#n-processing"), "$189");
  await p.click("#choose");
  await p.waitForSelector("#cartPlan");
  assert.equal(await p.inputValue("#cartPlan"), "standard");
  await p.click('#cartActions a[href="/checkout/"]');
  await submit({ zip: "33440" });
  assert.match(await p.innerText("#record"), /\$4,995/);
  assert.deepEqual(errors, []);
  console.log(
    "Plan cards, unlisted quantity, tracking, address, upgrades, financing, venues, scenarios, card fees and cart checkout passed",
  );
} finally {
  await browser.close();
  local.close();
}
