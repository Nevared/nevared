// Offline rehearsal. Never read real credentials, send email or contact Stripe.
import test from "node:test";
import assert from "node:assert/strict";
import { engine } from "../commerce/engine.js";
import { handle } from "../commerce/http.js";
import { gateway, hash, random } from "../commerce/providers.js";
import { paymentPolicy } from "../commerce/payments.js";
import { policies } from "../store/catalog.js";
import { localDb } from "../tools/local-db.mjs";
import worker from "../ops/maintenance.js";

const origin = "https://nevared.com";
const day = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const config = {
  STAGE: "production",
  STRIPE_KEY: "rk_live_fixture",
  WEBHOOK_SECRET: "whsec_fixture",
  ADMIN_DIGEST: "fixture",
  JOB_DIGEST: "fixture",
  MAIL_KEY: "fixture",
  MAIL_FROM: "support@example.invalid",
  MAIL_MODE: "production",
  AUTOMATION_READY: "yes",
  PAYMENTS_APPROVED: "open",
};

test("Production requires the correct site, processor, automation and manager approvals", () => {
  const ready = (env, site = origin) =>
    paymentPolicy(env, site).enabled({ mode: "open" });
  assert.ok(ready(config));
  for (const key of [
    "STAGE",
    "STRIPE_KEY",
    "WEBHOOK_SECRET",
    "ADMIN_DIGEST",
    "JOB_DIGEST",
    "MAIL_KEY",
    "MAIL_FROM",
    "AUTOMATION_READY",
    "PAYMENTS_APPROVED",
  ])
    assert.ok(!ready({ ...config, [key]: undefined }), key);
  assert.ok(!ready({ ...config, STRIPE_KEY: "sk_test_fixture" }));
  assert.ok(!ready(config, "https://v3.nevared.pages.dev"));
  assert.ok(!ready({ ...config, PAYMENTS_APPROVED: "controlled" }));
});

test("Approved quotes need an active dispatch window and available stock in production", async (t) => {
  const env = { ...config, DB: localDb() };
  t.after(() => env.DB.close());
  let requests = 0;
  const a = await engine(env, origin, {
    create: async (o) => {
      requests++;
      return {
        id: "cs_live_fixture",
        livemode: true,
        status: "open",
        payment_status: "unpaid",
        client_reference_id: o.id,
        amount_total: o.total,
        currency: "usd",
        url: "https://checkout.stripe.com/fixture",
      };
    },
  });
  const setup = async (fields) =>
    a.admin({ ...fields, version: (await a.settings()).version });
  const mode = (mode) => setup({ action: "mode", mode });
  const batch = "2027-02";
  const buyer = {
    kind: "order",
    name: "Example",
    email: "buyer@example.invalid",
    plan: "standard",
    cart: { 8: 1 },
    country: "US",
    state: "FL",
    city: "Test",
    street: "Example Lane",
    zip: "33440",
    batch,
    agree: true,
    terms: policies,
  };
  const x = await a.request(buyer);
  const approve = ({ id }) =>
    a.admin({
      action: "quote",
      id,
      version: 1,
      shipping: 2000,
      tax: 1000,
      reviewed: true,
      reply: "Offline test kit",
    });
  await assert.rejects(approve(x), /batch window/);
  await setup({
    action: "batch",
    month: batch,
    enabled: true,
    capacity: { 8: 1 },
    cutoff: day(10),
    start: day(20),
    end: day(30),
  });
  await approve(x);
  const y = await a.request(buyer);
  await approve(y);
  const canPay = async ({ key }) => (await a.status(key)).pay;
  assert.equal(await canPay(x), false);
  Object.assign(env, {
    PAYMENTS_APPROVED: "controlled",
    CONTROLLED_ORDER: x.id,
    CONTROLLED_EMAIL: buyer.email,
  });
  await mode("controlled");
  assert.equal(await canPay(x), true);
  assert.equal(await canPay(y), false);
  env.PAYMENTS_APPROVED = "open";
  await mode("open");
  assert.equal(await canPay(y), true);
  await a.checkout(x.key, (await a.status(x.key)).version, true);
  assert.equal(await canPay(y), false);
  assert.equal(requests, 1);
});

test("The scheduled worker calls only the authenticated maintenance route and reports failures", async (t) => {
  const key = random();
  const env = {
    STAGE: "production",
    DB: localDb(),
    JOB_DIGEST: await hash(key),
  };
  t.after(() => env.DB.close());
  const job = (JOB_KEY) => worker.scheduled(null, { ORIGIN: origin, JOB_KEY });
  const send = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, origin + "/api/maintenance");
    assert.equal(init.redirect, "manual");
    return handle(new Request(url, init), env);
  });
  await job(key);
  await assert.rejects(job(random()), /reconciliation/);
  send.mock.mockImplementation(async () =>
    Response.json({ errors: ["order-1"] }),
  );
  await assert.rejects(job(key), /reconciliation/);
});

test("Only same-environment server credentials reach Stripe, including restricted keys", async () => {
  for (const live of [true, false]) {
    for (const prefix of [
      "rk_live",
      "rk_test",
      "sk_live",
      "sk_test",
      "pk_live",
      "pk_test",
      "whsec",
    ]) {
      const env = {
        ...config,
        STAGE: live ? "production" : "preview",
        STRIPE_KEY: prefix + "_fixture",
      };
      const mode = live ? "open" : "test";
      const site = live ? origin : "https://v3.nevared.pages.dev";
      const valid = (
        live ? ["rk_live", "sk_live"] : ["rk_test", "sk_test"]
      ).includes(prefix);
      assert.equal(paymentPolicy(env, site).enabled({ mode }), valid);
      let calls = 0;
      const provider = gateway(env, async (url, req) => {
        calls++;
        assert.equal(
          url,
          "https://api.stripe.com/v1/checkout/sessions/cs_fixture",
        );
        assert.equal(req.headers.Authorization, "Bearer " + env.STRIPE_KEY);
        assert.equal(req.redirect, "manual");
        return Response.json({ id: "cs_fixture" });
      });
      if (valid) await provider.session("cs_fixture");
      else
        await assert.rejects(provider.session("cs_fixture"), /Wrong processor/);
      assert.equal(calls, Number(valid));
    }
  }
});
