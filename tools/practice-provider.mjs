// Test transport for the production gateway. No network calls or card fields.
import { createHmac } from "node:crypto";
import { random, gateway } from "../commerce/providers.js";
import { handle } from "../commerce/http.js";

export function practiceProvider(env) {
  const sessions = new Map(),
    responses = new Map(),
    refunds = new Map(),
    messages = [];
  const send = async (href, { body, headers, method }) => {
    const url = new URL(href),
      path = url.pathname;
    if (url.hostname === "cpaas.zoho.com" && path === "/v1.1/email") {
      const message = JSON.parse(body);
      messages.unshift({
        to: message.to[0].email_address.address,
        body: message.textbody,
        subject: message.subject,
      });
      return Response.json({ accepted: true });
    }
    if (
      url.hostname !== "api.stripe.com" ||
      !headers.Authorization.startsWith("Bearer sk_test_")
    )
      throw Error("External transport forbidden");
    const key = headers["Idempotency-Key"];
    if (key && responses.has(key)) return Response.json(responses.get(key));
    let data;
    if (path === "/v1/checkout/sessions" && method === "GET")
      data = { data: [...sessions.values()], has_more: false };
    else if (path === "/v1/checkout/sessions" && method === "POST") {
      let amount_total = 0;
      for (let i = 0; body.has("line_items[" + i + "][quantity]"); i++) {
        const prefix = "line_items[" + i + "]";
        amount_total +=
          Number(body.get(prefix + "[quantity]")) *
          Number(body.get(prefix + "[price_data][unit_amount]"));
      }
      const id = "cs_test_" + random();
      data = {
        id,
        client_reference_id: body.get("client_reference_id"),
        currency: "usd",
        amount_total,
        metadata: { order: body.get("metadata[order]") },
        livemode: false,
        status: "open",
        payment_status: "unpaid",
        expires_at: +body.get("expires_at"),
        url: "https://checkout.stripe.com/" + id,
      };
      sessions.set(id, data);
    } else if (path.startsWith("/v1/checkout/sessions/")) {
      data = sessions.get(path.split("/")[4]);
      if (!data) return new Response(null, { status: 404 });
      if (
        data.status === "open" &&
        (Date.now() >= data.expires_at * 1000 || path.endsWith("/expire"))
      )
        data.status = "expired";
    } else if (path === "/v1/refunds" && method === "POST") {
      const id = "re_" + random();
      data = {
        id,
        status: "succeeded",
        payment_intent: body.get("payment_intent"),
        currency: "usd",
        amount: +body.get("amount"),
        metadata: { order: body.get("metadata[order]") },
      };
      refunds.set(id, data);
    } else if (path === "/v1/refunds")
      data = {
        data: [...refunds.values()].filter(
          (r) => r.payment_intent === url.searchParams.get("payment_intent"),
        ),
        has_more: false,
      };
    else if (path.startsWith("/v1/refunds/"))
      data = refunds.get(path.split("/").pop());
    if (!data) throw Error("Unhandled practice route");
    if (key) responses.set(key, structuredClone(data));
    return Response.json(data);
  };
  const provider = gateway(env, send);
  async function complete(origin, id, action) {
    const s = sessions.get(id);
    if (!s || s.status !== "open") return false;
    let type = "checkout.session.completed";
    if (action === "expire" || Date.now() >= s.expires_at * 1000) {
      s.status = "expired";
      type = "checkout.session.expired";
    } else if (action === "success") {
      Object.assign(s, {
        payment_intent: "pi_" + random(),
        payment_status: "paid",
        status: "complete",
      });
    } else if (action === "fail") {
      type = "checkout.session.async_payment_failed";
      s.status = "complete";
    } else return false;
    const raw = JSON.stringify({
      id: "evt_" + random(),
      livemode: false,
      type,
      data: { object: s },
    });
    const t = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", env.WEBHOOK_SECRET)
      .update(t + "." + raw)
      .digest("hex");
    const request = new Request(origin + "/api/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=" + t + ",v1=" + signature },
      body: raw,
    });
    const pending = [];
    const r = await handle(
      request,
      env,
      null,
      (p) => pending.push(p),
      true,
      provider,
    );
    await Promise.all(pending);
    return r.ok;
  }
  return { provider, sessions, messages, complete };
}
