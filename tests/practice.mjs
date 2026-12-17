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
