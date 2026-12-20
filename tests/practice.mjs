import { practice } from "../tools/practice.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const lab = await practice();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  const p = await ctx.newPage(),
    errors = [];
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  await ctx.route("**/*", (route) => {
    if (new URL(route.request().url()).origin !== lab.origin) {
      errors.push("External request blocked");
      return route.abort();
    }
    return route.continue();
  });
  assert.equal((await p.goto(lab.origin + "/practice/")).status(), 401);
  await p.fill("[name=key]", lab.access);
  await p.click("button");
  await p.waitForSelector('form[action="/practice/start"]');
  const text = async (s) => p.getByText(s, { exact: true }).first().waitFor();
  const clean = async () =>
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  await clean();
  for (const outcome of ["success", "fail", "expire"]) {
    await p.goto(lab.origin + "/practice/");
    await p.click('[action="/practice/start"] button');
    await p.locator("#pay").waitFor();
    await clean();
    assert(await p.isDisabled("#pay"));
    assert.match(await p.innerText("#record"), /\$879/);
    await p.check("#agree");
    await p.click("#pay");
    await text("Simulate payment");
    await clean();
    if (outcome === "success") {
      const url = p.url();
      await p.getByText("Return without paying").click();
      await p.click("#resume");
      await text("Simulate payment");
      assert.equal(p.url(), url);
    }
    await p.click('[formaction$="/' + outcome + '"]');
    await text(
      {
        success: "Payment confirmed",
        fail: "Payment failed",
        expire: "Checkout expired",
      }[outcome],
    );
    if (outcome === "success") {
      await p.emulateMedia({ media: "print" });
      assert(!(await p.locator(".private-key").isVisible()));
      await p.emulateMedia({ media: "screen" });
      await p.click("#cancel");
      await text("Confirm $879 refund");
      await clean();
      await p.click("#keepOrder");
      await text("Payment confirmed");
      assert.equal(await p.locator("#confirmRefund").count(), 0);
      await p.click("#cancel");
      await p.click("#confirmRefund");
      await text("Refund confirmed");
    }
    await clean();
    console.log("Practice checkout", outcome, "passed");
  }
  await p.goto(lab.origin + "/practice/");
  assert(lab.messages.some((m) => m.subject.includes("Refund confirmed")));
  assert(lab.messages.some((m) => m.subject.includes("Order confirmed")));
  assert(lab.messages.every((m) => m.to === "buyer@example.invalid"));
  await p.goto(lab.origin + "/manage/");
  await p.fill("[name=secret]", lab.manager);
  await p.click("#login button");
  await p.locator("#results article").first().waitFor();
  assert.equal(await p.locator("#results article").count(), 3);
  assert.match(await p.innerText("#results"), /refunded/);
  await clean();
  await p.click('[data-tab="Batches"]');
  p.once("dialog", (dialog) => dialog.accept());
  await p.click('[data-submit="madeToOrder"] button');
  await text("Pause made-to-order quotes");
  const buyer = await ctx.newPage();
  buyer.setDefaultTimeout(6500);
  buyer.on("pageerror", (e) => errors.push(e.message));
  await buyer.goto(lab.origin + "/quote/?plan=standard&qty=5");
  await buyer.waitForSelector("#order button:enabled");
  assert.equal(await buyer.inputValue("[name=batch]"), "made-to-order");
  for (const [key, value] of Object.entries({
    name: "Test buyer",
    email: "buyer@example.invalid",
    zip: "33440",
  }))
    await buyer.fill("#order [name=" + key + "]", value);
  await buyer.selectOption("#order [name=state]", "FL");
  await buyer.fill("#order [name=street]", "Sample Lane");
  await buyer.fill("#order [name=city]", "Sample");
  await buyer.check("#order [name=agree]");
  await buyer.click("#order button");
  await buyer.getByText("Sales tax review", { exact: true }).waitFor();
  assert.equal(await buyer.locator("#pay").count(), 0);
  await p.reload();
  await p.fill("[name=secret]", lab.manager);
  await p.click("#login button");
  await p
    .getByText("Approve shipping and quote", { exact: true })
    .first()
    .click();
  const approval = p.locator("[data-submit=quote]").first();
  for (const [key, value] of Object.entries({
    tax: "1000",
    reply: "Simulated quote",
  }))
    await approval.locator("[name=" + key + "]").fill(value);
  await approval.locator("[name=reviewed]").check();
  p.once("dialog", (d) => d.accept());
  await approval.locator("button").click();
  await p
    .getByText(/Ship within 2 months of payment/)
    .first()
    .waitFor();
  await buyer.click("#refresh");
  await buyer.waitForSelector("#pay");
  assert.match(
    await buyer.innerText("#record"),
    /Ships within 2 months of payment/,
  );
  assert.match(await buyer.innerText("#pay"), /\$5,005/);
  await buyer.check("#agree");
  await buyer.click("#pay");
  await buyer.click('[formaction$="/success"]');
  await buyer.getByText("Payment confirmed", { exact: true }).first().waitFor();
  assert.match(await buyer.innerText("#record"), /Ship by \d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(
    await buyer.innerText("#record"),
    /undefined|Invalid Date/,
  );
  for (const viaCart of [false, true]) {
    await buyer.setViewportSize({ width: viaCart ? 1440 : 390, height: 900 });
    if (viaCart) {
      await buyer.goto(lab.origin + "/cart/?plan=standard&items=8-3");
      await buyer.getByText("Load shared selection · Replace cart").click();
      await buyer
        .locator("#cartActions")
        .getByText(/Checkout/)
        .click();
    } else {
      await buyer.goto(lab.origin + "/quote/?plan=starter&qty=1");
    }
    await buyer.waitForSelector("#order button:enabled");
    const total = viaCart ? "$3,147" : "$849";
    for (const [name, value] of Object.entries({
      name: "Test buyer",
      email: "buyer@example.invalid",
      street: "101 Example Lane",
      city: "Atlanta",
      zip: "30303",
    }))
      await buyer.fill("#order [name=" + name + "]", value);
    await buyer.selectOption("#order [name=state]", "FL");
    assert.match(await buyer.innerText("#order button"), /tax review/);
    await buyer.check("#order [name=agree]");
    await buyer.selectOption("#order [name=state]", "GA");
    assert(!(await buyer.isChecked("#order [name=agree]")));
    assert.equal(
      await buyer.innerText("#order button"),
      "Continue to Stripe · " + total,
    );
    assert.match(await buyer.innerText(".orderBreakdown"), /Free/);
    await buyer.check("#order [name=agree]");
    await buyer.click("#order button");
    await buyer.click('[formaction$="/success"]');
    await buyer
      .getByText("Payment confirmed", { exact: true })
      .first()
      .waitFor();
    assert((await buyer.innerText("#record")).includes(total));
    assert.match(await buyer.innerText("#record"), /Free/);
    console.log(
      "Direct simulated checkout passed",
      viaCart ? "cart" : "plan",
      total,
    );
  }
  await buyer.close();
  console.log(
    "Made-to-order mobile quote, manager approval, checkout and ship-by date passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Resume, print privacy, manager, refund and",
    lab.messages.length,
    "local notifications verified.",
  );
} finally {
  await browser.close();
  lab.server.close();
}
