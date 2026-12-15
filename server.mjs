import http from "node:http";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { timingSafeEqual } from "node:crypto";
import Stripe from "stripe";
import nodemailer from "nodemailer";
import {
  store,
  token,
  config,
  Invalid,
  check,
  today,
  month,
} from "./store.mjs";
import {
  home,
  product,
  preorder,
  orderView,
  admin,
  page,
  box,
  policy,
  esc,
  field,
} from "./views.mjs";
const dir = fileURLToPath(new URL("./", import.meta.url));
const types = {
  "/app.js": "text/javascript",
  "/style.css": "text/css",
  "/brand.png": "image/png",
  "/eight.webp": "image/webp",
  "/four.webp": "image/webp",
  "/detail.webp": "image/webp",
};
export function create({
  port = 4173,
  file = ":memory:",
  key = token(),
  secret = "",
  webhook = "",
  client,
  smtp = 0,
} = {}) {
  const origin = "http://127.0.0.1:" + port;
  if (
    (secret || webhook) &&
    (!/^sk_test_\w+$/.test(secret) || !webhook.startsWith("whsec_"))
  )
    throw Error(
      "Provide a Stripe test secret and test webhook secret together. Live mode is disabled.",
    );
  const stripe =
    client ||
    (secret
      ? new Stripe(secret, { timeout: 12000, maxNetworkRetries: 1 })
      : null);
  const provider = stripe ? "stripe" : "simulator";
  const data = store(file, origin, provider);
  const { db, batches, order, orders, change } = data;
  const sessions = new Map();
  const transporter = smtp
    ? nodemailer.createTransport({
        host: "127.0.0.1",
        port: smtp,
        ignoreTLS: true,
      })
    : null;
  const orderUrl = (o) => "/order/" + o.id;
  function complete(o, s) {
    if (o.status !== "pending") return;
    check(
      s.id === o.session &&
        s.client_reference_id === o.id &&
        s.livemode === false,
    );
    if (s.status === "expired") change(o.id, "expired");
    else if (s.payment_status === "paid") change(o.id, "paid", s);
  }
  async function open(id, f) {
    const o = change(id, "checkout", f);
    if (!stripe) {
      const session = "sim_" + token();
      change(id, "session", { id: session });
      change(id, "paid", {
        id: session,
        amount_total: o.total,
        currency: "usd",
        payment_status: "paid",
        livemode: false,
        payment_intent: "sim_" + id,
      });
      return orderUrl(o);
    }
    const item = (name, unit_amount) => ({
      price_data: { currency: "usd", unit_amount, product_data: { name } },
      quantity: o.qty,
    });
    const line_items = [
      item(
        "NevaRed " +
          o.slots +
          "-slot station / " +
          month(o.batch.month) +
          " preorder",
        o.unit,
      ),
    ];
    if (o.shipping)
      line_items.push(item("Standard ground", o.shipping / o.qty));
    const url = origin + orderUrl(o);
    let s;
    try {
      s = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          payment_method_types: ["card"],
          line_items,
          customer_email: o.email,
          client_reference_id: id,
          metadata: { order: o.number, batch: o.batch.id },
          success_url: url,
          cancel_url: url,
          expires_at: Math.floor(Date.now() / 1000) + 1860,
        },
        { idempotencyKey: "checkout-" + id },
      );
    } catch (e) {
      change(id, "failed");
      throw e;
    }
    check(
      s.livemode === false &&
        s.id.startsWith("cs_test_") &&
        new URL(s.url).origin === "https://checkout.stripe.com",
      "Unexpected checkout environment.",
    );
    change(id, "session", s);
    return s.url;
  }
  async function refund(id) {
    const before = order(id);
    check(before.provider === provider);
    const o = change(id, "refund");
    const result = stripe
      ? await stripe.refunds.create(
          { payment_intent: o.intent, amount: o.total },
          { idempotencyKey: "refund-" + id },
        )
      : {
          payment_intent: o.intent,
          amount: o.total,
          id: "sim_" + id,
          status: "succeeded",
          livemode: false,
        };
    if (order(id).status === "refunding") change(id, "refundResult", result);
  }
  async function sweep() {
    for (const o of orders()) {
      if (o.provider !== provider) continue;
      try {
        if (o.status === "pending" && stripe) {
          const session = await stripe.checkout.sessions.retrieve(o.session);
          const current = order(o.id);
          if (
            current.status === "pending" &&
            session.status === "open" &&
            !data
              .batches()
              .some(
                (b) =>
                  b.id === current.batch.id &&
                  b.revision === current.batch.revision &&
                  b.enabled &&
                  b.cutoff >= today(),
              )
          ) {
            const expired = await stripe.checkout.sessions.expire(o.session);
            complete(order(o.id), expired);
          } else complete(current, session);
        }
        if (
          (o.status === "delay" && o.proposal.reply < today()) ||
          (o.status === "paid" && o.commitment.end < today()) ||
          o.status === "refunding"
        )
          await refund(o.id);
        if (o.status === "refund pending" && stripe)
          change(o.id, "refundResult", await stripe.refunds.retrieve(o.refund));
      } catch {
        console.warn("Check test order", o.number);
      }
    }
    if (transporter)
      for (const m of db.prepare("SELECT * FROM mail WHERE sent=0").all()) {
        await transporter.sendMail({
          from: "NevaRed Preview <orders@nevared.invalid>",
          to: m.recipient,
          subject: m.subject,
          text: m.body,
        });
        db.prepare("UPDATE mail SET sent=1 WHERE id=?").run(m.id);
      }
  }
  async function route(req, res) {
    const { method, headers: h } = req;
    const send = (body, status = 200, type = "text/html") => {
      res.writeHead(status, {
        "Content-Type":
          type + (type.startsWith("text/") ? "; charset=utf-8" : ""),
      });
      res.end(body);
    };
    const redirect = (url) => {
      res.writeHead(303, { Location: url });
      res.end();
    };
    const url = new URL(req.url, origin),
      path = url.pathname;
    check(h.host === new URL(origin).host && url.origin === origin);
    const session = h.cookie?.match(/(?:^|; )nr=([a-f0-9]{48})(?:;|$)/)?.[1];
    const allowed = sessions.get(session) > Date.now();
    const match = path.match(/^\/order\/([a-f0-9]{48})(?:\/([a-z]+))?$/);
    if (method === "GET") {
      if (Object.hasOwn(types, path))
        return send(fs.readFileSync(dir + "public" + path), 200, types[path]);
      if (path === "/robots.txt")
        return send("User-agent: *\nDisallow: /", 200, "text/plain");
      if (path === "/favicon.ico") return send("", 204);
      if (path === "/") return send(home(batches()));
      if (path === "/admin")
        return send(
          allowed
            ? admin(data, provider)
            : page(
                "Admin",
                box(
                  "Admin sign in",
                  `<form method="post" action="/login">${field("key", "Local access key", "password")}<button>Sign in</button></form>`,
                ),
              ),
        );
      if (path === "/terms")
        return send(page("Preorder terms", box("Terms & privacy", policy)));
      if (path === "/marketplace")
        return send(
          page(
            "Marketplace",
            box(
              "Marketplace",
              `<h3>Coming later</h3><p>We plan to let operators buy and sell existing power bank rental networks and review verified business performance statistics. Listings and transactions are unavailable during preview.</p><a class="btn" href="/#stations">Explore stations →</a>`,
            ),
            batches(),
          ),
        );
      const p = config.stations.find(
        (p) => p.photo && path === "/stations/" + p.slots,
      );
      if (p) return send(product(p, batches()));
      if (["/preorder", "/quote"].includes(path))
        return send(
          preorder(
            batches(),
            Number(url.searchParams.get("slots")) ||
              (path === "/preorder" ? 8 : 0),
            path === "/quote",
          ),
        );
      if (match && !match[2]) return send(orderView(order(match[1])));
      return send(
        page(
          "Not found",
          box("Page unavailable", '<a href="/">Return home</a>'),
        ),
        404,
      );
    }
    check(method === "POST");
    const hook = path === "/stripe/webhook";
    if (!hook)
      check(
        h.origin === origin &&
          h["content-type"]?.startsWith("application/x-www-form-urlencoded"),
        "Submit through the local preview.",
      );
    let raw = Buffer.alloc(0);
    for await (const chunk of req) {
      check(raw.length + chunk.length <= (hook ? 256000 : 16000));
      raw = Buffer.concat([raw, chunk]);
    }
    if (hook) {
      check(stripe && webhook);
      let event;
      try {
        event = stripe.webhooks.constructEvent(
          raw,
          h["stripe-signature"],
          webhook,
        );
      } catch {
        throw new Invalid("Signature rejected");
      }
      check(event.livemode === false);
      const s = event.data.object;
      if (
        ["checkout.session.completed", "checkout.session.expired"].includes(
          event.type,
        )
      ) {
        const o = orders().find(
          (o) => o.id === s.client_reference_id && o.provider === "stripe",
        );
        if (!o) return send("ignored", 200, "text/plain");
        complete(o, s);
      }
      if (event.type === "refund.updated") {
        const o = orders().find(
          (o) => o.refund === s.id && o.status === "refund pending",
        );
        if (o) change(o.id, "refundResult", s);
      }
      return send("ok", 200, "text/plain");
    }
    const f = Object.fromEntries(new URLSearchParams(raw.toString()));
    if (path === "/login") {
      const buf = Buffer.from(f.key || "");
      check(
        buf.length === Buffer.byteLength(key) &&
          timingSafeEqual(buf, Buffer.from(key)),
        "Access denied.",
      );
      const sid = token();
      sessions.set(sid, Date.now() + 3600000);
      res.setHeader(
        "Set-Cookie",
        "nr=" + sid + "; Path=/; Max-Age=3600; HttpOnly; SameSite=Strict",
      );
      return redirect("/admin");
    }
    if (path.startsWith("/admin/")) {
      check(allowed, "Sign in to administer batches.");
      const action = path.slice(7);
      if (action === "logout") sessions.delete(session);
      else if (action === "batch") data.batch(f);
      else if (action === "refund") await refund(f.id);
      else {
        check(["approve", "delay", "dispatch"].includes(action));
        change(f.id, action, f);
      }
      return redirect("/admin");
    }
    if (path === "/request") return redirect(orderUrl(data.request(f)));
    if (match) {
      const [, id, action] = match;
      if (action === "checkout") return redirect(await open(id, f));
      if (action === "refund") await refund(id);
      else if (action === "expire") {
        const o = order(id);
        check(stripe && o.provider === "stripe" && o.status === "pending");
        complete(order(id), await stripe.checkout.sessions.expire(o.session));
      } else {
        check(["cancel", "accept"].includes(action));
        change(id, action, f);
      }
      return redirect("/order/" + id);
    }
    check(false);
  }
  const server = http.createServer((req, res) => {
    for (const [key, value] of Object.entries({
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self' https://checkout.stripe.com",
    }))
      res.setHeader(key, value);
    route(req, res).catch((e) => {
      const known = e instanceof Invalid;
      if (!known) console.error("Test service error", e.name, e.code);
      res.writeHead(known ? 400 : 503, {
        "Content-Type": "text/html; charset=utf-8",
      });
      res.end(
        page(
          "Request incomplete",
          box(
            "Request incomplete",
            `<p>${known ? esc(e.message) : "Check the order status before trying again."}</p><a href="/">Return home</a>`,
          ),
        ),
      );
    });
  });
  return { data, server, sweep, origin, provider };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.umask(0o077);
  const local = dir + ".local/";
  fs.mkdirSync(local, { recursive: true });
  if (!fs.existsSync(local + "admin.key"))
    fs.writeFileSync(local + "admin.key", token(), { flag: "wx" });
  const port = Number(process.env.PORT || 4173);
  const app = create({
    port,
    file: local + "preview.db",
    key: fs.readFileSync(local + "admin.key", "utf8").trim(),
    secret: process.env.STRIPE_SECRET_KEY,
    webhook: process.env.STRIPE_WEBHOOK_SECRET,
    smtp: Number(process.env.LOCAL_SMTP_PORT || 0),
  });
  app.server.listen(port, "127.0.0.1", () =>
    console.log("Private preview", app.origin, app.provider),
  );
  async function tick() {
    try {
      await app.sweep();
    } catch {
      console.warn("Check local mail capture");
    } finally {
      setTimeout(tick, 30000).unref();
    }
  }
  tick();
}
