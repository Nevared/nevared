import { renderMail } from "./email.js";
const encoder = new TextEncoder();
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
export const hash = async (value) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
export const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export async function verify(raw, signature, secret) {
  if (!secret?.startsWith("whsec_")) return false;
  const parts = signature.split(","),
    stamp = parts.find((p) => p.startsWith("t="))?.slice(2);
  if (!/^\d+$/.test(stamp) || Math.abs(Date.now() / 1000 - Number(stamp)) > 300)
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  for (const part of parts)
    if (
      /^v1=[0-9a-f]{64}$/.test(part) &&
      (await crypto.subtle.verify(
        "HMAC",
        key,
        Uint8Array.from(part.slice(3).match(/../g), (x) => parseInt(x, 16)),
        encoder.encode(stamp + "." + raw),
      ))
    )
      return true;
  return false;
}
// Only allow fixed diagnostics through the protected preview manager. Never
// return Stripe response bodies, request headers or customer details.
export class ProcessorError extends Error {
  constructor(status, category) {
    super("Payment service unavailable");
    this.diagnostic = "Stripe " + status + " · " + category;
  }
}
// Stripe authorizes each operation. Check environment and server key type here.
export function matchesStripeKey(key, live) {
  if (typeof key !== "string") return false;
  return live
    ? /^(?:rk|sk)_live_[a-zA-Z0-9_]+$/.test(key)
    : /^(?:rk|sk)_test_[a-zA-Z0-9_]+$/.test(key);
}
export function gateway(env, send = fetch) {
  const live = env.STAGE === "production";
  async function request(path, fields, key) {
    if (!matchesStripeKey(env.STRIPE_KEY, live))
      throw Error("Wrong processor environment");
    let r;
    try {
      r = await send("https://api.stripe.com/v1/" + path, {
        // Older Pages runtimes reject redirect: "error" before making a request.
        // Never follow a redirect with credentials. The !ok guard rejects 3xx.
        redirect: "manual",
        method: fields ? "POST" : "GET",
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: "Bearer " + env.STRIPE_KEY,
          "Stripe-Version": "2026-11-18.endive",
          ...(fields
            ? { "Content-Type": "application/x-www-form-urlencoded" }
            : {}),
          ...(key ? { "Idempotency-Key": key } : {}),
        },
        body: fields ? new URLSearchParams(fields) : undefined,
      });
    } catch (e) {
      throw new ProcessorError(
        "network",
        e.name === "TimeoutError" ? "timeout" : "request failed",
      );
    }
    if (!r.ok) {
      const { error } = (await r.json().catch(() => ({}))) || {};
      const categories = [
        "api_key_expired",
        "account_invalid",
        "parameter_missing",
        "parameter_unknown",
        "email_invalid",
        "resource_missing",
        "invalid_request_error",
        "authentication_error",
        "idempotency_error",
        "api_error",
        "permission_error",
        "rate_limit_error",
      ];
      const category =
        [error?.code, error?.type].find((v) => categories.includes(v)) ||
        "rejected";
      const param = [
        "customer_email",
        "expires_at",
        "success_url",
        "cancel_url",
        "mode",
        "allowed_payment_method_types",
        "line_items",
        "currency",
      ].find((v) => v === error?.param);
      throw new ProcessorError(
        r.status,
        category + (param ? " · " + param : ""),
      );
    }
    return r.json();
  }
  return {
    create(o) {
      const redirect = o.origin + "/tracking/";
      const f = {
        mode: "payment",
        "allowed_payment_method_types[0]": "card",
        client_reference_id: o.id,
        "metadata[order]": o.id,
        "payment_intent_data[metadata][order]": o.id,
        "payment_intent_data[description]": "NevaRed " + o.id + " · " + o.batch,
        customer_email: o.email,
        success_url: redirect + "?result=return",
        cancel_url: redirect,
        expires_at: o.expires,
      };
      if (o.freeGround) {
        f["payment_intent_data[shipping][name]"] = o.name;
        for (const [field, value] of Object.entries({
          line1: o.street,
          city: o.city,
          state: o.state,
          country: o.country,
          postal_code: o.zip,
        }))
          f["payment_intent_data[shipping][address][" + field + "]"] = value;
        f["custom_text[submit][message]"] =
          "Free standard shipping. Your order ships within two months of payment, plus carrier transit time.";
      }
      const lines = o.lines.map((l) => [l.name, l.price, l.qty]);
      if (o.shipping) lines.push(["Approved shipping", o.shipping, 1]);
      if (o.tax) lines.push(["Applicable sales tax", o.tax, 1]);
      lines.forEach(([name, cents, qty], i) => {
        const s = "line_items[" + i + "]";
        f[s + "[quantity]"] = qty;
        f[s + "[price_data][currency]"] = "usd";
        f[s + "[price_data][product_data][name]"] = name;
        f[s + "[price_data][unit_amount]"] = cents;
      });
      return request("checkout/sessions", f, "checkout-" + o.id);
    },
    async findSession(o) {
      const matches = [];
      let after;
      let complete = false;
      for (let page = 0; page < 5; page++) {
        const params = new URLSearchParams({
          "created[gte]": Math.floor(o.accepted / 1000) - 300,
          "created[lte]": o.expires + 300,
          limit: 100,
          ...(after ? { starting_after: after } : {}),
        });
        const res = await request("checkout/sessions?" + params);
        for (const s of res.data) {
          if (s.client_reference_id === o.id || s.metadata?.order === o.id)
            matches.push(s);
        }
        if (res.has_more === false) {
          complete = true;
          break;
        }
        after = res.data.at(-1)?.id;
        if (!after) break;
      }
      if (
        !complete ||
        matches.length > 1 ||
        matches.some(
          (s) => s.client_reference_id !== o.id || s.metadata?.order !== o.id,
        )
      )
        throw Error("Review sessions manually");
      return matches[0];
    },
    async refundedOrPending(intent) {
      const res = await request(
        "refunds?payment_intent=" + encodeURIComponent(intent) + "&limit=100",
      );
      return (
        res.has_more ||
        res.data.some((r) => !["failed", "canceled"].includes(r.status))
      );
    },
    session: (id) => request("checkout/sessions/" + encodeURIComponent(id)),
    expire: (id) =>
      request(
        "checkout/sessions/" + encodeURIComponent(id) + "/expire",
        {},
        "expire-" + id,
      ),
    refund: (o) =>
      request(
        "refunds",
        { payment_intent: o.intent, amount: o.total, "metadata[order]": o.id },
        "refund-" + o.id,
      ),
    async findRefund(o) {
      const res = await request(
        "refunds?payment_intent=" + encodeURIComponent(o.intent) + "&limit=100",
      );
      const matches = res.data.filter(
        (r) => r.metadata?.order === o.id && r.amount === o.total,
      );
      return !res.has_more && matches.length === 1 ? matches[0] : null;
    },
    refundState: (id) => request("refunds/" + encodeURIComponent(id)),
    async mail(message) {
      const { id, recipient } = message;
      if (
        !env.MAIL_KEY?.startsWith("re_") ||
        env.MAIL_FROM !== "orders@notify.nevared.com" ||
        !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(recipient) ||
        !(live
          ? env.MAIL_MODE === "production" && !env.TEST_INBOX
          : env.MAIL_MODE === "test" && recipient === env.TEST_INBOX) ||
        !validMailId(id, live)
      )
        throw Error("Mail disabled");
      const response = await send("https://api.resend.com/emails", {
        redirect: "manual",
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: "Bearer " + env.MAIL_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": "nevared/" + id,
        },
        body: JSON.stringify({
          from: "NevaRed <" + env.MAIL_FROM + ">",
          to: [recipient],
          ...renderMail(message, live),
        }),
      });
      if (!response.ok)
        throw Object.assign(Error("Mail rejected"), {
          mailStatus: response.status,
        });
      const result = await response.json();
      if (!result?.id) throw Error("Unconfirmed response");
      return result.id;
    },
  };
}
// The send window ends before Resend's 24-hour idempotency expiry.
// Unversioned practice rows and messages from a different stage never qualify.
export function validMailId(id, live) {
  if (!/^m[pt][a-f0-9]{46}$/.test(id) || id[1] !== (live ? "p" : "t"))
    return false;
  const age = Date.now() - parseInt(id.slice(2, 14), 16);
  // Allow minor isolate clock skew (up to 60s) inside the 23h idempotency window.
  return age >= -60000 && age < 23 * 3600000;
}
