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
export function gateway(env) {
  const live = env.STAGE === "production";
  async function request(path, fields, key) {
    if (!(env.STRIPE_KEY || "").startsWith(live ? "sk_live_" : "sk_test_"))
      throw Error("Wrong processor environment");
    const r = await fetch("https://api.stripe.com/v1/" + path, {
      method: fields ? "POST" : "GET",
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: "Bearer " + env.STRIPE_KEY,
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: fields ? new URLSearchParams(fields) : undefined,
    });
    if (!r.ok) throw Error("Payment service unavailable");
    return r.json();
  }
  return {
    create(o) {
      const redirect = o.origin + "/tracking/";
      const f = {
        mode: "payment",
        "payment_method_types[0]": "card",
        client_reference_id: o.id,
        "metadata[order]": o.id,
        customer_email: o.email,
        success_url: redirect + "?result=return",
        cancel_url: redirect,
        expires_at: o.expires,
      };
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
    refundState: (id) => request("refunds/" + encodeURIComponent(id)),
    async mail({ recipient, subject, body }) {
      if (
        !env.MAIL_KEY ||
        !env.MAIL_FROM ||
        (!live && recipient !== env.TEST_INBOX)
      )
        throw Error("Mail disabled");
      const r = await fetch("https://cpaas.zoho.com/v1.1/email", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: "Zoho-enczapikey " + env.MAIL_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          from: { address: env.MAIL_FROM, name: "NevaRed" },
          to: [{ email_address: { address: recipient } }],
          subject,
          textbody: body,
          track_clicks: false,
          track_opens: false,
        }),
      });
      if (!r.ok) throw Error("Mail rejected");
      return true;
    },
  };
}
