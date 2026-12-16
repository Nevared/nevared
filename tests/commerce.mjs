import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { localDb } from "../tools/local-db.mjs";
import { engine } from "../commerce/engine.js";
import { handle } from "../commerce/http.js";
import { hash } from "../commerce/providers.js";
import { estimate, policies } from "../store/catalog.js";
import prices from "../pricing.json" with { type: "json" };
const home = "https://v3.nevared.pages.dev";
const day = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const order = {
  name: "Example",
  kind: "order",
  cart: { 8: 1 },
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
      shipping: 2000,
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
  const { a, quote, setup, batch } = await fixture(2);
  await setup({ action: "accessory", sku: "bank", cents: 3000 });
  const x = await quote({ ...order, cart: { 4: 1, 8: 2, bank: 2 }, total: 1 });
  assert.equal(x.total, 248700);
  assert(x.pay);
  await a.checkout(x.key, x.version, true);
  assert.deepEqual((await a.settings()).batches[order.batch].used, {
    4: 1,
    8: 2,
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
    percent: 2.9,
    fixed: 0.3,
    venue: 0,
  };
  assert.equal(estimate(prices, base).net, 486);
  assert.equal(estimate(prices, { ...base, daily: 0 }).payback, null);
  assert.equal(estimate(prices, { ...base, venue: 10 }).net, 426);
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
