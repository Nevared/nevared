import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import Stripe from "stripe";
import { create } from "./server.mjs";
import { lane, terms, today } from "./store.mjs";
import { home, product } from "./views.mjs";
const later = (n) =>
  new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
const plan = {
  month: "2027-02",
  enabled: "on",
  cutoff: later(1),
  start: later(4),
  end: later(6),
  p8: "on",
  qty8: "2",
  p4: "on",
  qty4: "2",
  p16: "on",
  qty16: "4",
};
const req = {
  slots: "8",
  qty: "2",
  setup: "One location",
  name: "Demo",
  email: "demo@example.invalid",
  street: "Test",
  city: "Test",
  state: "FL",
  zip: "33440",
  country: "US",
};
const approve = { rate: "12.50", confirm: "on" };
function setup(t, options = {}) {
  const app = create(options),
    d = app.data;
  t.after(() => d.db.close());
  const b = d.batch({ ...plan, ...d.batches()[0], ...plan });
  const request = (f = {}) => d.request({ ...req, batch: b.id, ...f });
  const review = (f = {}) => d.change(request(f).id, "approve", approve);
  return { ...app, d, b, request, review };
}
test("default batch disabled, quotes cannot charge, live Stripe credentials rejected", (t) => {
  const { data: d } = create();
  const b = d.batches()[0];
  assert.equal(b.enabled, false);
  const o = d.request({ ...req, batch: b.id });
  assert.throws(() => d.change(o.id, "approve", approve));
  assert.throws(() => d.change(o.id, "checkout", { terms }));
  assert.throws(() =>
    create({ secret: "sk_live_disabled", webhook: "whsec_test" }),
  );
  d.db.close();
});
test("free service requires exact eligible lane, compact SKU and explicit enablement", () => {
  const policy = {
    lanes: [{ state: "FL", zip: req.zip, slots: 8, approved: true, cents: 0 }],
  };
  const o = { ...req, slots: 8 };
  assert.equal(lane(o, policy), null);
  policy.freeApproved = true;
  assert.equal(lane(o, policy), 0);
  for (const patch of [
    { slots: 12 },
    { state: "AK" },
    { state: "HI" },
    { state: "PR" },
    { country: "FR" },
    { zip: "33441" },
  ])
    assert.equal(lane({ ...o, ...patch }, policy), null);
});
test("batch revisions, blackout, capacities, immutable order snapshot, input checks", (t) => {
  const { b, d, request, review } = setup(t);
  assert.throws(() => d.batch({ ...plan, cutoff: later(-1) }));
  assert.throws(() => d.batch({ ...plan, end: later(2) }));
  for (const qty of ["-2", "0", "1.5", "NaN"])
    assert.throws(() => request({ qty }));
  for (const patch of [
    { state: "AK" },
    { state: "HI" },
    { state: "PR" },
    { country: "CA" },
    { slots: "16" },
  ])
    assert.throws(() => review(patch));
  assert.throws(() =>
    d.change(request().id, "approve", { ...approve, rate: "0" }),
  );
  const a = review({ unit: 1 }),
    second = review();
  assert.equal(a.total, 172300);
  assert.throws(() => d.change(a.id, "checkout", {}));
  d.change(a.id, "checkout", { terms });
  assert.throws(() => d.change(second.id, "checkout", { terms }));
  d.change(a.id, "session", { id: "cs_1" });
  d.change(a.id, "expired");
  const changed = d.batch({ ...b, ...plan, enabled: "", month: "2027-03" });
  assert.throws(() => d.change(second.id, "checkout", { terms }));
  assert.equal(d.order(a.id).batch.month, b.month);
  assert.equal(changed.month, "2027-03");
  assert.match(home(d.batches()), /March 2027 Preorder Batch/);
  assert.throws(() => d.batch({ ...plan, ...b }));
  const separate = d.batch({ ...plan, p8: "", month: "2027-04" });
  assert.throws(() => request({ batch: separate.id }));
  assert.equal(request({ slots: "4", batch: separate.id }).unit, 69900);
});
test("dispatch consent preserves original commitment, missed deadline refunds once", async (t) => {
  const { review, d, sweep } = setup(t);
  const o = review();
  const act = (action, f) => d.change(o.id, action, f);
  act("checkout", { terms });
  act("session", { id: "test" });
  act("paid", {
    id: "test",
    amount_total: o.total,
    currency: "usd",
    payment_status: "paid",
    livemode: false,
    payment_intent: "test",
  });
  const proposal = {
    reason: "Transport delay",
    start: later(7),
    end: later(8),
    reply: today(),
  };
  act("delay", proposal);
  assert.throws(() => act("accept", { end: later(4) }));
  const accepted = act("accept", proposal);
  assert.equal(accepted.accepted.commitment.end, plan.end);
  assert.equal(accepted.commitment.end, proposal.end);
  const waiting = act("delay", { ...proposal, end: later(10) });
  waiting.proposal.reply = later(-1);
  d.db
    .prepare("UPDATE orders SET data=? WHERE id=?")
    .run(JSON.stringify(waiting), o.id);
  await sweep();
  await sweep();
  assert.equal(d.order(o.id).status, "refunded");
  assert.equal(
    d.db
      .prepare(
        "SELECT count(*) n FROM mail WHERE subject LIKE '%Refund confirmed%'",
      )
      .get().n,
    1,
  );
});
test("HTTP access, signed test Stripe events, replay, amount and refund validation", async (t) => {
  const stripe = new Stripe("sk_test_mock");
  const webhook = "whsec_local";
  let details;
  const session = {
    id: "cs_test_123",
    livemode: false,
    url: "https://checkout.stripe.com/c/pay/cs_test_123",
  };
  stripe.checkout.sessions.create = async (params) => {
    details = params;
    return session;
  };
  stripe.refunds.create = async (p) => ({
    ...p,
    id: "re_1",
    status: "pending",
  });
  stripe.refunds.retrieve = async (id) => ({
    id,
    status: "succeeded",
    amount: 172300,
    payment_intent: "pi_test",
  });
  const { origin, server, review, d, sweep } = setup(t, {
    port: 4397,
    client: stripe,
    secret: "sk_test_mock",
    webhook,
  });
  server.listen(4397, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const send = (path, fields = {}, from = origin) =>
    fetch(origin + path, {
      method: "POST",
      headers: { origin: from },
      body: new URLSearchParams(fields),
      redirect: "manual",
    });
  const o = review(),
    url = "/order/" + o.id;
  assert.equal((await send("/admin/batch", plan)).status, 400);
  assert.equal(
    (await send(url + "/checkout", { terms }, "https://example.invalid"))
      .status,
    400,
  );
  for (const p of [
    "/.local/admin.key",
    "/pricing.json",
    "/preview.db",
    "/PRODUCT_CATALOG.xlsx",
    "/server.mjs",
  ])
    assert.equal((await fetch(origin + p)).status, 404);
  for (const p of [
    "/",
    "/preorder",
    "/stations/8",
    "/stations/4",
    "/marketplace",
  ]) {
    const response = await fetch(origin + p);
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    assert.doesNotMatch(
      await response.text(),
      /supplier|wholesale|free shipping|in stock|[0-9]% off/i,
    );
  }
  const response = await send(url + "/checkout", { terms, total: 1 });
  assert.equal(response.headers.get("location"), session.url);
  assert.equal(
    details.line_items.reduce(
      (v, i) => v + i.quantity * i.price_data.unit_amount,
      0,
    ),
    o.total,
  );
  const event = async (patch = {}, bad = false) => {
    const payload = JSON.stringify({
      type: "checkout.session.completed",
      livemode: false,
      data: {
        object: {
          ...session,
          client_reference_id: o.id,
          amount_total: o.total,
          payment_intent: "pi_test",
          payment_status: "paid",
          currency: "usd",
          ...patch,
        },
      },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhook,
    });
    return (
      await fetch(origin + "/stripe/webhook", {
        method: "POST",
        body: payload,
        headers: { "stripe-signature": bad ? "bad" : signature },
      })
    ).status;
  };
  assert.equal(await event({}, true), 400);
  assert.equal(await event({ amount_total: 1 }), 400);
  assert.equal(await event({ livemode: true }), 400);
  assert.equal(d.order(o.id).status, "pending");
  assert.equal(await event(), 200);
  assert.equal(await event(), 200);
  assert.equal(d.order(o.id).status, "paid");
  const messages = d.db.prepare("SELECT * FROM mail").all();
  assert.equal(messages.length, 2);
  for (const v of [
    o.number,
    "2 × NevaRed 8-slot",
    "$1,723",
    "February 2027",
    plan.end,
  ])
    assert.ok(messages[1].body.includes(v));
  await send(url + "/refund");
  assert.equal(d.order(o.id).status, "refund pending");
  await sweep();
  assert.equal(d.order(o.id).status, "refunded");
  assert.equal((await send(url + "/refund")).status, 400);
});

test("confirmation delivered to isolated loopback SMTP capture", async (t) => {
  const { createServer } = await import("node:net");
  const received = [];
  const sink = createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 local preview\r\n");
    let buffer = "",
      reading = false,
      body = "";
    socket.on("data", (chunk) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const i = buffer.indexOf("\r\n"),
          line = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (reading) {
          if (line !== ".") {
            body += line + "\n";
            continue;
          }
          received.push(body);
          body = "";
          reading = false;
          socket.write("250 captured\r\n");
        } else if (line === "DATA") {
          reading = true;
          socket.write("354 send\r\n");
        } else if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  sink.listen(0, "127.0.0.1");
  await once(sink, "listening");
  t.after(() => sink.close());
  const { review, d, sweep } = setup(t, { smtp: sink.address().port });
  const o = review();
  d.change(o.id, "checkout", { terms });
  d.change(o.id, "session", { id: "test" });
  d.change(o.id, "paid", {
    id: "test",
    amount_total: o.total,
    currency: "usd",
    payment_status: "paid",
    livemode: false,
    payment_intent: "test",
  });
  await sweep();
  await sweep();
  assert.equal(received.length, 2);
  assert.match(received[1], /Preorder confirmed/);
  assert.ok(received[1].includes(o.number));
});
