import { insights } from "./insights.js";
import { calculateTax } from "../store/tax.js";
import { initialize } from "./storage.js";
import { random, hash, gateway, verify } from "./providers.js";
import {
  paymentPolicy,
  hostedUrl,
  sessionMatches,
  refundMatches,
  quoteSnapshot,
} from "./payments.js";
import { delivery } from "./delivery.js";
import { validDate, lane, preorderDeadline } from "./shipping.js";
import {
  policies,
  extras,
  equipment,
  bundle,
  deliveryRoute,
} from "../store/catalog.js";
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
const nyDate = (when = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/New_York",
  }).formatToParts(when);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return get("year") + "-" + get("month") + "-" + get("day");
};
const amounts = (c) => "$" + (c / 100).toFixed(2);
const byId = Object.fromEntries(
  config.stations.filter((s) => s.listed !== false).map((s) => [s.slots, s]),
);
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
export async function engine(env, origin, provider = gateway(env)) {
  const db = env.DB;
  check(db, "Order storage is unavailable. Please contact us.", 503);
  const sql = (query, ...values) => db.prepare(query).bind(...values);
  await initialize(db, sql, initial);
  const live = env.STAGE === "production";
  // Manual inquiries must never become a backlog of unsolicited emails.
  const queueMail =
    !live ||
    Boolean(env.MAIL_MODE === "production" && env.MAIL_KEY && env.MAIL_FROM);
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
    if (o.kind === "order" && !o.street && o.status === "received")
      body +=
        "For exact shipping, add your delivery address in order tracking.\n";
    if (o.kind === "upgrade")
      body +=
        "Standard upgrade request · $" +
        config.upgrade +
        " per station. No change until confirmed.\n";
    if (o.lines.length)
      body +=
        o.lines
          .map(
            (l) =>
              l.qty +
              " × " +
              l.name +
              (l.price ? " · " + amounts(l.price * l.qty) : " · Custom quote"),
          )
          .join(", ") +
        (o.batch === "made-to-order"
          ? "\nMade to order. We ship within two months of payment. Carrier transit time is additional."
          : "\nTarget batch " + o.batch) +
        "\nPayment processing is separate from rental commission.\n";
    if (o.freeGround && o.total == null)
      body +=
        "Standard ground shipping is free. We’ll confirm the sales tax and total before you pay.\n";
    if (o.total != null)
      body +=
        "Total " +
        amounts(o.total) +
        " including shipping " +
        amounts(o.shipping) +
        " and tax " +
        amounts(o.tax) +
        ".\n";
    if (
      o.start &&
      !["cancelled", "refunded", "refunding", "shipped", "delay"].includes(
        o.status,
      )
    )
      body += "Dispatch " + o.start + " to " + o.end + ".\n";
    if (o.status === "delay")
      body +=
        "Proposed dispatch date " +
        o.proposed +
        ". Accept the change or cancel for a full refund. Without approval by " +
        o.respondBy +
        " we will cancel and refund.\n";
    if (o.tracking) body += "Tracking " + o.tracking + "\n";
    if (o.quoteTerms)
      body += "\nApproved configuration\n" + o.quoteTerms + "\n";
    if (label === "Support update" && o.reply) body += "\n" + o.reply + "\n";
    body +=
      "\nReview your request at " +
      o.origin +
      "/tracking/" +
      (key ? "#" + key : " using your private tracking key.") +
      "\n\nNevaRed";
    return sql(
      "INSERT INTO outbox(id,recipient,subject,body,due) VALUES(?,?,?,?,?)",
      (live ? "mp" : "mt") +
        Date.now().toString(16).padStart(12, "0") +
        random().slice(0, 34),
      o.email,
      "NevaRed · " + label + " · " + o.id,
      body,
      Date.now(),
    );
  }
  const ownerMail = live && queueMail && origin === "https://nevared.com";
  const ownerRecipient = env.OWNER_EMAIL || "cristian@nevared.com";
  // Only fixed labels and non-sensitive internal references go to the owner.
  function alertOwner(label, o) {
    const id =
      "mp" + Date.now().toString(16).padStart(12, "0") + random().slice(0, 34);
    const ref = o?.id || "Operations";
    return sql(
      "INSERT INTO outbox(id,recipient,subject,body,due) VALUES(?,?,?,?,?)",
      id,
      ownerRecipient,
      "NevaRed owner · " + label + " · " + ref,
      label +
        " · " +
        ref +
        (o?.total ? "\nOrder total " + amounts(o.total) : "") +
        (o?.end ? "\nShip by " + o.end : "") +
        "\nOpen https://nevared.com/manage/ to review.",
      Date.now(),
    );
  }
  async function dailyAlert(label, o) {
    const id = "alert-" + date() + "-" + label + "-" + (o?.id || "");
    if (await sql("SELECT 1 FROM events WHERE id=?", id).first()) return;
    try {
      await commit([
        sql("INSERT INTO events VALUES(?,?)", id, Date.now()),
        alertOwner(label, o),
      ]);
    } catch (e) {
      if (!(await sql("SELECT 1 FROM events WHERE id=?", id).first())) throw e;
    }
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
        "Dispute opened · Hold fulfillment",
      ].includes(label)
    )
      batch.push(notification(o, label));
    if (
      ownerMail &&
      /^(Payment received|Payment failed|Payment reconciliation|Refund|Cancelled|Request cancelled|Delivery address received|Revised dispatch|Dispute opened)/.test(
        label,
      )
    )
      batch.push(alertOwner(label, o));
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
    if (route === "activity" && result.hits > 65) return false;
    check(
      result.hits <= (route === "request" ? 8 : route === "auth_fail" ? 10 : 65),
      "Please wait one minute before trying again.",
      429,
    );
    if (result.hits === 1)
      await sql("DELETE FROM limits WHERE expires<?", bucket).run();
  }
  function deliveryAddress(o, data) {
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
  }
  function applyShipping(o) {
    const eligible =
      o.batch === "made-to-order" &&
      o.lines.length === 1 &&
      o.lines[0].sku === "8" &&
      bundle(config, { 8: o.lines[0].qty }, o.lines[0].plan);
    if (eligible) {
      const route = deliveryRoute(config, o);
      check(
        route !== "mismatch",
        "Check that the delivery state matches the ZIP code.",
      );
      if (route !== "quote") {
        o.freeGround = true;
        o.suggested = 0;
      }
    }
  }
  async function request(data) {
    check(
      !(typeof data.website === "string" && data.website.trim().length > 0),
    );
    // Retries reuse a browser-generated 192-bit nonce. Only a verifier and
    // request digest are persisted in the record, never the raw nonce.
    const nonce = data.nonce;
    if (nonce !== undefined)
      check(typeof nonce === "string" && /^[a-f0-9]{48}$/.test(nonce));
    const key = nonce
      ? (await hash("tracking-v1:" + nonce)).slice(0, 48)
      : random();
    const secret = await hash(key);
    const fingerprint = nonce ? await hash(JSON.stringify(data)) : undefined;
    async function replay() {
      const r = await sql(
        "SELECT id,json_extract(data,'$.fingerprint') AS fingerprint FROM records WHERE secret=?",
        secret,
      ).first();
      if (!r) return;
      check(
        r.fingerprint === fingerprint,
        "Request changed. Start a new submission.",
        409,
      );
      return { id: r.id, key };
    }
    if (nonce) {
      const existing = await replay();
      if (existing) return existing;
    }
    const c = await settings(),
      id = "NR-" + random().slice(0, 14).toUpperCase();
    const o = {
      id,
      fingerprint,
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
    check(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email) &&
        !/[\n@]|https?:|www\./i.test(o.name),
    );
    check(
      [
        "contact",
        "bulk",
        "support",
        "upgrade",
        "financing",
        "for-venues",
        "order",
      ].includes(o.kind),
    );
    if (o.kind === "for-venues")
      o.message =
        txt(data.venueType, 40) +
        " · " +
        txt(data.place) +
        " — " +
        txt(data.message, 1200);
    if (o.kind === "order") {
      check(
        data.agree === true &&
          data.terms === policies &&
          typeof data.batch === "string" &&
          Object.hasOwn(c.batches, data.batch) &&
          (data.batch !== "made-to-order" || c.batches[data.batch].enabled),
        "Check your batch and accept the terms.",
      );
      o.batch = data.batch;
      o.terms = policies;
      if (data.shortQuote === true) {
        o.zip = txt(data.zip, 15);
        check(
          /^(?:[0-9]{5}(?:-[0-9]{4})?|(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9 -]{3,15})$/.test(
            o.zip,
          ),
          "Enter a ZIP or postal code.",
        );
      } else deliveryAddress(o, data);
      check(
        data.cart && typeof data.cart === "object" && !Array.isArray(data.cart),
      );
      for (const [sku, qty] of Object.entries(data.cart)) {
        check(
          integer(qty, 999) > 0 &&
            (Object.hasOwn(byId, sku) || Object.hasOwn(extras, sku)),
        );
        const item = byId[sku];
        if (sku === "8")
          check(
            typeof data.plan === "string" &&
              Object.hasOwn(config.plans, data.plan),
            "Choose Starter or Standard.",
          );
        const selection = equipment(config, sku, qty, data.plan);
        const plan =
          sku === "8"
            ? {
                plan: data.plan,
                commission: selection.commission,
                custom: selection.total === null,
              }
            : {};
        o.lines.push({
          ...plan,
          sku,
          qty,
          name: item
            ? "NevaRed " +
              sku +
              (selection.name
                ? " · " +
                  selection.name +
                  " · " +
                  selection.commission +
                  "% rental commission"
                : " · " + selection.commission + "% rental commission")
            : extras[sku],
          price: selection?.unit ? selection.unit * 100 : null,
        });
      }
      check(o.lines.length);
      const rates = o.lines.map((l) =>
        lane({ ...o, slots: +l.sku }, config.shipping),
      );
      if (rates.every((n) => n !== null))
        o.suggested = rates.reduce((n, r, i) => n + r * o.lines[i].qty, 0);
      if (o.street) applyShipping(o);
      if (data.purchase) {
        const item = bundle(config, data.cart, data.plan);
        check(
          o.street &&
            /\d/.test(o.street) &&
            /[a-z]/i.test(o.street) &&
            /[a-z]/i.test(o.city),
          "Check the street number, street name and city.",
        );
        check(
          nonce &&
            item &&
            o.freeGround &&
            o.batch === "made-to-order" &&
            data.subtotal === item.total * 100 &&
            data.purchase === "card",
          "Check the address, plan and order total before continuing.",
          409,
        );
        o.shipping = 0;
        {
          const subtotal = item.total * 100;
          const computed = calculateTax(
            o.state,
            o.zip,
            data.county,
            subtotal,
            o.lines[0].qty,
          );
          check(
            computed && (o.state !== "FL" || data.expectedTax === computed.tax),
            "Check your delivery ZIP, county and tax total. Refresh the page if the rate has changed.",
            409,
          );
          o.direct = true;
          o.tax = computed.tax;
          if (computed.county) {
            o.county = computed.county;
            o.taxDetail = computed;
          }
          o.total = subtotal + o.tax;
          o.batchRevision = c.batches[o.batch].revision;
          o.quoteTerms =
            o.lines[0].name +
            " · Each station includes 8 power banks, payment reader, US power adapter, activated rental software and one-year limited hardware warranty. Customer pays warranty shipping." +
            (o.county
              ? " " +
                o.county +
                " County, FL · " +
                computed.bps / 100 +
                "% sales tax."
              : "") +
            " · Free standard ground shipping · Ships within two months of payment, plus transit.";
          o.status = "quoted";
          check(
            canPay(o, c),
            "Online payment is paused. Refresh to request a quote.",
            409,
          );
        }
      }
    } else {
      check(!data.purchase);
      check(o.message);
    }
    const subject = o.direct
      ? "Checkout ready"
      : o.kind === "order"
        ? "Quote requested"
        : "Request received";
    o.history.push([o.created, subject]);
    try {
      await commit([
        sql(
          "INSERT INTO records VALUES(?,1,?,?,?)",
          id,
          secret,
          JSON.stringify(o),
          o.created,
        ),
        ...(queueMail ? [notification(o, subject, key)] : []),
        ...(ownerMail && !o.direct
          ? [
              alertOwner(
                o.kind === "order"
                  ? "New equipment quote"
                  : "New " + o.kind + " request",
                o,
              ),
            ]
          : []),
      ]);
    } catch (e) {
      if (nonce) {
        const existing = await replay();
        if (existing) return existing;
      }
      throw e;
    }
    return { id, key };
  }
  const { enabled, canPay, canContinue } = paymentPolicy(env, origin);
  const { flush, problems, retry } = delivery(sql, provider, env);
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
      direct: !!o.direct,
      freeGround: !!o.freeGround,
      taxReview: !!o.taxReview,
      needsAddress: o.kind === "order" && !o.street && o.status === "received",
      zip: o.zip,
      quoteTerms: o.quoteTerms,
      accepted: o.accepted,
      originalEnd: o.originalEnd ?? o.agreement?.end,
      resume: canContinue(o, c),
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
    } else if (f.action === "madeToOrder") {
      const previous = c.batches["made-to-order"];
      check(
        typeof f.enabled === "boolean" && f.enabled !== !!previous?.enabled,
      );
      c.batches["made-to-order"] = {
        enabled: f.enabled,
        revision: (previous?.revision ?? 0) + 1,
        used: previous?.used ?? {},
        capacity: {},
      };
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
        revision: (c.batches[id]?.revision || 0) + 1,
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
    if (
      ["batch", "mode", "pause", "accessory", "madeToOrder"].includes(f.action)
    )
      return configure(f);
    if (f.action === "retryMail") {
      check(
        env.MAIL_KEY &&
          env.MAIL_FROM &&
          f.verified === true &&
          (await retry(txt(f.mailId, 48))),
        "Check delivery in the provider first. Retry only after the final backoff expires.",
      );
      return;
    }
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
      check(
        o.street && o.city && o.country && o.state,
        "The customer must add a delivery address through tracking first.",
      );
      const b = c.batches[o.batch];
      check(
        b.enabled && (o.batch === "made-to-order" || b.cutoff > date()),
        "Set the confirmed batch window first.",
      );
      o.batchRevision = b.revision;
      o.start = b.start;
      o.end = b.end;
      check(!o.direct, "Online checkout totals cannot be changed.");
      o.shipping = integer(f.shipping);
      o.tax = integer(f.tax);
      check(
        !o.freeGround || o.shipping === 0,
        "Shipping is free for this order.",
      );
      check(
        !(
          o.country === "US" &&
          config.shipping.taxStates.includes(o.state) &&
          o.batch === "made-to-order"
        ) || o.tax > 0,
        "Verify and enter the Florida sales tax before approving.",
      );
      check(
        o.shipping > 0 ||
          (config.shipping.freeApproved && o.suggested === 0) ||
          !live,
        "Free shipping requires approval.",
      );
      o.quoteTerms = txt(f.reply, 1500);
      o.reply = "";
      o.quotedAt = Date.now();
      for (const l of o.lines)
        if (!byId[l.sku] || l.custom)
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
        o.status === "paid" &&
          (date() >= o.start || nyDate() >= o.start) &&
          nyDate() <= o.end,
        "Check paid status and dispatch dates.",
      );
      if (live) {
        check(
          !(await provider.refundedOrPending(o.intent)),
          "Check refund activity before dispatch.",
          409,
        );
      }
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
    o.paymentMode = c.mode;
    o.agreement = quoteSnapshot(o);
    const sessionEnd = Math.floor(o.accepted / 1000) + 3600;
    o.expires =
      o.batch === "made-to-order"
        ? sessionEnd
        : Math.min(sessionEnd, Date.parse(b.cutoff + "T00:00:00Z") / 1000);
    check(
      o.expires * 1000 - o.accepted >= 1860000,
      "Too close to the cutoff to start a secure checkout.",
      409,
    );
    const held = await save(o, "Preparing payment", c);
    return createSession(held);
  }
  async function createSession(o) {
    check(
      Date.now() - o.accepted < 23 * 3600000,
      "Reconcile the session in Stripe before continuing.",
    );
    const s = await provider.create(o);
    check(sessionMatches(o, s, live), "Check processor configuration.", 502);
    o.session = s.id;
    o.status = "pending";
    const pending = await save(o, "Checkout created");
    return resume(pending, s);
  }
  async function resume(o, s) {
    check(sessionMatches(o, s, live), "Session mismatch.", 409);
    if (s.status !== "open") {
      await settle(o, s);
      throw new Input("Payment status updated. Refresh this request.", 409);
    }
    const current = await get(o.id);
    check(
      current.version === o.version,
      "The order changed. Refresh to continue.",
      409,
    );
    if (!canContinue(current, await settings())) {
      await cancel(current);
      throw new Input("Checkout paused or quote changed.", 409);
    }
    const url = hostedUrl(s);
    check(url, "Payment link unavailable.", 502);
    return { url };
  }
  async function release(o, status, label, event) {
    const c = await settings(),
      b = c.batches[o.batch];
    for (const l of o.lines) b.used[l.sku] = integer(b.used[l.sku] - l.qty);
    o.status = status;
    return save(o, label, c, event);
  }
  async function settle(o, s, event, eventTime) {
    check(o.session && sessionMatches(o, s, live), "Session mismatch.", 409);
    if (o.status !== "pending") return;
    if (s.payment_status === "paid" && s.status === "complete") {
      check(/^pi_/.test(s.payment_intent));
      o.status = "paid";
      o.intent = s.payment_intent;
      if (o.batch === "made-to-order") {
        // Use the signed payment time. Reconciliation without an event uses
        // the earlier checkout date so delayed delivery cannot extend shipping.
        const stamp = eventTime * 1000;
        const base = new Date(
          Number.isSafeInteger(stamp) &&
            stamp >= o.accepted - 1000 &&
            stamp <= Date.now()
            ? stamp
            : o.accepted,
        );
        o.start = base.toISOString().slice(0, 10);
        o.originalEnd = o.end = preorderDeadline(base);
      }
      return save(o, "Payment received · Order confirmed", null, event);
    }
    if (s.status === "expired" && s.payment_status === "unpaid")
      return release(o, "expired", "Checkout expired", event);
  }
  async function finishRefund(o, r, event) {
    check(refundMatches(o, r, live), "Refund mismatch.", 409);
    if (
      o.status === "refund_review" &&
      o.refund === r.id &&
      r.status === "succeeded" &&
      !o.tracking
    )
      o.status = "refunding";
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
      o.refundRequested = Date.now();
      return sync(await save(o, "Cancelled · Refund requested"));
    }
    check(
      ["refunded", "cancelled", "expired", "refunding"].includes(o.status),
      "Contact support to review this order.",
    );
  }
  async function sync(o) {
    if (o.status === "creating") {
      // A timeout can leave a session created at Stripe but unlinked locally.
      // Never start a new session once its required lifetime can no longer be met.
      if (
        o.expires * 1000 - Date.now() < 1860000 ||
        !enabled(await settings())
      ) {
        const s = await provider.findSession(o);
        // A rejected sandbox create has no Session to expire. Only a complete
        // lookup after the expiry and clock margin can release the test hold.
        // Live orders still require manual reconciliation.
        if (
          !live &&
          o.paymentMode === "test" &&
          s === undefined &&
          Date.now() > (o.expires + 300) * 1000
        )
          return release(o, "expired", "No sandbox session after expiry");
        check(
          s && sessionMatches(o, s, live),
          "Review checkout in Stripe. Inventory remains on hold.",
          409,
        );
        o.session = s.id;
        o.status = "pending";
        const pending = await save(o, "Checkout created");
        if (s.status === "open")
          return canContinue(pending, await settings())
            ? undefined
            : cancel(pending);
        return settle(pending, s);
      }
      return createSession(o);
    }
    if (o.status === "pending") {
      const s = await provider.session(o.session);
      if (s.status === "open" && !canContinue(o, await settings()))
        return cancel(o);
      return settle(o, s);
    }
    if (
      o.status === "refunding" &&
      !o.refund &&
      (!o.refundRequested || Date.now() - o.refundRequested >= 23 * 3600000)
    ) {
      const found = await provider.findRefund(o);
      if (!found) {
        o.status = "refund_review";
        return save(o, "Refund requires review");
      }
      return finishRefund(o, found);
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
      (o.status === "paid" && nyDate() > o.end)
    )
      return cancel(o);
  }
  async function customer(f) {
    const o = await access(f.key);
    if (f.action === "address") {
      check(
        o.kind === "order" &&
          o.status === "received" &&
          !o.street &&
          f.version === o.version,
        "Refresh this request before adding delivery details.",
        409,
      );
      deliveryAddress(o, f);
      const rates = o.lines.map((l) =>
        lane({ ...o, slots: +l.sku }, config.shipping),
      );
      if (rates.every((n) => n !== null))
        o.suggested = rates.reduce((n, r, i) => n + r * o.lines[i].qty, 0);
      applyShipping(o);
      await save(o, "Delivery address received");
      return status(f.key);
    }
    if (f.action === "resume") {
      check(
        o.status === "pending" && f.version === o.version,
        "Refresh the order to continue.",
        409,
      );
      return resume(o, await provider.session(o.session));
    }
    if (f.action === "cancel") {
      if (f.version !== undefined)
        check(
          f.version === o.version,
          "Status changed. Review before cancelling.",
          409,
        );
      await cancel(o);
    } else if (f.action === "accept") {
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
        "charge.dispute.created",
        "charge.dispute.updated",
        "charge.dispute.closed",
        "payment_intent.payment_failed",
      ].includes(event.type)
    ) {
      const ref = event.type.startsWith("charge.")
        ? item.payment_intent
        : item.id;
      const byIntent =
        typeof ref === "string"
          ? await sql(
              "SELECT id,version,data FROM records WHERE json_extract(data,'$.intent')=?",
              ref,
            ).first()
          : null;
      const metaId = /^NR-[A-F0-9]{14}$/.test(item.metadata?.order)
        ? item.metadata.order
        : null;
      const match =
        byIntent ||
        (metaId
          ? await sql(
              "SELECT id,version,data FROM records WHERE id=?",
              metaId,
            ).first()
          : null);
      const parsed = match
        ? { ...JSON.parse(match.data), version: match.version }
        : null;
      // Freeze unshipped fulfillment when a chargeback/dispute opens.
      if (
        event.type === "charge.dispute.created" &&
        parsed &&
        ["paid", "delay", "refunding"].includes(parsed.status)
      ) {
        parsed.status = "disputed";
        parsed.dispute = item.id || true;
        return save(parsed, "Dispute opened · Hold fulfillment", null, event.id);
      }
      if (ownerMail)
        await commit([
          sql("INSERT INTO events VALUES(?,?)", event.id, Date.now()),
          alertOwner(event.type, parsed),
        ]);
      return;
    }
    if (
      [
        "checkout.session.completed",
        "checkout.session.expired",
        "checkout.session.async_payment_succeeded",
        "checkout.session.async_payment_failed",
      ].includes(event.type)
    ) {
      if (!/^NR-[A-F0-9]{14}$/.test(item.client_reference_id)) return;
      const o = await get(item.client_reference_id);
      if (o.status === "creating") {
        // The processor may finish before the first API response makes it back.
        check(
          sessionMatches(o, item, live) && item.metadata?.order === o.id,
          "Unlinked session.",
          409,
        );
        o.session = item.id;
        o.status = "pending";
      }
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
      await settle(o, item, event.id, event.created);
    } else if (
      ["refund.updated", "refund.created", "refund.failed"].includes(
        event.type,
      ) &&
      typeof item.payment_intent === "string"
    ) {
      const match = await sql(
        "SELECT id FROM records WHERE json_extract(data,'$.intent')=?",
        item.payment_intent,
      ).first();
      if (!match) {
        // Retry a refund that preceded the matching payment event.
        check(
          !/^NR-[A-F0-9]{14}$/.test(item.metadata?.order),
          "Payment not recorded yet.",
          409,
        );
        return;
      }
      const o = await get(match.id);
      if (o.status === "refunded") return;
      const r = await provider.refundState(item.id);
      check(
        r.id === item.id &&
          r.payment_intent === o.intent &&
          (r.livemode === undefined || r.livemode === live) &&
          r.currency === "usd",
        "Refund mismatch.",
        409,
      );
      // External partial refunds and post-shipment refunds require a human stock decision.
      if (o.status === "shipped" || !refundMatches(o, r, live)) {
        o.status = "refund_review";
        o.reviewRefund = r.id;
        return save(o, "Refund requires review", null, event.id);
      }
      if (["paid", "delay"].includes(o.status)) o.status = "refunding";
      await finishRefund(o, r, event.id);
    }
  }
  async function sweep(pausing = false) {
    const rows = (
      await sql(
        pausing
          ? "SELECT data,version FROM records WHERE json_extract(data,'$.status')='pending' ORDER BY coalesce(json_extract(data,'$.checked'),0),created LIMIT 2"
          : "SELECT data,version FROM records WHERE json_extract(data,'$.status') IN ('creating','pending','refunding','delay','paid') ORDER BY coalesce(json_extract(data,'$.checked'),0),created LIMIT 2",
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
    if (ownerMail && !pausing) {
      const due = (
        await sql(
          `SELECT id,json_extract(data,'$.end') AS end FROM records WHERE json_extract(data,'$.status') IN ('paid','delay') AND json_extract(data,'$.end')<=date('now','+7 days') AND NOT EXISTS(SELECT 1 FROM events WHERE events.id=?||records.id) ORDER BY end LIMIT 3`,
          "alert-" + date() + "-Shipping deadline-",
        ).all()
      ).results;
      for (const order of due) await dailyAlert("Shipping deadline", order);
      if (errors.length) await dailyAlert("Reconciliation errors");
      if (
        await sql(
          "SELECT 1 FROM outbox WHERE (tries>=8 OR (tries>=3 AND due<?)) AND subject NOT LIKE 'NevaRed owner%' LIMIT 1",
          Date.now(),
        ).first()
      )
        await dailyAlert("Delivery problems");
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
      deliveryIssues: await problems(),
      outbox: await sql(
        "SELECT count(*) AS waiting,sum(tries>=8) AS exhausted FROM outbox",
      ).first(),
      staging: !live,
    };
  }
  return {
    insights: insights(sql),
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
