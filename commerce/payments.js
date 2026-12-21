import { calculateTax } from "../store/tax.js";
import config from "./pricing.cjs";
import { matchesStripeKey } from "./providers.js";
import { policies, equipment, deliveryRoute } from "../store/catalog.js";
import { states, preorderDeadline } from "./shipping.js";
const stations = new Map(config.stations.map((s) => [String(s.slots), s]));
function matchesStation(line) {
  const station = stations.get(line.sku);
  if (!station || station.listed === false) return false;
  if (line.sku === "4") return station.preorder * 100 === line.price;
  if (line.sku !== "8" || !line.plan || line.custom) return false;
  const current = equipment(config, 8, line.qty, line.plan);
  return (
    current?.unit > 0 &&
    current.unit * 100 === line.price &&
    current.commission === line.commission
  );
}
const today = () => new Date().toISOString().slice(0, 10);

// A UI switch alone cannot enable the payment provider.
export function paymentPolicy(env, origin) {
  const live = env.STAGE === "production";
  const enabled = (c) => {
    if (!env.WEBHOOK_SECRET?.startsWith("whsec_")) return false;
    if (!live)
      return (
        c.mode === "test" &&
        (origin === "https://v3.nevared.pages.dev" ||
          /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) &&
        matchesStripeKey(env.STRIPE_KEY, false)
      );
    return Boolean(
      origin === "https://nevared.com" &&
      ["controlled", "open"].includes(c.mode) &&
      env.PAYMENTS_APPROVED === c.mode &&
      matchesStripeKey(env.STRIPE_KEY, true) &&
      env.MAIL_KEY &&
      env.MAIL_FROM &&
      env.AUTOMATION_READY === "yes" &&
      env.JOB_DIGEST &&
      env.ADMIN_DIGEST,
    );
  };
  const eligible = (o, c, reserved = false) => {
    const b = c.batches[o.batch];
    const rolling = o.batch === "made-to-order";
    return Boolean(
      enabled(c) &&
      o.terms === policies &&
      o.origin === origin &&
      b?.enabled &&
      (rolling ||
        (b.cutoff > today() &&
          (reserved ||
            Date.parse(b.cutoff + "T00:00:00Z") - Date.now() >= 1860000) &&
          b.start === o.start &&
          b.end === o.end &&
          b.end <= preorderDeadline(new Date()))) &&
      o.batchRevision === b.revision &&
      o.quoteTerms &&
      (!o.freeGround || (o.shipping === 0 && (!o.taxReview || o.tax > 0))) &&
      (!o.direct ||
        (o.freeGround &&
          rolling &&
          o.lines.length === 1 &&
          o.lines[0].sku === "8" &&
          calculateTax(
            o.state,
            o.zip,
            o.county,
            o.lines[0].price * o.lines[0].qty,
            o.lines[0].qty,
            reserved ? new Date(o.accepted) : new Date(),
          )?.tax === o.tax &&
          deliveryRoute(config, o) === "card")) &&
      o.country === "US" &&
      states.includes(o.state) &&
      o.total >= 50 &&
      o.total <= 99999999 &&
      o.total ===
        o.lines.reduce((n, l) => n + l.qty * l.price, o.shipping + o.tax) &&
      (c.mode !== "controlled" ||
        (env.CONTROLLED_ORDER === o.id && env.CONTROLLED_EMAIL === o.email)) &&
      o.lines.every(
        (l) =>
          l.price > 0 &&
          (stations.has(l.sku)
            ? matchesStation(l)
            : l.sku !== "custom" && c.accessories[l.sku] === l.price) &&
          (rolling
            ? l.sku === "8"
            : (b.capacity[l.sku] || 0) >=
              (b.used[l.sku] || 0) + (reserved ? 0 : l.qty)),
      ),
    );
  };
  return {
    enabled,
    canPay: (o, c) => o.status === "quoted" && eligible(o, c),
    canContinue: (o, c) =>
      o.status === "pending" &&
      eligible(o, c, true) &&
      o.expires * 1000 > Date.now(),
  };
}
export function sessionMatches(o, s, live) {
  return (
    s.livemode === live &&
    typeof s.id === "string" &&
    s.id.startsWith(live ? "cs_live_" : "cs_test_") &&
    (!o.session || o.session === s.id) &&
    s.client_reference_id === o.id &&
    (!s.metadata?.order || s.metadata.order === o.id) &&
    s.amount_total === o.total &&
    s.currency === "usd"
  );
}
export function hostedUrl(s) {
  try {
    const url = new URL(s.url);
    return url.origin === "https://checkout.stripe.com" &&
      !url.username &&
      !url.password &&
      s.status === "open" &&
      s.payment_status === "unpaid"
      ? url.href
      : null;
  } catch {
    return null;
  }
}
// Stripe's Refund object need not include livemode. The authenticated lookup
// uses an environment-specific key. The webhook envelope is checked separately.
export function refundMatches(o, r, live) {
  return (
    r.payment_intent === o.intent &&
    r.amount === o.total &&
    r.currency === "usd" &&
    (r.livemode === undefined || r.livemode === live) &&
    r.id?.startsWith("re_") &&
    (!r.metadata?.order || r.metadata.order === o.id) &&
    (!o.refund || o.refund === r.id)
  );
}
export const quoteSnapshot = (o) => ({
  version: o.version,
  terms: o.terms,
  description: o.quoteTerms,
  lines: o.lines.map((l) => ({ ...l })),
  shipping: o.shipping,
  tax: o.tax,
  ...(o.taxDetail ? { taxDetail: o.taxDetail } : {}),
  total: o.total,
  batch: o.batch,
  ...(o.batch === "made-to-order" ? { dispatchMonthsFromPayment: 2 } : {}),
  revision: o.batchRevision,
  start: o.start,
  end: o.end,
  accepted: o.accepted,
  mode: o.paymentMode,
});
