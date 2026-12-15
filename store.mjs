import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import config from "./pricing.json" with { type: "json" };
export { config };
export const token = () => randomBytes(24).toString("hex");
export const money = (cents) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
export const month = (m) =>
  new Date(m + "-01T12:00Z").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
export const today = () => new Date().toISOString().slice(0, 10);
export const validDate = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  !isNaN(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
export const states =
  "AL AR AZ CA CO CT DC DE FL GA IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(
    " ",
  );
export const compact = (n) => [4, 8].includes(n);
export const modes = ["One location", "Multiple locations"];
export const terms = "2026-12-15-preview-1";
export class Invalid extends Error {}
export function check(ok, msg = "Please check the details and try again.") {
  if (!ok) throw new Invalid(msg);
}
function field(v, max = 120) {
  check(
    typeof v === "string" &&
      v.trim() &&
      v.length <= max &&
      !/[\x00-\x1f]/.test(v),
  );
  return v.trim();
}
export function lane(o, policy = config.shipping) {
  const { country, state, zip, slots } = o;
  if (
    /\b(?:p\.?\s*o\.?\s*box|post office box|apo|fpo|dpo)\b/i.test(
      o.street + " " + o.city,
    )
  )
    return null;
  if (
    !compact(slots) ||
    country !== "US" ||
    !states.includes(state) ||
    !/^\d{5}$/.test(zip)
  )
    return null;
  const rule = policy.lanes.find(
    (l) =>
      l.slots === slots &&
      l.state === state &&
      l.zip === zip &&
      l.approved === true,
  );
  if (
    !rule ||
    !Number.isSafeInteger(rule.cents) ||
    rule.cents < 0 ||
    (!rule.cents && !policy.freeApproved)
  )
    return null;
  return rule.cents;
}
export function store(file, origin, provider) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS mail(id INTEGER PRIMARY KEY,recipient TEXT,subject TEXT,body TEXT,sent INTEGER DEFAULT 0);`);
  const list = (t) =>
    db
      .prepare("SELECT data FROM " + t + " ORDER BY rowid DESC")
      .all()
      .map((r) => JSON.parse(r.data));
  function get(t, id) {
    const row = db
      .prepare("SELECT data FROM " + t + " WHERE id=?")
      .get(id || "");
    check(row, "Record unavailable.");
    return JSON.parse(row.data);
  }
  function save(t, o) {
    db.prepare("INSERT OR REPLACE INTO " + t + " VALUES(?,?)").run(
      o.id,
      JSON.stringify(o),
    );
    return o;
  }
  const orders = () => list("orders"),
    order = (id) => get("orders", id),
    batches = () =>
      list("batches").sort((a, b) => a.month.localeCompare(b.month));
  if (!batches().length)
    save("batches", { ...config.initialBatch, id: token(), revision: 1 });
  function tx(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function held(id, n) {
    return orders()
      .filter(
        (o) =>
          o.batch?.id === id &&
          o.slots === n &&
          [
            "opening",
            "pending",
            "paid",
            "delay",
            "refunding",
            "refund pending",
            "dispatched",
          ].includes(o.status),
      )
      .reduce((v, o) => v + o.qty, 0);
  }
  function batch(f) {
    const prior = f.id ? get("batches", f.id) : null;
    check(
      !prior || +f.revision === prior.revision,
      "Batch changed. Reload before saving.",
    );
    const b = {
      id: prior?.id || token(),
      revision: (prior?.revision || 0) + 1,
      month: f.month,
      cutoff: f.cutoff,
      start: f.start,
      end: f.end,
      enabled: f.enabled === "on",
      products: {},
    };
    check(validDate(b.month + "-01"), "Choose a batch month.");
    for (const { slots: n } of config.stations) {
      const qty = f["qty" + n],
        used = held(b.id, n);
      if (f["p" + n] !== "on") {
        check(!used, "This model has active orders.");
        continue;
      }
      check(
        (!b.enabled && !qty) ||
          (/^\d+$/.test(qty) && +qty >= Math.max(1, used) && +qty <= 100000),
        "Set a valid capacity covering existing orders for each enabled product.",
      );
      b.products[n] = qty ? +qty : null;
    }
    check(Object.keys(b.products).length, "Choose at least one station.");
    for (const d of [b.cutoff, b.start, b.end])
      check(
        (!b.enabled && !d) || validDate(d),
        "Set the cutoff and both dispatch dates.",
      );
    check(
      (!b.enabled || b.cutoff >= today()) &&
        (!b.start || !b.end || b.start <= b.end) &&
        (!b.cutoff || !b.start || b.cutoff <= b.start),
      "Check cutoff and dispatch date order. Dates use UTC.",
    );
    return save("batches", b);
  }
  function request(f) {
    const slots = +f.slots,
      qty = +f.qty,
      p = config.stations.find((x) => x.slots === slots);
    check(
      (p || f.slots === "custom") &&
        Number.isInteger(qty) &&
        qty >= 1 &&
        qty <= 999 &&
        modes.includes(f.setup),
    );
    const b = f.batch ? get("batches", f.batch) : null;
    check(!b || Object.hasOwn(b.products, slots), "Choose a matching batch.");
    const o = {
      id: token(),
      number: "NR-" + token().slice(0, 12).toUpperCase(),
      created: new Date().toISOString(),
      slots: slots || 0,
      qty,
      setup: f.setup,
      batch: b,
      unit: p ? p.preorder * 100 : null,
      status: "quote",
      provider,
      history: [],
    };
    for (const k of [
      "name",
      "email",
      "country",
      "state",
      "zip",
      "city",
      "street",
    ])
      o[k] = field(f[k]);
    check(
      /^[^\s@<> ,;]+@[^\s@<> ,;]+\.[^\s@<> ,;]+$/.test(o.email),
      "Enter a valid email address.",
    );
    o.notes = f.notes ? field(f.notes, 300) : "";
    o.state = o.state.toUpperCase();
    o.country = o.country.toUpperCase();
    if (o.country === "US")
      check(
        /^[A-Z]{2}$/.test(o.state) && /^\d{5}$/.test(o.zip),
        "Use the two-letter state code and five-digit ZIP.",
      );
    const cents = o.notes ? null : lane(o);
    if (cents !== null && b?.enabled && b.cutoff >= today()) offer(o, cents);
    return save("orders", o);
  }
  function available(o) {
    check(
      compact(o.slots) && o.batch,
      "This configuration requires a separate quote.",
    );
    const b = get("batches", o.batch.id);
    check(
      b.enabled &&
        b.revision === o.batch.revision &&
        b.cutoff >= today() &&
        held(b.id, o.slots) + o.qty <= b.products[o.slots],
      "This batch changed, closed or cannot accommodate that quantity. Start a new request.",
    );
    check(
      o.provider === provider,
      "Payment environment changed. Start a new request.",
    );
    check(
      config.stations.find((p) => p.slots === o.slots)?.preorder * 100 ===
        o.unit,
      "Price changed. Please start a new request.",
    );
    if (o.shipping === 0)
      check(
        lane(o) === 0,
        "Shipping rules changed. Please request another quote.",
      );
  }
  function offer(o, cents) {
    available(o);
    check(
      Number.isSafeInteger(cents) &&
        cents >= 0 &&
        cents < 1000000 &&
        (cents > 0 || lane(o) === 0),
      "Enter an approved positive rate. Zero requires a matching approved shipping rule.",
    );
    o.shipping = cents * o.qty;
    o.total = o.qty * o.unit + o.shipping;
    check(
      o.total < 100000000,
      "Request a separate commercial quote for this total.",
    );
    o.commitment = {
      start: o.batch.start,
      end: o.batch.end,
      service: "Standard ground",
      approved: new Date().toISOString(),
    };
    o.status = "review";
  }
  function notify(o, subject, message) {
    const body = `Hello ${o.name},\n\n${message}\n\nOrder ${o.number}\n${o.qty} × NevaRed ${o.slots}-slot station · ${o.setup}\n${month(o.batch.month)} preorder batch\n${o.commitment.service} · ${money(o.shipping)}\n${o.paidAt ? "Original payment" : "Total due"} · ${money(o.total)} USD\nExpected dispatch · ${o.commitment.start} to ${o.commitment.end} (UTC)\n\nReview your order or cancellation options\n${origin}/order/${o.id}\n\nNevaRed\nPrivate test only. No real payment or shipment.`;
    db.prepare("INSERT INTO mail(recipient,subject,body) VALUES(?,?,?)").run(
      o.email,
      "[TEST] NevaRed | " + subject + " | " + o.number,
      body,
    );
  }
  function change(id, action, f = {}) {
    return tx(() => {
      const o = order(id),
        is = (...states) =>
          check(
            states.includes(o.status),
            "This order has already changed. Refresh its status.",
          );
      const now = new Date().toISOString();
      switch (action) {
        case "approve":
          is("quote");
          check(o.batch);
          o.requestedBatch = o.batch;
          o.batch = get("batches", o.batch.id);
          check(
            f.confirm === "on" &&
              o.country === "US" &&
              states.includes(o.state) &&
              /^\d+(\.\d{1,2})?$/.test(f.rate),
            "Confirm the exact contiguous US destination, service and rate.",
          );
          offer(o, Math.round(+f.rate * 100));
          notify(
            o,
            "Shipping review",
            "Review the dispatch window, shipping charge and full preorder price before you pay.",
          );
          break;
        case "checkout":
          is("review");
          available(o);
          check(f.terms === terms, "Accept the current preorder terms.");
          o.status = "opening";
          o.accepted = { terms, at: now, commitment: o.commitment };
          break;
        case "session":
          is("opening");
          o.session = f.id;
          o.status = "pending";
          break;
        case "failed":
          is("opening");
          o.status = "review";
          break;
        case "expired":
          is("pending");
          o.status = "expired";
          break;
        case "paid":
          is("pending");
          check(
            f.id === o.session &&
              f.amount_total === o.total &&
              f.currency === "usd" &&
              f.payment_status === "paid" &&
              f.livemode === false &&
              f.payment_intent,
          );
          o.intent = f.payment_intent;
          o.status = "paid";
          o.paidAt = now;
          notify(
            o,
            "Preorder confirmed",
            "Thank you for your preorder. We will inspect and configure your station order before dispatch. We will contact you if the schedule changes.",
          );
          break;
        case "cancel":
          is("quote", "review");
          o.status = "cancelled";
          break;
        case "refund":
          is("paid", "delay", "refunding");
          o.status = "refunding";
          break;
        case "refundResult":
          is("refunding", "refund pending");
          check(
            f.amount === o.total &&
              f.payment_intent === o.intent &&
              f.livemode !== true &&
              f.id,
          );
          o.refund = f.id;
          if (f.status === "succeeded") {
            o.status = "refunded";
            notify(
              o,
              "Refund confirmed",
              `Your preorder is cancelled. We refunded ${money(o.total)} to the original payment method.`,
            );
          } else if (["failed", "canceled"].includes(f.status)) {
            o.status = "refund failed";
          } else o.status = "refund pending";
          break;
        case "delay":
          is("paid");
          check(
            validDate(f.start) &&
              validDate(f.end) &&
              f.start >= today() &&
              f.start <= f.end &&
              f.end > o.commitment.end &&
              validDate(f.reply) &&
              f.reply >= today() &&
              f.reply <= o.commitment.end &&
              f.reply <= f.start,
            "Choose a later window and a reply deadline by the current dispatch deadline.",
          );
          o.proposal = {
            start: f.start,
            end: f.end,
            reply: f.reply,
            reason: field(f.reason, 350),
          };
          o.status = "delay";
          notify(
            o,
            "Dispatch change requested",
            `We are sorry for the delay. ${o.proposal.reason}\nProposed dispatch is ${f.start} to ${f.end}. Accept online by ${f.reply} UTC or cancel for a full refund. Without consent we will cancel and refund your order.`,
          );
          break;
        case "accept":
          is("delay");
          check(today() <= o.proposal.reply && f.end === o.proposal.end);
          o.commitment = {
            ...o.commitment,
            start: o.proposal.start,
            end: o.proposal.end,
            approved: now,
          };
          o.status = "paid";
          notify(
            o,
            "New dispatch confirmed",
            "Thank you for accepting your revised window.",
          );
          break;
        case "dispatch":
          is("paid");
          check(
            today() >= o.commitment.start && today() <= o.commitment.end,
            "Outside the approved dispatch window.",
          );
          o.tracking = field(f.tracking);
          o.status = "dispatched";
          notify(
            o,
            "Order dispatched",
            "Your tracking reference is " + o.tracking,
          );
          break;
        default:
          check(false);
      }
      o.history.push({ action, at: now, proposal: o.proposal });
      return save("orders", o);
    });
  }
  return {
    db,
    orders,
    order,
    batches,
    batch: (f) => tx(() => batch(f)),
    request: (f) => tx(() => request(f)),
    change,
  };
}
