import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { localDb } from "../tools/local-db.mjs";
import { engine } from "../commerce/engine.js";
import { handle } from "../commerce/http.js";
import { hash } from "../commerce/providers.js";
import { equipment, estimate, policies } from "../store/catalog.js";
import prices from "../pricing.json" with { type: "json" };
const home = "https://v3.nevared.pages.dev";
const day = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const order = {
  name: "Example",
  kind: "order",
  cart: { 8: 1 },
  plan: "starter",
  email: "customer@example.invalid",
  country: "US",
  state: "FL",
  city: "Test",
  street: "Example Lane",
  zip: "33440",
  batch: "2027-02",
  agree: true,
  terms: policies,
};
async function fixture(cap = 1) {
  const env = {
    DB: localDb(),
    STRIPE_KEY: "sk_test_fixture",
    WEBHOOK_SECRET: "whsec_fixture",
  };
  const sessions = {},
    calls = { refund: 0, create: 0, mail: 0 };
  const provider = {
    async create(o) {
      calls.create++;
      const id = "cs_test_" + o.id;
      return (sessions[id] = {
        id,
        client_reference_id: o.id,
        amount_total: o.total,
        livemode: false,
        status: "open",
        payment_status: "unpaid",
        url: "https://checkout.stripe.com/test",
        currency: "usd",
      });
    },
    session: (id) => sessions[id],
    findSession: (o) => sessions["cs_test_" + o.id],
    expire: (id) => Object.assign(sessions[id], { status: "expired" }),
    refund: (o) => {
      calls.refund++;
      return {
        id: "re_fixture",
        payment_intent: o.intent,
        livemode: false,
        status: "succeeded",
        amount: o.total,
        currency: "usd",
      };
    },
    mail: (m) => {
      calls.mail++;
      if (calls.mail === 1) throw Error("Unavailable");
      assert.match(m.body, /Hello Example,/);
    },
  };
  const a = await engine(env, home, provider);
  const setup = async (body) =>
    a.admin({ version: (await a.settings()).version, ...body });
  const batch = {
    action: "batch",
    month: order.batch,
    capacity: { 8: cap, 4: 2, bank: 4 },
    enabled: true,
    cutoff: day(10),
    start: day(20),
    end: day(30),
  };
  await setup(batch);
  await setup({ action: "mode", mode: "test" });
  const quote = async (data = order) => {
    const { id, key } = await a.request(data);
    await a.admin({
      id,
      version: 1,
      action: "quote",
      shipping:
        data.batch === "made-to-order" &&
        data.cart[8] &&
        Object.keys(data.cart).length === 1 &&
        prices.plans[data.plan].totals[data.cart[8]]
          ? 0
          : 2000,
      tax: 1000,
      reviewed: true,
      reply: "Reviewed test kit",
    });
    return { id, key, ...(await a.status(key)) };
  };
  const signed = async (
    item,
    id = "evt_fixture",
    offset = 0,
    type = "checkout.session.completed",
  ) => {
    const t = Math.floor(Date.now() / 1000) + offset,
      raw = JSON.stringify({
        id,
        type,
        created: t,
        livemode: false,
        data: { object: item },
      });
    return a.webhook(
      raw,
      "t=" +
        t +
        ",v1=" +
        createHmac("sha256", env.WEBHOOK_SECRET)
          .update(t + "." + raw)
          .digest("hex"),
    );
  };
  const pay = async (x) => {
    await a.checkout(x.key, x.version, true);
    const s = sessions["cs_test_" + x.id];
    Object.assign(s, {
      payment_status: "paid",
      status: "complete",
      payment_intent: "pi_" + x.id,
    });
    await signed(s, "evt_" + x.id);
    return s;
  };
  return {
    a,
    setup,
    batch,
    env,
    quote,
    signed,
    pay,
    calls,
    sessions,
    provider,
  };
}
test("server totals, multiple products, eligibility and per-batch limits", async () => {
  const { a, quote, setup, batch } = await fixture(3);
  await setup({ action: "accessory", sku: "bank", cents: 3000 });
  await assert.rejects(quote({ ...order, cart: { 4: 1 } }));
  assert.equal(equipment(prices, 4, 1), null);
  const x = await quote({ ...order, cart: { 8: 3, bank: 2 }, total: 1 });
  assert.equal(x.total, 254700);
  assert(x.pay);
  await a.checkout(x.key, x.version, true);
  assert.deepEqual((await a.settings()).batches[order.batch].used, {
    8: 3,
    bank: 2,
  });
  await assert.rejects(setup({ ...batch, capacity: { 8: 1 } }));
  await a.customer({ key: x.key, action: "cancel" });
  assert.equal((await a.status(x.key)).status, "expired");
  assert.equal((await a.settings()).batches[order.batch].used[8], 0);
  for (const cart of [{ 12: 1 }, { 24: 1 }, { 32: 1 }, { 48: 1 }])
    assert.equal((await quote({ ...order, cart })).pay, false);
  assert.equal((await quote({ ...order, state: "AK" })).pay, false);
});
test("two simultaneous checkouts cannot allocate the last unit twice", async () => {
  const { a, quote, calls } = await fixture();
  const x = await quote(),
    y = await quote();
  const r = await Promise.allSettled(
    [x, y].map((z) => a.checkout(z.key, z.version, true)),
  );
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(calls.create, 1);
  assert.equal((await a.settings()).batches[order.batch].used[8], 1);
  await assert.rejects(a.checkout(x.key, x.version, true));
});
test("verified event, stale timestamp, invalid amount, duplicate settlement, delay, consent and refund", async () => {
  const { a, quote, signed, sessions, calls } = await fixture();
  const x = await quote();
  await a.checkout(x.key, x.version, true);
  const s = {
    ...sessions["cs_test_" + x.id],
    status: "complete",
    payment_status: "paid",
    payment_intent: "pi_sample",
  };
  await assert.rejects(a.webhook("{}", "bad"));
  await assert.rejects(signed(s, "evt_old", -400));
  await assert.rejects(signed({ ...s, amount_total: 10 }));
  await signed(s);
  await signed(s);
  await signed(s, "evt_second");
  let o = await a.status(x.key);
  assert.equal(o.status, "paid");
  assert.equal(
    o.history.filter(([, h]) => h.startsWith("Payment received")).length,
    1,
  );
  await a.admin({
    id: x.id,
    version: o.version,
    action: "delay",
    proposed: day(45),
    respondBy: day(18),
  });
  const delayed = await a.status(x.key);
  await a.customer({ key: x.key, version: delayed.version, action: "accept" });
  assert.equal((await a.status(x.key)).end, day(45));
  await a.customer({ key: x.key, action: "cancel" });
  await a.customer({ key: x.key, action: "cancel" });
  assert.equal((await a.status(x.key)).status, "refunded");
  assert.equal(calls.refund, 1);
});
test("invalid guest inputs, consent, quote revisions, paused checkout and preview live lock", async () => {
  const { a, setup, quote } = await fixture();
  for (const invalid of [
    { cart: { 8: -1 } },
    { cart: { 8: 1.1 } },
    { cart: { unknown: 1 } },
    { email: "x" },
    { batch: "bad" },
    { agree: false },
    { terms: "old" },
    { zip: "12" },
  ])
    await assert.rejects(a.request({ ...order, ...invalid }));
  const x = await quote();
  await assert.rejects(a.status("guess"));
  await assert.rejects(a.checkout(x.key, 1, true));
  await assert.rejects(a.checkout(x.key, x.version, false));
  await assert.rejects(setup({ action: "mode", mode: "open" }));
  await setup({ action: "pause" });
  await assert.rejects(a.checkout(x.key, x.version, true));
});
test("pending processor reconciliation on pause and durable mail retries", async () => {
  const { a, env, quote, calls, setup } = await fixture();
  const x = await quote();
  await a.checkout(x.key, x.version, true);
  await setup({ action: "pause" });
  assert.equal((await a.status(x.key)).status, "expired");
  await a.sweep();
  assert.equal((await a.status(x.key)).status, "expired");
  await a.flush();
  assert.equal((await a.list()).outbox.waiting, 1);
  env.DB.prepare("UPDATE outbox SET due=0").run();
  await a.flush();
  assert.equal((await a.list()).outbox.waiting, 0);
  assert(calls.mail >= 4);
});
test("payment failure releases stock, failed refunds require review, reopening retains orders", async () => {
  const { a, quote, pay, provider, sessions, signed, env } = await fixture();
  const x = await quote();
  await a.checkout(x.key, x.version, true);
  const s = sessions["cs_test_" + x.id];
  s.status = "complete";
  await signed(s, "evt_fail", 0, "checkout.session.async_payment_failed");
  assert.equal((await a.status(x.key)).status, "failed");
  const y = await quote();
  await pay(y);
  provider.refund = (o) => ({
    payment_intent: o.intent,
    status: "failed",
    livemode: false,
    id: "re_bad",
    amount: o.total,
    currency: "usd",
  });
  await a.customer({ key: y.key, action: "cancel" });
  assert.equal((await a.status(y.key)).status, "refund_review");
  assert.equal((await a.settings()).batches[order.batch].used[8], 1);
  assert.equal(
    (await (await engine(env, home)).status(y.key)).status,
    "refund_review",
  );
});
test("admin, origin and scheduling authorization, session gate, and request throttling", async () => {
  const env = { DB: localDb(), REVIEW_DIGEST: await hash("a".repeat(48)) };
  const get = (path, options = {}) =>
    handle(new Request(home + path, options), env, () => new Response("ok"));
  assert.equal((await get("/")).status, 401);
  const login = await get("/unlock", {
    method: "POST",
    headers: { "content-length": "52" },
    body: "key=" + "a".repeat(48),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await get("/", { headers: { cookie } })).status, 200);
  const send = (route, origin = home) =>
    get("/api/" + route, {
      method: "POST",
      headers: { cookie, origin, "content-type": "application/json" },
      body: JSON.stringify(order),
    });
  assert.equal((await send("manage")).status, 401);
  assert.equal((await send("maintenance")).status, 401);
  assert.equal((await send("request", "https://other.invalid")).status, 403);
  for (let i = 0; i < 8; i++) assert.equal((await send("request")).status, 200);
  assert.equal((await send("request")).status, 429);
});
test("calculator shows only elected costs, handles zero rentals and no payback", () => {
  const base = {
    model: 8,
    count: 1,
    daily: 4,
    days: 30,
    charge: 5,
  };
  assert.equal(estimate(prices, base).net, 517.2);
  assert.equal(estimate(prices, { ...base, daily: 0 }).payback, null);
  assert.equal(estimate(prices, { ...base, venue: 10 }).net, 457.2);
});
import { transition } from "../commerce/rental.js";
import { gateway } from "../commerce/providers.js";
test("future rental consent, unlock, agreed ceiling, returns, expiry and collection failures", () => {
  const event = (kind, at, extra = {}) => ({
    kind,
    at,
    rental: "sample",
    ...extra,
  });
  const consent = event("consent", 1, {
    version: "fixture",
    accepted: true,
    station: 1,
    pack: "A",
    deadline: 100,
    maxRent: 1500,
    replacement: 2000,
  });
  assert.throws(() => transition(null, { ...consent, accepted: false }));
  const start = transition(null, consent);
  const auth = event("authorize", 2, {
    expires: 105,
    limit: 2000,
    intent: "sample-intent",
  });
  assert.throws(() => transition(start, { ...auth, expires: 99 }));
  const ok = transition(start, auth);
  assert.equal(
    transition(ok, event("unlock_failed", 3)).status,
    "release_hold",
  );
  const active = transition(
    ok,
    event("dispense", 3, { station: 1, pack: "A" }),
  );
  const ret = event("return", 45, { eligible: true, amount: 700, pack: "A" });
  assert.throws(() => transition(active, { ...ret, pack: "B" }));
  const due = transition(active, ret);
  const collect = event("capture", 51, { intent: auth.intent, amount: 700 });
  assert.throws(() => transition(due, { ...collect, amount: 701 }));
  const pending = transition(due, collect);
  assert.equal(
    transition(pending, { ...collect, kind: "settled" }).status,
    "paid",
  );
  assert.equal(
    transition(pending, event("failed", 55)).status,
    "review_failed",
  );
  assert.throws(() => transition(pending, collect));
  const missing = event("non_return", 101, { confirmedMissing: true });
  assert.equal(transition(active, missing).amount, 2000);
  assert.equal(
    transition(active, { ...missing, at: 106 }).status,
    "review_expired",
  );
  assert.throws(() => transition(active, { ...missing, at: 99 }));
});
test("payment gateway blocks mismatched secrets and mail to unapproved test recipients before fetch", async () => {
  for (const live of [false, true]) {
    const g = gateway({
      STAGE: live ? "production" : "test",
      STRIPE_KEY: live ? "sk_test_fixture" : "sk_live_fixture",
    });
    await assert.rejects(g.session("cs_sample"), /Wrong processor/);
  }
  await assert.rejects(
    gateway({ MAIL_KEY: "fixture", MAIL_FROM: "from@example.invalid" }).mail({
      recipient: order.email,
    }),
    /disabled/,
  );
});
test("complete in-flight payment wins expiry race and stays recorded through pause", async () => {
  const { a, quote, setup, sessions, provider } = await fixture();
  const x = await quote();
  await a.checkout(x.key, x.version, true);
  const s = sessions["cs_test_" + x.id];
  provider.expire = () => {
    Object.assign(s, {
      status: "complete",
      payment_status: "paid",
      payment_intent: "pi_race",
    });
    throw Error("already paid");
  };
  const result = await setup({ action: "pause" });
  assert.deepEqual(result.errors, [x.id]);
  assert.equal((await a.status(x.key)).status, "paid");
  assert.equal((await a.settings()).mode, "closed");
});
test("manager replies, dispatch, history and cancellation after shipping", async () => {
  const { a, quote, pay, env } = await fixture();
  const x = await quote();
  await pay(x);
  const op = async (action, values) =>
    a.admin({
      action,
      id: x.id,
      version: (await a.status(x.key)).version,
      ...values,
    });
  await op("reply", { reply: "Confirmed" });
  assert.equal((await a.status(x.key)).reply, "Confirmed");
  await assert.rejects(op("ship", { tracking: "QA" }));
  env.DB.prepare(
    "UPDATE records SET data=json_set(data,'$.start',?) WHERE id=?",
  )
    .bind(day(0), x.id)
    .run();
  await op("ship", { tracking: "QA" });
  assert.equal((await a.status(x.key)).tracking, "QA");
  await assert.rejects(op("cancel", {}));
});
test("production in manual mode supports replies with no queued messages or payment", async () => {
  const env = { STAGE: "production", DB: localDb() };
  const a = await engine(env, "https://nevared.com");
  const x = await a.request(order);
  await a.admin({
    id: x.id,
    action: "reply",
    version: 1,
    reply: "Equipment review in progress",
  });
  const current = await a.status(x.key);
  assert.equal(current.reply, "Equipment review in progress");
  assert.equal(current.pay, false);
  assert.equal((await a.list()).outbox.waiting, 0);
  await assert.rejects(a.checkout(x.key, current.version, true));
  await assert.rejects(
    a.admin({
      action: "mode",
      mode: "open",
      version: (await a.settings()).version,
    }),
  );
  env.DB.close();
});
test("public certificate challenge bypass is limited to recognized domains and token paths", async () => {
  const request = (base, path = "/.well-known/acme-challenge/nevared-check") =>
    handle(
      new Request(base + path),
      { STAGE: "production" },
      () => new Response("asset", { status: 404 }),
    );
  for (const base of [
    "http://nevared.com",
    "http://www.nevared.com",
    "https://www.nevared.com",
  ]) {
    assert.equal((await request(base)).status, 404);
    assert.equal((await request(base, "/manage/")).status, 403);
    assert.equal(
      (await request(base, "/.well-known/acme-challenge/x/y")).status,
      403,
    );
  }
  assert.equal((await request("https://nevared.pages.dev")).status, 403);
});

test("lost form response replays a single private request while changed content conflicts", async () => {
  const { a } = await fixture();
  const payload = { ...order, nonce: "9".repeat(48) };
  const [one, two] = await Promise.all([
    a.request(payload),
    a.request(payload),
  ]);
  assert.deepEqual(one, two);
  assert.equal((await a.list()).orders.length, 1);
  assert.equal((await a.list()).outbox.waiting, 1);
  await assert.rejects(
    a.request({ ...payload, email: "other@example.invalid" }),
    { status: 409 },
  );
  await assert.rejects(a.request({ ...payload, nonce: "short" }));
  assert.equal((await a.status(one.key)).id, one.id);
});
test("batch revisions invalidate unpaid quotes, accepted terms and totals survive support and delay", async () => {
  const { a, batch, setup, pay, quote } = await fixture();
  const stale = await quote();
  await setup({ ...batch, capacity: { 8: 2 } });
  assert.equal((await a.status(stale.key)).pay, false);
  const x = await quote();
  await pay(x);
  const paid = await a.status(x.key);
  await a.admin({
    action: "reply",
    id: x.id,
    version: paid.version,
    reply: "Shipping update",
  });
  const row = (await a.list()).orders.find((o) => o.id === x.id);
  assert.equal(row.quoteTerms, "Reviewed test kit");
  assert.equal(row.reply, "Shipping update");
  assert.equal(row.agreement.description, row.quoteTerms);
  assert.equal(row.agreement.total, 87900);
  assert.equal(row.agreement.end, batch.end);
  assert.equal(row.agreement.mode, "test");
  await assert.rejects(
    a.customer({ key: x.key, action: "cancel", version: paid.version }),
    { status: 409 },
  );
});
test("lost checkout response reconciles without issuing a second session or consuming a second unit", async () => {
  const { a, quote, provider, env, calls } = await fixture();
  const x = await quote(),
    create = provider.create;
  provider.create = async (o) => {
    await create(o);
    throw Error("timeout");
  };
  await assert.rejects(a.checkout(x.key, x.version, true), /timeout/);
  env.DB.prepare(
    "UPDATE records SET data=json_set(data,'$.expires',?) WHERE id=?",
  )
    .bind(Math.floor(Date.now() / 1000) + 600, x.id)
    .run();
  assert.deepEqual((await a.sweep()).errors, []);
  const pending = await a.status(x.key);
  assert.equal(pending.status, "pending");
  const link = await a.customer({
    key: x.key,
    version: pending.version,
    action: "resume",
  });
  assert.equal(link.url, "https://checkout.stripe.com/test");
  assert.equal(calls.create, 1);
  assert.equal((await a.settings()).batches[order.batch].used[8], 1);
});
test("signed settlement can arrive while checkout creation response is pending", async () => {
  const { a, quote, provider, signed } = await fixture();
  const x = await quote(),
    create = provider.create;
  provider.create = async (o) => {
    const s = await create(o);
    await signed({
      ...s,
      metadata: { order: o.id },
      payment_status: "paid",
      status: "complete",
      payment_intent: "pi_early",
    });
    return s;
  };
  await assert.rejects(a.checkout(x.key, x.version, true), { status: 409 });
  assert.equal((await a.status(x.key)).status, "paid");
});
test("external refunds reconcile by payment intent without livemode on the Refund object", async () => {
  for (const partial of [false, true]) {
    const { a, quote, pay, signed, provider } = await fixture();
    const x = await quote(),
      s = await pay(x);
    const r = {
      id: "re_manual",
      currency: "usd",
      payment_intent: s.payment_intent,
      amount: partial ? 100 : x.total,
      status: "succeeded",
    };
    provider.refundState = () => r;
    await signed(r, "evt_ref", 0, "refund.created");
    await signed(r, "evt_ref", 0, "refund.created");
    const row = await a.status(x.key);
    assert.equal(row.status, partial ? "refund_review" : "refunded");
    assert.equal(
      (await a.settings()).batches[order.batch].used[8],
      partial ? 1 : 0,
    );
    await assert.rejects(
      a.admin({
        action: "ship",
        id: x.id,
        version: row.version,
        tracking: "TEST",
      }),
    );
  }
});
test("an uncertain refund outside the replay window is looked up, never automatically reissued", async () => {
  const { a, quote, pay, provider, env } = await fixture();
  const q = await quote(),
    s = await pay(q);
  let issued = 0;
  provider.refund = () => {
    issued++;
    throw Error("offline");
  };
  await assert.rejects(a.customer({ key: q.key, action: "cancel" }), /offline/);
  env.DB.prepare(
    "UPDATE records SET data=json_set(data,'$.refundRequested',?) WHERE id=?",
  )
    .bind(Date.now() - 86400000, q.id)
    .run();
  provider.findRefund = () => ({
    id: "re_once",
    payment_intent: s.payment_intent,
    amount: q.total,
    currency: "usd",
    status: "succeeded",
  });
  await a.sweep();
  assert.equal(issued, 1);
  assert.equal((await a.status(q.key)).status, "refunded");
});
test("message claim excludes parallel sends and exhausted retries need an explicit verification", async () => {
  const { a, env, provider } = await fixture();
  await a.request(order);
  let deliveries = 0;
  provider.mail = async () => {
    deliveries++;
  };
  await Promise.all([a.flush(), a.flush()]);
  assert.equal(deliveries, 1);
  await a.request(order);
  env.DB.prepare("UPDATE outbox SET tries=8,due=0").run();
  const [bad] = (await a.list()).deliveryIssues;
  assert(!Object.hasOwn(bad, "body"));
  env.MAIL_KEY = "mock";
  env.MAIL_FROM = "sender@example.invalid";
  const retry = { action: "retryMail", mailId: bad.id };
  await assert.rejects(a.admin(retry));
  await a.admin({ ...retry, verified: true });
  await a.flush();
  assert.equal(deliveries, 2);
});
test("processor diagnostics exclude arbitrary messages, codes and parameters", async () => {
  const g = gateway({ STRIPE_KEY: "sk_test_example" }, async () =>
    Response.json(
      {
        error: {
          message: "private value",
          param: "private parameter",
          code: "private code",
          type: "invalid_request_error",
        },
      },
      { status: 400 },
    ),
  );
  await assert.rejects(
    g.session("cs_test_example"),
    (e) =>
      e.diagnostic === "Stripe 400 · invalid_request_error" &&
      !e.message.includes("private"),
  );
});
test("provider encodes USD totals, metadata, exact redirects, refund keys and sandbox mail scope", async () => {
  const calls = [];
  const g = gateway(
    {
      STRIPE_KEY: "sk_test_example",
      MAIL_KEY: "re_fixture",
      MAIL_MODE: "test",
      MAIL_FROM: "orders@notify.nevared.com",
      TEST_INBOX: order.email,
    },
    async (url, req) => {
      calls.push({ url, ...req });
      return Response.json({ id: "accepted" });
    },
  );
  const o = {
    id: "NR-TEST",
    email: order.email,
    batch: order.batch,
    origin: home,
    lines: [{ qty: 2, price: 84900, name: "Eight" }],
    shipping: 2500,
    tax: 1020,
    expires: 42000,
    intent: "pi_demo",
    total: 173320,
  };
  await g.create(o);
  await g.refund(o);
  await g.mail({
    id: "mt" + Date.now().toString(16).padStart(12, "0") + "a".repeat(34),
    recipient: order.email,
    subject: "Demo",
    body: "Received",
  });
  assert.equal(calls[0].headers["Stripe-Version"], "2026-11-18.endive");
  assert.equal(calls[0].body.get("allowed_payment_method_types[0]"), "card");
  assert.equal(calls[0].body.has("payment_method_types[0]"), false);
  assert.equal(calls[0].body.get("line_items[0][quantity]"), "2");
  assert.equal(
    calls[0].body.get("line_items[2][price_data][unit_amount]"),
    "1020",
  );
  assert.equal(calls[0].body.get("payment_intent_data[metadata][order]"), o.id);
  assert.equal(
    calls[0].body.get("success_url"),
    home + "/tracking/?result=return",
  );
  assert.equal(
    calls[0].headers["Content-Type"],
    "application/x-www-form-urlencoded",
  );
  assert.equal(calls[0].headers["Idempotency-Key"], "checkout-NR-TEST");
  assert.equal(calls[1].headers["Idempotency-Key"], "refund-NR-TEST");
  assert.equal(calls[1].body.get("amount"), "173320");
  assert.match(JSON.parse(calls[2].body).html, /mark.png/);
  assert.deepEqual(
    calls.map((c) => c.redirect),
    ["manual", "manual", "manual"],
  );
});
test("Stripe requests never forward credentials on redirects", async () => {
  let calls = 0;
  const g = gateway({ STRIPE_KEY: "sk_test_example" }, async (url, options) => {
    calls++;
    assert.equal(options.redirect, "manual");
    return Response.redirect("https://example.invalid", 307);
  });
  await assert.rejects(
    g.session("cs_test_example"),
    (e) => e.diagnostic === "Stripe 307 · rejected",
  );
  assert.equal(calls, 1);
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("SQLite backup, additive schema migration and restore retain quotes, settings and access", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nevared-practice-"));
  let db = localDb(join(dir, "before.db"));
  try {
    const a = await engine({ DB: db }, home);
    const x = await a.request(order);
    // Remove only the marker in this temporary fixture to exercise the upgrade path.
    db.prepare("DROP TABLE commerce_schema_1").run();
    db.prepare("VACUUM INTO ?").bind(join(dir, "restore.db")).run();
    db.close();
    db = localDb(join(dir, "restore.db"));
    const restored = await engine({ DB: db }, home);
    assert.equal((await restored.status(x.key)).id, x.id);
    assert.equal((await restored.settings()).mode, "closed");
    assert.equal((await restored.list()).outbox.waiting, 1);
    assert.deepEqual(
      db.prepare("PRAGMA integrity_check").first().integrity_check,
      "ok",
    );
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("production and preview stay isolated if environment configuration is missing", async () => {
  const r = await handle(
    new Request("https://nevared.com/"),
    {},
    () => new Response("no"),
  );
  assert.equal(r.status, 503);
  const unauthorized = await handle(
    new Request("https://main.nevared.pages.dev/"),
    { STAGE: "production" },
    () => new Response("no"),
  );
  assert.equal(unauthorized.status, 403);
});

test("rejected test Checkout releases its hold once after expiry and a complete lookup", async () => {
  const { a, quote, provider, env } = await fixture();
  const x = await quote();
  provider.create = async () => {
    throw Error("rejected");
  };
  await assert.rejects(a.checkout(x.key, x.version, true), /rejected/);
  env.DB.prepare(
    "UPDATE records SET data=json_set(data,'$.expires',?) WHERE id=?",
  )
    .bind(Math.floor(Date.now() / 1000) - 601, x.id)
    .run();
  provider.findSession = async () => {
    throw Error("incomplete lookup");
  };
  assert.equal((await a.sweep()).errors.length, 1);
  assert.equal((await a.settings()).batches[order.batch].used[8], 1);
  provider.findSession = async () => undefined;
  await a.sweep();
  await a.sweep();
  assert.equal((await a.status(x.key)).status, "expired");
  assert.equal((await a.settings()).batches[order.batch].used[8], 0);
});
test("incomplete or conflicting Stripe lists never prove a session absent", async () => {
  for (const response of [
    { data: [], has_more: true },
    { data: [] },
    { data: [{ client_reference_id: "NR-X" }], has_more: false },
  ]) {
    const g = gateway({ STRIPE_KEY: "sk_test_example" }, async () =>
      Response.json(response),
    );
    await assert.rejects(
      g.findSession({ id: "NR-X", accepted: 1000000, expires: 2000 }),
      /Review sessions/,
    );
  }
});

import { renderMail } from "../commerce/email.js";
test("nine branded notices use safe tracking links and escaped content", async () => {
  const { a, quote, pay, env } = await fixture(2);
  const x = await quote();
  await pay(x);
  const op = async (action, values) =>
    a.admin({
      id: x.id,
      version: (await a.status(x.key)).version,
      action,
      ...values,
    });
  await op("reply", { reply: "Hello <img src=x> & thanks" });
  await op("delay", { proposed: day(45), respondBy: day(18) });
  await a.customer({
    key: x.key,
    version: (await a.status(x.key)).version,
    action: "accept",
  });
  await a.customer({ key: x.key, action: "cancel" });
  const y = await quote();
  await pay(y);
  env.DB.prepare(
    "UPDATE records SET data=json_set(data,'$.start',?) WHERE id=?",
  )
    .bind(day(0), y.id)
    .run();
  await a.admin({
    id: y.id,
    version: (await a.status(y.key)).version,
    action: "ship",
    tracking: "TEST-123",
  });
  const rows = env.DB.prepare("SELECT * FROM outbox").all().results;
  const titles = new Set();
  for (const m of rows) {
    const { html, text, subject } = renderMail(m, false);
    assert.match(subject, /^\[TEST\]/);
    assert.match(html, /https:\/\/v3.nevared.pages.dev\/tracking\//);
    assert.doesNotMatch(html, /<img src=x>/);
    assert.match(html, /mark.png/);
    assert.ok(text.includes("cristian@nevared.com"));
    titles.add(html.match(/<h1[^>]*>(.*?)<\/h1>/)[1]);
    const prod = renderMail(m, true);
    assert.doesNotMatch(prod.html, /pages.dev|TEST ONLY/);
    assert.ok(prod.text.includes("https://nevared.com/tracking/"));
  }
  assert.equal(titles.size, 9);
  assert.ok(renderMail(rows[0], true).html.includes("#" + x.key));
  assert.ok(renderMail(rows.at(-1), true).html.includes("TEST-123"));
});
test("Resend retries retain identical payloads, reject stale mail and isolate stages", async () => {
  const env = {
    DB: localDb(),
    MAIL_MODE: "test",
    MAIL_KEY: "re_fixture",
    MAIL_FROM: "orders@notify.nevared.com",
    TEST_INBOX: order.email,
  };
  const sent = [];
  const provider = gateway(env, async (url, req) => {
    sent.push(req);
    if (sent.length === 1) return new Response("", { status: 503 });
    return Response.json({ id: "demo" });
  });
  const a = await engine(env, home, provider);
  await a.request(order);
  await a.request({ ...order, email: "other@example.invalid" });
  const first = env.DB.prepare("SELECT * FROM outbox ORDER BY rowid").first();
  await a.flush();
  assert.equal((await a.list()).deliveryIssues[0].outcome, "HTTP 503");
  env.DB.prepare("UPDATE outbox SET due=0").run();
  await Promise.all([a.flush(), a.flush()]);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].body, sent[1].body);
  assert.equal(sent[0].headers["Idempotency-Key"], "nevared/" + first.id);
  assert.equal(
    sent[1].headers["Idempotency-Key"],
    sent[0].headers["Idempotency-Key"],
  );
  assert.equal(
    env.DB.prepare("SELECT provider_id FROM mail_attempts").first().provider_id,
    "demo",
  );
  for (const id of ["old", "mt" + "0".repeat(46), "mp" + first.id.slice(2)])
    await assert.rejects(provider.mail({ ...first, id }));
  await assert.rejects(
    provider.mail({ ...first, recipient: "other@example.invalid" }),
  );
  assert.equal(sent.length, 2);
});
test("production sends once for a replayed request and cannot use preview keys", async () => {
  const env = {
    STAGE: "production",
    DB: localDb(),
    MAIL_MODE: "production",
    MAIL_KEY: "re_fixture",
    MAIL_FROM: "orders@notify.nevared.com",
  };
  const calls = [];
  const a = await engine(
    env,
    "https://nevared.com",
    gateway(env, async (url, req) => {
      calls.push(JSON.parse(req.body));
      return Response.json({ id: "accepted" });
    }),
  );
  const data = { ...order, nonce: "1".repeat(48) };
  const { key } = await a.request(data);
  await a.request(data);
  await a.flush();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].to, [order.email]);
  assert.ok(calls[0].html.includes("https://nevared.com/tracking/#" + key));
  assert.ok(!calls[0].subject.includes("[TEST]"));
  env.TEST_INBOX = order.email;
  await a.request(order);
  await a.flush();
  assert.equal(calls.length, 1);
});

test("Made-to-order shipping follows payment, including month-end, cancellation, and missed dispatch", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-20T15:00:00Z"),
  });
  const { a, setup, quote, pay, calls, signed, sessions } = await fixture();
  const batch = "made-to-order";
  const buyer = { ...order, batch, plan: "standard", cart: { 8: 10 } };
  await assert.rejects(a.request(buyer));
  await setup({ action: "madeToOrder", enabled: true });
  const old = await quote(buyer);
  assert.equal(old.end, undefined);
  assert.equal(old.total, 950000);
  assert.equal(old.pay, true);
  await setup({ action: "madeToOrder", enabled: false });
  await setup({ action: "madeToOrder", enabled: true });
  await assert.rejects(a.checkout(old.key, old.version, true));
  const first = await quote(buyer),
    second = await quote(buyer);
  t.mock.timers.setTime(Date.parse("2026-12-30T23:55:00Z"));
  await a.checkout(first.key, first.version, true);
  const s = sessions["cs_test_" + first.id];
  Object.assign(s, {
    status: "complete",
    payment_status: "paid",
    payment_intent: "pi_made",
  });
  t.mock.timers.tick(600000);
  await signed(s, "evt_first");
  const paid = await a.status(first.key);
  assert.equal(paid.start, "2026-12-31");
  assert.equal(paid.end, "2027-02-28");
  assert.equal(
    (await a.list()).orders.find((o) => o.id === first.id).agreement
      .dispatchMonthsFromPayment,
    2,
  );
  t.mock.timers.setTime(Date.parse("2027-01-01T13:00:00Z"));
  await signed(s, "evt_again");
  assert.equal((await a.status(first.key)).end, paid.end);
  await pay(second);
  assert.equal((await a.status(second.key)).end, "2027-03-01");
  assert.equal((await a.settings()).batches[batch].used[8], 20);
  await a.customer({ key: second.key, action: "cancel" });
  assert.equal((await a.settings()).batches[batch].used[8], 10);
  t.mock.timers.setTime(Date.parse("2027-03-01T12:00:00Z"));
  await a.sweep();
  assert.equal((await a.status(first.key)).status, "refunded");
  assert.equal(calls.refund, 2);
  assert.equal((await a.settings()).batches[batch].used[8], 0);
});
test("Made-to-order quotes keep unlisted quantities and larger stations out of checkout", async () => {
  const { setup, a, quote, calls } = await fixture();
  const batch = "made-to-order";
  await setup({ action: "madeToOrder", enabled: true });
  for (const cart of [{ 12: 1 }, { 8: 1, 12: 1 }]) {
    const x = await quote({ ...order, cart, batch });
    assert.equal(x.pay, false);
    await assert.rejects(a.checkout(x.key, x.version, true));
  }
  const { id, key } = await a.request({ ...order, batch, cart: { 8: 7 } });
  await a.admin({
    action: "quote",
    id,
    version: 1,
    shipping: 500,
    tax: 100,
    reviewed: true,
    reply: "Custom order",
    custom: { 8: 100000 },
  });
  assert.equal((await a.status(key)).pay, false);
  assert.equal(calls.create, 0);
});
test("a preorder cannot enter checkout beyond two calendar months", async () => {
  const { preorderDeadline } = await import("../commerce/shipping.js");
  assert.equal(preorderDeadline(new Date("2026-12-31")), "2027-02-28");
  assert.equal(preorderDeadline(new Date("2027-12-30")), "2028-02-29");
  const { a, batch, quote, setup } = await fixture();
  await setup({ ...batch, end: day(65) });
  const far = await quote();
  assert.equal(far.pay, false);
  await assert.rejects(a.checkout(far.key, far.version, true));
  await setup({ ...batch, end: preorderDeadline(new Date()) });
  assert.equal((await quote()).pay, true);
});

test("authoritative plan totals, commissions and quote-only quantities", async () => {
  const { quote, a } = await fixture(100);
  for (const [plan, commission, totals] of [
    ["starter", 30, [849, 2457, 3995, 7790]],
    ["standard", 10, [1099, 3147, 4995, 9490]],
  ]) {
    for (const [i, qty] of [1, 3, 5, 10].entries()) {
      const x = await quote({
        ...order,
        plan,
        cart: { 8: qty },
        price: 1,
        total: 1,
        commission: 0,
      });
      assert.equal(x.lines[0].price * qty, totals[i] * 100);
      assert.equal(x.lines[0].commission, commission);
      assert.equal(x.total, totals[i] * 100 + 3000);
      assert(x.pay);
    }
    for (const qty of [2, 4, 6, 9, 11, 19, 20, 999]) {
      const x = await a.request({ ...order, plan, cart: { 8: qty } });
      const info = await a.status(x.key);
      assert.equal(info.lines[0].price, null);
      assert(!info.pay);
    }
  }
  for (const plan of ["invalid", "__proto__", undefined, ["starter"]])
    await assert.rejects(a.request({ ...order, plan }));
});
test("calculator uses catalog bundles and separate per-rental, venue and plan charges", () => {
  for (const count of [1, 3, 5, 10, 2, 20]) {
    const input = {
      model: 8,
      count,
      charge: 5,
      daily: 3,
      days: 30,
      venue: 15,
    };
    const a = estimate(prices, { ...input, plan: "starter" }),
      b = estimate(prices, input);
    assert.equal(a.cost, prices.plans.starter.totals[count] ?? null);
    assert.equal(b.cost, prices.plans.standard.totals[count] ?? null);
    assert.equal(a.processing, (1710 * count) / 100);
    assert.equal(a.venue, 67.5 * count);
    assert.equal(
      Math.round(b.net * 100) - Math.round(a.net * 100),
      9000 * count,
    );
    assert.equal(b.upgrade, 349 / 90);
    assert.equal(
      b.crossover,
      a.cost === null ? null : (b.cost - a.cost) / (90 * count),
    );
    assert.equal(b.processing, (1710 * count) / 100);
  }
});
test("ZIP-only quote needs a private, versioned address before approval", async () => {
  const { a } = await fixture();
  const { id, key } = await a.request({
    ...order,
    shortQuote: true,
    street: undefined,
    city: undefined,
    state: undefined,
  });
  const fields = {
    id,
    action: "quote",
    version: 1,
    shipping: 100,
    tax: 0,
    reviewed: true,
    reply: "Confirmed kit",
  };
  await assert.rejects(a.admin(fields), /delivery address/);
  const request = { ...order, key, action: "address", version: 1 };
  await assert.rejects(a.customer({ ...request, state: "" }));
  await a.customer(request);
  await assert.rejects(a.customer(request));
  await a.admin({ ...fields, version: 2 });
  assert((await a.status(key)).pay);
});
test("manual NevaRed 8 quotes remain ineligible even with inventory and a reviewed price", async () => {
  const { a, env, calls } = await fixture(50);
  const { id, key } = await a.request({
    ...order,
    plan: "standard",
    cart: { 8: 7 },
    price: 10,
  });
  const review = {
    action: "quote",
    id,
    version: 1,
    shipping: 1100,
    tax: 900,
    reviewed: true,
    reply: "Sample configuration",
  };
  await assert.rejects(a.admin(review), /custom price/);
  await a.admin({ ...review, custom: { 8: 100000 } });
  const record = await a.status(key);
  assert.equal(record.total, 702000);
  assert.equal(record.lines[0].commission, 10);
  assert.equal(record.pay, false);
  await assert.rejects(a.checkout(key, record.version, true));
  assert.equal(calls.create, 0);
  const notices = env.DB.prepare("SELECT * FROM outbox ORDER BY rowid")
    .all()
    .results.map((m) => renderMail(m, false).text);
  assert.match(
    notices[0],
    /7 × NevaRed 8 · Standard · 10% rental commission · Custom quote/,
  );
  assert.match(
    notices[1],
    /7 × NevaRed 8 · Standard · 10% rental commission · \$7000.00/,
  );
  assert.match(notices[1], /Payment processing is separate/);
});
test("a station upgrade inquiry cannot authorize payment or modify another request", async () => {
  const { a, env, calls } = await fixture();
  const original = await a.request(order);
  const request = await a.request({
    ...order,
    kind: "upgrade",
    message: "Counter 01",
    plan: "standard",
  });
  const receipt = await a.status(request.key);
  assert.equal(receipt.kind, "upgrade");
  assert.equal(receipt.pay, false);
  assert.deepEqual(receipt.lines, []);
  assert.equal((await a.status(original.key)).lines[0].commission, 30);
  const mail = env.DB.prepare(
    "SELECT * FROM outbox ORDER BY rowid DESC LIMIT 1",
  ).first();
  assert.match(
    renderMail(mail, false).text,
    /\$349 per station. No change until confirmed/,
  );
  assert.equal(calls.create, 0);
});

test("Unlisted products stay unavailable even if the host retains old assets", async () => {
  const get = (path, method = "GET") =>
    handle(
      new Request("https://nevared.com" + path, { method }),
      { STAGE: "production" },
      () => new Response("cached"),
    );
  for (const path of [
    "/stations/4/",
    "/stations/4?from=old",
    "/stations/4/nevared-4.txt",
    "/downloads/nevared-4.pdf",
    "/studio/nevared-4.glb.gz",
    "/studio/4-0.svg",
    "/media/4-card.webp",
  ]) {
    for (const method of ["GET", "HEAD"]) {
      const reply = await get(path, method);
      assert.equal(reply.status, 404, path);
      assert.doesNotMatch(await reply.text(), /cached/);
    }
  }
  for (const path of [
    "/stations/48/",
    "/studio/48-0.svg",
    "/studio/nevared-8.glb.gz",
    "/downloads/nevared-8.pdf",
  ])
    assert.equal((await get(path)).status, 200, path);
});
test("Manager-only aggregate counts respect privacy and distinguish scheduled work", async () => {
  const { a, env, quote } = await fixture();
  const origin = "http://127.0.0.1:4533";
  const admin = "X".repeat(48),
    job = "J".repeat(48);
  env.PREVIEW_ADMIN_DIGEST = await hash(admin);
  env.JOB_DIGEST = await hash(job);
  const post = (path, data, token = "", headers = {}) =>
    handle(
      new Request(origin + "/api/" + path, {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          authorization: "Bearer " + token,
          ...headers,
        },
        body: JSON.stringify(data),
      }),
      env,
      null,
      () => {},
      true,
    );
  assert.equal((await post("manage", { action: "insights" })).status, 401);
  assert.equal((await post("activity", { type: "purchase" })).status, 400);
  assert.equal(
    (
      await post("activity", {
        type: "page_view",
        email: "demo@example.invalid",
      })
    ).status,
    400,
  );
  const body = { type: "demo_start" };
  assert.deepEqual(
    await (await post("activity", body, "", { "sec-gpc": "1" })).json(),
    { counted: false },
  );
  assert.deepEqual(
    await (await post("activity", body, "", { dnt: "1" })).json(),
    { counted: false },
  );
  env.DB.prepare("INSERT INTO activity VALUES(1,'demo_start',99)").run();
  await Promise.all([post("activity", body), post("activity", body)]);
  assert.deepEqual(
    env.DB.prepare("SELECT type,hits FROM activity")
      .all()
      .results.map((r) => ({ ...r })),
    [{ type: "demo_start", hits: 2 }],
  );
  await quote();
  const read = async () =>
    await (await post("manage", { action: "insights" }, admin)).json();
  const r = await read();
  assert.equal(r.orders.quotes, 1);
  assert.equal(r.orders.paid, 0);
  assert.equal(r.counts.demo_start, 2);
  assert.equal(r.last, null);
  assert.doesNotMatch(JSON.stringify(r), /example|NR-|@/i);
  assert.equal((await post("maintenance", {}, job)).status, 200);
  assert.equal((await read()).last.errors, 0);
  env.DB.close();
});

test("Stripe Checkout and refunds match every approved NevaRed 8 plan and bundle", async () => {
  const { a, quote, pay, signed, calls, env, provider } = await fixture(10);
  const requests = [];
  const client = gateway(env, async (url, init) => {
    requests.push({ path: new URL(url).pathname, ...init });
    return Response.json({ id: "simulated" });
  });
  const { create, refund } = provider;
  provider.create = async (o) => {
    await client.create(o);
    return create(o);
  };
  provider.refund = async (o) => {
    await client.refund(o);
    return refund(o);
  };
  for (const [plan, terms] of Object.entries(prices.plans)) {
    for (const [count, subtotal] of Object.entries(terms.totals)) {
      const qty = Number(count);
      const x = await quote({ ...order, plan, cart: { 8: qty }, total: 1 });
      const session = await pay(x);
      const checkout = requests.shift();
      assert.equal(checkout.path, "/v1/checkout/sessions");
      const form = checkout.body;
      assert.equal(form.get("mode"), "payment");
      assert.equal(form.get("client_reference_id"), x.id);
      assert.equal(form.get("line_items[0][price_data][product_data][name]"),
        `NevaRed 8 · ${terms.name} · ${terms.commission}% rental commission`);
      const lines = [0, 1, 2].map((n) => {
        const base = `line_items[${n}]`;
        assert.equal(form.get(base + "[price_data][currency]"), "usd");
        return [Number(form.get(base + "[quantity]")), Number(form.get(base + "[price_data][unit_amount]"))];
      });
      assert.deepEqual(lines, [[qty, subtotal * 100 / qty], [1, 2000], [1, 1000]]);
      assert.equal(form.has("line_items[3][quantity]"), false);
      const amount = lines.reduce((sum, [q, price]) => sum + q * price, 0);
      assert.equal(session.amount_total, amount);
      await signed(session, "evt_retry_" + x.id);
      assert.equal((await a.status(x.key)).status, "paid");
      assert.equal((await a.settings()).batches[order.batch].used[8], qty);
      await a.customer({ key: x.key, action: "cancel" });
      await a.customer({ key: x.key, action: "cancel" });
      const reversal = requests.shift();
      assert.equal(reversal.path, "/v1/refunds");
      assert.equal(reversal.body.get("amount"), String(amount));
      assert.equal(reversal.body.get("payment_intent"), session.payment_intent);
      assert.equal((await a.status(x.key)).status, "refunded");
      assert.equal((await a.settings()).batches[order.batch].used[8], 0);
      assert.equal(requests.length, 0);
    }
  }
  assert.equal(calls.create, 8);
  assert.equal(calls.refund, 8);
});

const directOrder = {
  ...order,
  batch: "made-to-order",
  state: "GA",
  zip: "30303",
  city: "Atlanta",
  street: "101 Example Street",
  purchase: "card",
  subtotal: 84900,
  nonce: "a".repeat(48),
};
test("Every listed bundle goes directly to one payment at the server price with zero shipping", async () => {
  const { a, setup, calls, sessions, signed } = await fixture();
  await setup({ action: "madeToOrder", enabled: true });
  let n = 0;
  for (const [plan, p] of Object.entries(prices.plans))
    for (const [qty, total] of Object.entries(p.totals)) {
      const request = {
        ...directOrder,
        plan,
        cart: { 8: Number(qty) },
        subtotal: total * 100,
        nonce: (++n).toString().padStart(48, "0"),
        shipping: 99,
        tax: 99,
        total: 1,
      };
      const x = await a.request(request);
      assert.deepEqual(await a.request(request), x);
      const o = await a.status(x.key);
      assert(o.direct && o.pay && o.freeGround);
      assert.deepEqual([o.shipping, o.tax, o.total], [0, 0, total * 100]);
      await assert.rejects(a.checkout(x.key, o.version, false));
      await assert.rejects(
        a.admin({
          id: o.id,
          version: o.version,
          action: "quote",
          reviewed: true,
          shipping: 0,
          tax: 1,
          reply: "changed",
        }),
      );
      await a.checkout(x.key, o.version, true);
      await assert.rejects(a.checkout(x.key, o.version, true));
      const s = sessions["cs_test_" + o.id];
      assert.equal(s.amount_total, total * 100);
      Object.assign(s, {
        payment_status: "paid",
        status: "complete",
        payment_intent: "pi_direct" + n,
      });
      await signed(s, "evt_direct" + n);
      assert.equal((await a.status(x.key)).status, "paid");
    }
  assert.equal(calls.create, 8);
});
test("Florida requires reviewed tax and zero shipping before checkout", async () => {
  const { a, setup, calls } = await fixture();
  await setup({ action: "madeToOrder", enabled: true });
  const req = {
    ...directOrder,
    ...order,
    batch: "made-to-order",
    purchase: "tax",
  };
  await assert.rejects(a.request({ ...req, purchase: "card" }));
  const x = await a.request(req),
    o = await a.status(x.key);
  assert(o.taxReview && !o.pay && o.freeGround && !o.needsAddress);
  await assert.rejects(a.checkout(x.key, o.version, true));
  const accept = {
    action: "quote",
    id: x.id,
    version: o.version,
    shipping: 0,
    tax: 5943,
    reply: "Test kit",
    reviewed: true,
  };
  await assert.rejects(a.admin({ ...accept, tax: 0 }), /sales tax/);
  await assert.rejects(a.admin({ ...accept, shipping: 50 }), /free/);
  await a.admin(accept);
  const approved = await a.status(x.key);
  assert(approved.pay);
  assert.deepEqual(
    [approved.shipping, approved.tax, approved.total],
    [0, 5943, 90843],
  );
  await a.checkout(x.key, approved.version, true);
  assert.equal(calls.create, 1);
});
test("Direct checkout rejects ineligible carts, blocked addresses, stale totals and a paused store", async () => {
  const { a, setup, calls } = await fixture();
  await setup({ action: "madeToOrder", enabled: true });
  for (const fields of [
    { cart: { 8: 2 } },
    { cart: { 12: 1 } },
    { cart: { 8: 1, bank: 1 } },
    { plan: "standard" },
    { subtotal: 1 },
    { agree: false },
    { nonce: undefined },
    { shortQuote: true },
    { street: "PO Box 8" },
    { state: "AK", zip: "99501" },
    { country: "CA" },
    { state: "GA", zip: "33440" },
    { state: "FL" },
    { batch: order.batch },
    { terms: "old" },
  ]) {
    await assert.rejects(
      a.request({ ...directOrder, ...fields }),
      undefined,
      JSON.stringify(fields),
    );
  }
  await setup({ action: "pause" });
  await assert.rejects(a.request(directOrder), /paused/);
  assert.equal(calls.create, 0);
  assert.equal((await a.list()).orders.length, 0);
});

test("Stripe receives only the server total, reviewed tax and delivery address with no automatic tax fee", async () => {
  const calls = [];
  const g = gateway({ STRIPE_KEY: "sk_test_example" }, async (_, req) => {
    calls.push(req.body);
    return Response.json({ id: "cs_test_order" });
  });
  for (const tax of [0, 5943]) {
    await g.create({
      ...directOrder,
      origin: home,
      id: "NR-TEST",
      expires: 42000,
      shipping: 0,
      freeGround: true,
      tax,
      total: 84900 + tax,
      lines: [{ name: "NevaRed 8", price: 84900, qty: 1 }],
    });
    const fields = calls.at(-1);
    assert.equal(
      fields.get("payment_intent_data[shipping][address][postal_code]"),
      "30303",
    );
    assert.equal(fields.get("line_items[0][price_data][unit_amount]"), "84900");
    assert.equal(
      fields.get("line_items[1][price_data][unit_amount]"),
      tax ? String(tax) : null,
    );
    assert.equal(fields.has("line_items[2][quantity]"), false);
    assert.equal(fields.has("automatic_tax[enabled]"), false);
  }
});
