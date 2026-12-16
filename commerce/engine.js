import { random, hash, gateway, verify } from "./providers.js";
import { states, validDate, lane } from "./shipping.js";
import { policies, extras } from "../store/catalog.js";
import config from "./pricing.cjs";
export class Input extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const check = (
  ok,
  msg = "Please check the information and try again.",
  code,
) => {
  if (!ok) throw new Input(msg, code);
};
const txt = (v, n = 120) => {
  check(
    typeof v === "string" &&
      v.trim().length &&
      v.length <= n &&
      !/[\x00-\x08\x0b-\x1f]/.test(v.replace(/\r?\n/g, " ")),
  );
  return v.trim();
};
const integer = (v, max = 99999999) => {
  check(Number.isSafeInteger(v) && v >= 0 && v <= max);
  return v;
};
const date = () => new Date().toISOString().slice(0, 10);
const amounts = (c) => "$" + (c / 100).toFixed(2);
const byId = Object.fromEntries(config.stations.map((s) => [s.slots, s]));
const initial = {
  mode: "closed",
  batches: {
    [config.initialBatch.month]: {
      enabled: false,
      cutoff: "",
      start: "",
      end: "",
      capacity: {},
      used: {},
    },
  },
  accessories: {},
};
const schema = [
  "CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)",
  "CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, version INTEGER, secret TEXT UNIQUE, data TEXT, created INTEGER)",
  "CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS guard (ok INTEGER NOT NULL CHECK(ok=1))",
  "CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, recipient TEXT, subject TEXT, body TEXT, tries INTEGER DEFAULT 0, due INTEGER)",
  "CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY, hits INTEGER, expires INTEGER)",
  "CREATE INDEX IF NOT EXISTS created_idx ON records(created)",
  "CREATE INDEX IF NOT EXISTS mail_idx ON outbox(due)",
  "CREATE INDEX IF NOT EXISTS limit_idx ON limits(expires)",
];
const initialized = new WeakSet();
export async function engine(env, origin, provider = gateway(env)) {
  const db = env.DB;
  check(db, "Order storage is unavailable. Please contact us.", 503);
  const sql = (query, ...values) => db.prepare(query).bind(...values);
  if (!initialized.has(db)) {
    await db.batch([
      ...schema.map((s) => db.prepare(s)),
      sql(
        "INSERT OR IGNORE INTO settings VALUES(1,1,?)",
        JSON.stringify(initial),
      ),
    ]);
    initialized.add(db);
  }
  const live = env.STAGE === "production";
  // Manual inquiries must never become a backlog of unsolicited emails.
  const queueMail = !live || Boolean(env.MAIL_KEY && env.MAIL_FROM);
  const row = async (s) => {
    const r = await s.first();
    check(r, "Record unavailable. Check your private key.", 404);
    return { ...JSON.parse(r.data), version: r.version };
  };
  const settings = () => row(sql("SELECT * FROM settings WHERE id=1"));
  const get = (id) => row(sql("SELECT * FROM records WHERE id=?", txt(id, 60)));
  const access = async (key) =>
    row(sql("SELECT * FROM records WHERE secret=?", await hash(txt(key, 60))));
  // D1 batch rolls back on a failed CHECK. Every reservation and release compares both revisions.
  const guard = (table, id, version) =>
    sql(
      "INSERT INTO guard SELECT EXISTS(SELECT 1 FROM " +
        table +
        " WHERE id=? AND version=?)",
      id,
      version,
    );
  const clean = sql("DELETE FROM guard");
  async function commit(batch) {
    try {
      await db.batch([...batch, clean]);
    } catch (e) {
      if (/constraint|guard/i.test(e.message))
        throw new Input("This record changed. Reload and retry.", 409);
      throw e;
    }
  }
  const saveSettings = (c) => [
    guard("settings", 1, c.version),
    sql(
      "UPDATE settings SET version=version+1,data=? WHERE id=1",
      JSON.stringify(c),
    ),
  ];
  function notification(o, label, key) {
    let body = "Hello " + o.name + ",\n\n" + label + " for " + o.id + ".\n";
    if (o.lines.length)
      body +=
        o.lines.map((l) => l.qty + " × " + l.name).join(", ") +
        "\nTarget batch " +
        o.batch +
        "\n";
    if (o.total != null)
      body +=
        "Total " +
        amounts(o.total) +
        " including shipping " +
        amounts(o.shipping) +
        " and tax " +
        amounts(o.tax) +
        ".\n";
    if (o.start) body += "Dispatch " + o.start + " to " + o.end + ".\n";
    if (o.status === "delay")
      body +=
        "Please approve dispatch by " +
        o.proposed +
        " or cancel for a full refund. Without approval by " +
        o.respondBy +
        " we will cancel and refund.\n";
    if (o.tracking) body += "Tracking " + o.tracking + "\n";
    if (o.reply) body += "\n" + o.reply + "\n";
    body +=
      "\nReview your request at " +
      o.origin +
      "/tracking/" +
      (key ? "#" + key : " using your private tracking key.") +
      "\n\nNevaRed";
    return sql(
      "INSERT INTO outbox(id,recipient,subject,body,due) VALUES(?,?,?,?,?)",
      random(),
      o.email,
      "NevaRed · " + label + " · " + o.id,
      body,
      Date.now(),
    );
  }
  async function save(o, label, c, event) {
    o.history.push([Date.now(), label]);
    const batch = [
      guard("records", o.id, o.version),
      sql(
        "UPDATE records SET version=version+1,data=? WHERE id=?",
        JSON.stringify(o),
        o.id,
      ),
    ];
    if (c) batch.push(...saveSettings(c));
    if (event)
      batch.push(sql("INSERT INTO events VALUES(?,?)", event, Date.now()));
    if (
      queueMail &&
      ![
        "Preparing payment",
        "Checkout created",
        "Payment reconciliation needed",
      ].includes(label)
    )
      batch.push(notification(o, label));
    await commit(batch);
    return get(o.id);
  }
  async function limit(ip, route) {
    const bucket = Math.floor(Date.now() / 60000);
    const id = await hash(ip + ":" + route + ":" + bucket);
    const result = await sql(
      "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits",
      id,
      bucket + 3,
    ).first();
    check(
      result.hits <= (route === "request" ? 8 : 65),
      "Please wait one minute before trying again.",
      429,
    );
    if (result.hits === 1)
      await sql("DELETE FROM limits WHERE expires<?", bucket).run();
  }
  async function request(data) {
    const c = await settings(),
      key = random(),
      id = "NR-" + random().slice(0, 14).toUpperCase();
    const o = {
      id,
      origin,
      kind: txt(data.kind, 12),
      created: Date.now(),
      name: txt(data.name, 90),
      email: txt(data.email, 190).toLowerCase(),
      status: "received",
      lines: [],
      history: [],
      message: data.message ? txt(data.message, 1500) : "",
    };
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email) && !o.name.includes("\n"));
    check(["contact", "bulk", "support", "order"].includes(o.kind));
    if (o.kind === "order") {
      check(
        data.agree === true &&
          data.terms === policies &&
          Object.hasOwn(c.batches, data.batch),
        "Check your batch and accept the terms.",
      );
      o.batch = data.batch;
      o.terms = policies;
      for (const k of ["street", "city", "zip", "country", "state"])
        o[k] = txt(data[k]);
      o.state = o.state.toUpperCase();
      o.country = o.country.toUpperCase();
      check(
        /^[A-Z]{2}$/.test(o.country) &&
          o.zip.length <= 15 &&
          o.state.length <= 60,
      );
      if (o.country === "US")
        check(
          /^\d{5}(-\d{4})?$/.test(o.zip) && /^[A-Z]{2}$/.test(o.state),
          "Enter a US ZIP and two-letter state code.",
        );
      check(
        data.cart && typeof data.cart === "object" && !Array.isArray(data.cart),
      );
      for (const [sku, qty] of Object.entries(data.cart)) {
        check(
          integer(qty, 999) > 0 &&
            (Object.hasOwn(byId, sku) || Object.hasOwn(extras, sku)),
        );
        const item = byId[sku];
        o.lines.push({
          sku,
          qty,
          name: item ? "NevaRed " + sku : extras[sku],
          price: item ? item.preorder * 100 : null,
        });
      }
      check(o.lines.length);
      const rates = o.lines.map((l) =>
        lane({ ...o, slots: +l.sku }, config.shipping),
      );
      if (rates.every((n) => n !== null))
        o.suggested = rates.reduce((n, r, i) => n + r * o.lines[i].qty, 0);
    } else check(o.message);
    const subject = o.kind === "order" ? "Quote requested" : "Request received";
    o.history.push([o.created, subject]);
    await commit([
      sql(
        "INSERT INTO records VALUES(?,1,?,?,?)",
        id,
        await hash(key),
        JSON.stringify(o),
        o.created,
      ),
      ...(queueMail ? [notification(o, subject, key)] : []),
    ]);
    return { id, key };
  }
  const enabled = (c) =>
    (c.mode === "test" &&
      !live &&
      env.STRIPE_KEY?.startsWith("sk_test_") &&
      env.WEBHOOK_SECRET?.startsWith("whsec_")) ||
    (live &&
      origin === "https://nevared.com" &&
      ["controlled", "open"].includes(c.mode) &&
      env.PAYMENTS_APPROVED === c.mode &&
      env.STRIPE_KEY?.startsWith("sk_live_") &&
      env.WEBHOOK_SECRET?.startsWith("whsec_") &&
      env.MAIL_KEY &&
      env.MAIL_FROM &&
      env.AUTOMATION_READY === "yes");
  function canPay(o, c) {
    const b = c.batches[o.batch];
    return !!(
      enabled(c) &&
      o.status === "quoted" &&
      o.terms === policies &&
      o.origin === origin &&
      b?.enabled &&
      b.cutoff > date() &&
      b.start === o.start &&
      b.end === o.end &&
      o.country === "US" &&
      states.includes(o.state) &&
      o.total >= 50 &&
      o.total <= 99999999 &&
      (c.mode !== "controlled" ||
        (env.CONTROLLED_ORDER === o.id && env.CONTROLLED_EMAIL === o.email)) &&
      o.lines.every(
        (l) =>
          l.price > 0 &&
          (["4", "8"].includes(l.sku) ||
            (!byId[l.sku] &&
              l.sku !== "custom" &&
              c.accessories[l.sku] === l.price)) &&
          (b.capacity[l.sku] || 0) >= (b.used[l.sku] || 0) + l.qty,
      )
    );
  }
  async function status(key) {
    const o = await access(key),
      c = await settings();
    const {
      id,
      kind,
      lines,
      batch,
      status,
      history,
      shipping,
      tax,
      total,
      start,
      end,
      reply,
      proposed,
      respondBy,
      tracking,
      version,
    } = o;
    return {
      id,
      kind,
      lines,
      batch,
      status,
      history,
      shipping,
      tax,
      total,
      start,
      end,
      reply,
      proposed,
      respondBy,
      tracking,
      version,
      pay: canPay(o, c),
      mode: c.mode,
      staging: !live,
    };
  }
  async function configure(f) {
    const c = await settings();
    if (f.action === "pause") {
      c.mode = "closed";
      await commit(saveSettings(c));
      return sweep(true);
    }
    check(c.version === f.version, "Refresh settings first.", 409);
    if (f.action === "mode") {
      check(["closed", "test", "controlled", "open"].includes(f.mode));
      c.mode = f.mode;
      check(
        c.mode === "closed" || enabled(c),
        "The environment has not been authorized for this payment mode.",
      );
    } else if (f.action === "batch") {
      const id = txt(f.month, 7);
      check(validDate(id + "-01") && id >= "2027-02");
      const used = c.batches[id]?.used || {},
        capacity = {};
      for (const k of [
        "4",
        "8",
        ...Object.keys(extras).filter((k) => k !== "custom"),
      ]) {
        capacity[k] = integer(f.capacity?.[k] ?? 0, 100000);
        check(
          capacity[k] >= (used[k] || 0),
          "Capacity is below allocated stock.",
        );
      }
      if (f.enabled)
        check(
          [f.cutoff, f.start, f.end].every(validDate) &&
            f.cutoff > date() &&
            f.start >= f.cutoff &&
            f.end >= f.start,
          "Choose a future cutoff and a valid dispatch window.",
        );
      c.batches[id] = {
        used,
        capacity,
        enabled: f.enabled === true,
        cutoff: f.cutoff || "",
        start: f.start || "",
        end: f.end || "",
      };
    } else if (f.action === "accessory") {
      check(Object.hasOwn(extras, f.sku) && f.sku !== "custom");
      c.accessories[f.sku] = integer(f.cents);
    } else check(false);
    await commit(saveSettings(c));
  }
  async function admin(f) {
    if (["batch", "mode", "pause", "accessory"].includes(f.action))
      return configure(f);
    if (f.action === "sweep") return sweep();
    const o = await get(f.id),
      c = await settings();
    check(o.version === f.version, "Refresh the order first.", 409);
    if (f.action === "quote") {
      check(
        ["received", "quoted"].includes(o.status) &&
          o.kind === "order" &&
          f.reviewed === true,
      );
      const b = c.batches[o.batch];
      check(
        b.enabled && b.cutoff > date(),
        "Set the confirmed batch window first.",
      );
      o.start = b.start;
      o.end = b.end;
      o.shipping = integer(f.shipping);
      o.tax = integer(f.tax);
      check(
        o.shipping > 0 ||
          (config.shipping.freeApproved && o.suggested === 0) ||
          !live,
        "Free shipping requires approval.",
      );
      o.reply = txt(f.reply, 1500);
      for (const l of o.lines)
        if (!byId[l.sku])
          l.price = c.accessories[l.sku] || integer(f.custom?.[l.sku] || 0);
      check(
        o.lines.every((l) => l.price > 0),
        "Enter each missing accessory or custom price first.",
      );
      o.total = integer(
        o.lines.reduce((sum, l) => sum + l.price * l.qty, o.shipping + o.tax),
      );
      o.status = "quoted";
      return save(o, "Quote approved", c);
    }
    if (f.action === "reply") {
      o.reply = txt(f.reply, 1500);
      return save(o, "Support update");
    }
    if (f.action === "delay") {
      check(
        o.status === "paid" &&
          validDate(f.proposed) &&
          validDate(f.respondBy) &&
          f.proposed > o.end &&
          f.respondBy > date() &&
          f.respondBy <= o.end,
        "Choose a response deadline by the current dispatch deadline and a later proposed date.",
      );
      o.proposed = f.proposed;
      o.respondBy = f.respondBy;
      o.status = "delay";
      return save(o, "Shipment delay · Response needed");
    }
    if (f.action === "ship") {
      check(
        o.status === "paid" && date() >= o.start && date() <= o.end,
        "Check paid status and dispatch dates.",
      );
      o.tracking = txt(f.tracking);
      o.status = "shipped";
      return save(o, "Shipment dispatched");
    }
    if (f.action === "cancel") return cancel(o);
    if (f.action === "sync") return sync(o);
    check(false);
  }
  async function checkout(key, version, agree) {
    const o = await access(key),
      c = await settings();
    check(
      agree === true && version === o.version && canPay(o, c),
      "Checkout is unavailable or the quote changed. Refresh your order.",
      409,
    );
    const b = c.batches[o.batch];
    for (const l of o.lines) b.used[l.sku] = (b.used[l.sku] || 0) + l.qty;
    o.status = "creating";
    o.accepted = Date.now();
    o.expires = Math.floor(Date.now() / 1000) + 3600;
    const held = await save(o, "Preparing payment", c);
    return createSession(held);
  }
  async function createSession(o) {
    check(
      Date.now() - o.accepted < 23 * 3600000,
      "Reconcile the session in Stripe before continuing.",
    );
    const s = await provider.create(o);
    check(
      s.livemode === live &&
        s.id?.startsWith(live ? "cs_live_" : "cs_test_") &&
        s.client_reference_id === o.id &&
        s.amount_total === o.total &&
        s.currency === "usd" &&
        new URL(s.url).origin === "https://checkout.stripe.com",
      "Check processor configuration.",
      502,
    );
    o.session = s.id;
    o.status = "pending";
    const pending = await save(o, "Checkout created");
    if (!enabled(await settings())) {
      await cancel(pending);
      throw new Input("Checkout paused.", 409);
    }
    return { url: s.url };
  }
  async function release(o, status, label, event) {
    const c = await settings(),
      b = c.batches[o.batch];
    for (const l of o.lines) b.used[l.sku] = integer(b.used[l.sku] - l.qty);
    o.status = status;
    return save(o, label, c, event);
  }
  async function settle(o, s, event) {
    check(
      o.session === s.id &&
        s.client_reference_id === o.id &&
        s.livemode === live &&
        s.currency === "usd" &&
        s.amount_total === o.total,
      "Session mismatch.",
      409,
    );
    if (o.status !== "pending") return;
    if (s.payment_status === "paid" && s.status === "complete") {
      check(/^pi_/.test(s.payment_intent));
      o.status = "paid";
      o.intent = s.payment_intent;
      return save(o, "Payment received · Order confirmed", null, event);
    }
    if (s.status === "expired" && s.payment_status === "unpaid")
      return release(o, "expired", "Checkout expired", event);
  }
  async function finishRefund(o, r, event) {
    check(
      r.payment_intent === o.intent &&
        r.amount === o.total &&
        r.currency === "usd" &&
        r.livemode === live &&
        r.id?.startsWith("re_") &&
        (!o.refund || o.refund === r.id),
      "Refund mismatch.",
      409,
    );
    if (o.status !== "refunding") return;
    const previous = o.refund;
    o.refund = r.id;
    if (r.status === "succeeded")
      return release(o, "refunded", "Refund confirmed", event);
    if (["failed", "canceled"].includes(r.status)) {
      o.status = "refund_review";
      return save(o, "Refund requires review", null, event);
    }
    if (!previous) return save(o, "Refund pending", null, event);
  }
  async function cancel(o) {
    if (["received", "quoted"].includes(o.status)) {
      o.status = "cancelled";
      return save(o, "Request cancelled");
    }
    if (o.status === "pending") {
      let latest;
      try {
        latest = await provider.expire(o.session);
      } catch (error) {
        latest = await provider.session(o.session);
        if (latest.status === "open") throw error;
      }
      await settle(o, latest);
      if (latest.payment_status === "paid")
        throw new Input(
          "Payment completed before cancellation. Refresh to request a refund.",
          409,
        );
      return;
    }
    if (["paid", "delay"].includes(o.status)) {
      o.status = "refunding";
      return sync(await save(o, "Cancelled · Refund requested"));
    }
    check(
      ["refunded", "cancelled", "expired", "refunding"].includes(o.status),
      "Contact support to review this order.",
    );
  }
  async function sync(o) {
    if (o.status === "creating") return createSession(o);
    if (o.status === "pending") {
      const s = await provider.session(o.session);
      if (s.status === "open" && !enabled(await settings())) return cancel(o);
      return settle(o, s);
    }
    if (o.status === "refunding")
      return finishRefund(
        o,
        o.refund
          ? await provider.refundState(o.refund)
          : await provider.refund(o),
      );
    if (
      (o.status === "delay" && date() >= o.respondBy) ||
      (o.status === "paid" && date() > o.end)
    )
      return cancel(o);
  }
  async function customer(f) {
    const o = await access(f.key);
    if (f.action === "cancel") await cancel(o);
    else if (f.action === "accept") {
      check(
        o.status === "delay" && f.version === o.version && date() < o.respondBy,
        "This offer has expired or changed.",
      );
      o.end = o.proposed;
      o.status = "paid";
      o.consent = Date.now();
      await save(o, "Revised dispatch accepted");
    } else if (
      f.action === "refresh" &&
      ["pending", "refunding"].includes(o.status)
    )
      await sync(o);
    return status(f.key);
  }
  async function webhook(raw, sig) {
    check(
      await verify(raw, sig, env.WEBHOOK_SECRET),
      "Invalid signature.",
      401,
    );
    const event = JSON.parse(raw);
    check(event.livemode === live && typeof event.id === "string");
    if (await sql("SELECT 1 FROM events WHERE id=?", event.id).first()) return;
    const item = event.data.object;
    if (
      [
        "checkout.session.completed",
        "checkout.session.expired",
        "checkout.session.async_payment_succeeded",
        "checkout.session.async_payment_failed",
      ].includes(event.type)
    ) {
      const o = await get(item.client_reference_id);
      check(o.session && o.session === item.id, "Session not linked yet.", 409);
      if (
        event.type.endsWith("async_payment_failed") &&
        o.status === "pending"
      ) {
        const current = await provider.session(o.session);
        check(
          current.payment_status === "unpaid" &&
            current.status === "complete" &&
            current.amount_total === o.total &&
            current.client_reference_id === o.id &&
            current.livemode === live,
        );
        return release(o, "failed", "Payment failed", event.id);
      }
      await settle(o, item, event.id);
    } else if (
      ["refund.updated", "refund.created", "refund.failed"].includes(
        event.type,
      ) &&
      item.metadata?.order
    ) {
      const o = await get(item.metadata.order);
      await finishRefund(o, await provider.refundState(item.id), event.id);
    }
  }
  async function flush() {
    const rows = (
      await sql(
        "SELECT * FROM outbox WHERE due<=? AND tries<8 ORDER BY due LIMIT 5",
        Date.now(),
      ).all()
    ).results;
    for (const m of rows) {
      const claimed = await sql(
        "UPDATE outbox SET tries=tries+1,due=? WHERE id=? AND tries=?",
        Date.now() + Math.min(3600, 60 * 2 ** m.tries) * 1000,
        m.id,
        m.tries,
      ).run();
      if (!claimed.meta.changes) continue;
      try {
        await provider.mail(m);
        await sql("DELETE FROM outbox WHERE id=?", m.id).run();
      } catch {
        /* Retry from the durable outbox. */
      }
    }
  }
  async function sweep(pausing = false) {
    const rows = (
      await sql(
        pausing
          ? "SELECT data,version FROM records WHERE json_extract(data,'$.status')='pending' ORDER BY coalesce(json_extract(data,'$.checked'),0),created LIMIT 6"
          : "SELECT data,version FROM records WHERE json_extract(data,'$.status') IN ('creating','pending','refunding','delay','paid') ORDER BY coalesce(json_extract(data,'$.checked'),0),created LIMIT 6",
      ).all()
    ).results;
    const errors = [];
    for (const r of rows) {
      const o = { ...JSON.parse(r.data), version: r.version };
      try {
        await sync(o);
      } catch {
        errors.push(o.id);
      }
      await sql(
        "UPDATE records SET data=json_set(data,'$.checked',?) WHERE id=? AND version=?",
        Date.now(),
        o.id,
        o.version,
      ).run();
    }
    if (env.MAIL_KEY && !pausing) await flush();
    return { errors };
  }
  async function list(cursor = Number.MAX_SAFE_INTEGER) {
    const rows = (
      await sql(
        "SELECT data,version,rowid AS cursor FROM records WHERE rowid<? ORDER BY rowid DESC LIMIT 100",
        integer(cursor, Number.MAX_SAFE_INTEGER),
      ).all()
    ).results;
    return {
      settings: await settings(),
      orders: rows.map((r) => ({ ...JSON.parse(r.data), version: r.version })),
      cursor: rows.length === 100 ? rows.at(-1).cursor : null,
      outbox: await sql(
        "SELECT count(*) AS waiting,sum(tries>=8) AS exhausted FROM outbox",
      ).first(),
      staging: !live,
    };
  }
  return {
    limit,
    settings,
    request,
    status,
    admin,
    checkout,
    customer,
    webhook,
    flush,
    sweep,
    list,
  };
}
