// Local only. There is no route from the Pages middleware to this module.
import fs from "node:fs";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { localDb } from "./local-db.mjs";
import { preview } from "./serve.mjs";
import { hash, random } from "../commerce/providers.js";
import { engine } from "../commerce/engine.js";
import { policies } from "../store/catalog.js";
import { practiceProvider } from "./practice-provider.mjs";

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const day = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
function page(res, title, html, status = 200) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'none'; font-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  });
  res.end(`<!doctype html><html lang="en"><head><title>${title} | NevaRed</title><meta name="viewport" content="width=device-width,initial-scale=1">
 ${status === 401 ? "" : '<link rel="stylesheet" href="/style.css">'}<style>body{font-family:Manrope,system-ui;background:radial-gradient(ellipse at 85% 0,#123524,transparent 42%),#080c0b;min-height:100vh;color:#f5faf7}main{max-width:850px;padding:6vh 22px 60px;margin:auto}h1{font-size:clamp(40px,7vw,76px);margin:22px 0}h2{font-size:26px;margin:8px 0}p{max-width:65ch;margin:12px 0 22px}aside{border-top:1px solid #254536;margin:28px 0;padding:22px 0}summary{overflow-wrap:anywhere}code{overflow-wrap:anywhere;font-size:14px;color:#8df5bc}pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#dce6de;font:15px/1.55 system-ui}a{color:#48ed9d}form{display:flex;flex-wrap:wrap;gap:12px}small{color:#42eb9a;text-transform:uppercase;letter-spacing:.1em}</style></head><body><main>
 <small>NevaRed &nbsp; / &nbsp; Local simulation</small><h1>${title}</h1>${html}</main></body></html>`);
}
const jump = (res, path) => {
  res.writeHead(303, { Location: path, "Cache-Control": "no-store" });
  res.end();
};
export async function practice(port = 0) {
  const db = localDb(),
    access = random(),
    manager = random(),
    inbox = "buyer@example.invalid";
  const env = {
    DB: db,
    STAGE: "practice",
    PREVIEW_ADMIN_DIGEST: await hash(manager),
    STRIPE_KEY: "sk_test_fixture",
    WEBHOOK_SECRET: "whsec_" + random(),
    MAIL_MODE: "test",
    MAIL_KEY: "re_local_fixture",
    MAIL_FROM: "orders@notify.nevared.com",
    TEST_INBOX: inbox,
  };
  const { provider, sessions, messages, complete } = practiceProvider(env);
  const pending = new Set();
  const waitUntil = (p) => {
    pending.add(p);
    p.finally(() => pending.delete(p));
  };
  let api, origin;
  const lab = {
    db,
    env,
    provider,
    waitUntil,
    async redirect(req, r, res, host) {
      if (!r.ok || !["/api/checkout", "/api/customer"].includes(req.url))
        return false;
      const result = await r.clone().json();
      if (!result.url) return false;
      const id = new URL(result.url).pathname.slice(1);
      if (!sessions.has(id)) throw Error("Unexpected practice session");
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(
        JSON.stringify({ url: "http://" + host + "/practice/pay/" + id }),
      );
      return true;
    },
    async route(req, res, host) {
      try {
        const path = req.url.split("?")[0];
        if (
          path === "/practice/unlock" &&
          req.method === "POST" &&
          +req.headers["content-length"] < 160
        ) {
          let body = "";
          for await (const chunk of req) body += chunk;
          if (new URLSearchParams(body).get("key") === access) {
            res.setHeader(
              "Set-Cookie",
              "practice=" + access + "; HttpOnly; SameSite=Lax; Path=/",
            );
            jump(res, "/practice/");
            return true;
          }
        }
        if (!req.headers.cookie?.split("; ").includes("practice=" + access)) {
          page(
            res,
            "Private rehearsal",
            '<p>Use the private shortcut on this Mac or enter the rehearsal key.</p><form action="/practice/unlock" method="post"><label>Rehearsal key<input name="key" type="password" required></label><button class="btn">Open</button></form>',
            401,
          );
          return true;
        }
        if (!path.startsWith("/practice/")) return false;
        if (req.method === "POST" && req.headers.origin !== origin) {
          res.writeHead(403);
          res.end();
          return true;
        }
        if (path === "/practice/" && req.method === "GET") {
          await Promise.allSettled([...pending]);
          page(
            res,
            "Rehearse an order.",
            `<p>Try a purchase from quote to refund. No card, money or email leaves this Mac. Closing the server clears all practice records.</p>
       <div class="panel"><small>01 &nbsp; / &nbsp; Buyer</small><h2>Review an example quote</h2>
       <p>One NevaRed 8 with fictional freight and tax. Review the terms, choose a payment outcome, then cancel a successful payment to test the refund.</p>
       <form method="post" action="/practice/start"><button class="btn">Create test quote →</button><a class="btn ghost" href="/stations/">Build a cart</a></form></div>
       <aside><small>02 &nbsp; / &nbsp; Manager</small><h2>Manage test orders</h2><p>For your own cart, use ${inbox} and fictional US details. Approve the quote in a second tab, then refresh tracking. The example batch uses fictional future dates.</p>
       <details><summary>Show temporary manager key</summary><code>${manager}</code></details><a href="/manage/" target="_blank" rel="noopener">Open manager ↗</a></aside>
       <aside><small>03 &nbsp; / &nbsp; Notifications</small><h2>Test inbox · ${messages.length}</h2><p>Captured locally for ${inbox}. <a href="/practice/">Refresh inbox</a></p>
       ${messages.map((m) => `<details><summary>${escape(m.subject)}</summary><pre>${escape(m.body)}</pre></details>`).join("")}</aside>`,
          );
          return true;
        }
        if (path === "/practice/start" && req.method === "POST") {
          const x = await api.request({
            name: "Example buyer",
            kind: "order",
            email: inbox,
            street: "Example street",
            city: "Sample",
            state: "FL",
            country: "US",
            zip: "33440",
            cart: { 8: 1 },
            plan: "starter",
            batch: "2027-02",
            terms: policies,
            agree: true,
          });
          await api.admin({
            id: x.id,
            action: "quote",
            version: 1,
            shipping: 2000,
            tax: 1000,
            reviewed: true,
            reply:
              "Training quote only. Example configuration, freight and tax.",
          });
          await api.flush();
          jump(res, "/tracking/#" + x.key);
          return true;
        }
        const match = path.match(
          /^\/practice\/pay\/(cs_test_[a-f0-9]+)(?:\/(success|expire|fail))?$/,
        );
        const session = match && sessions.get(match[1]);
        if (session && req.method === "GET") {
          page(
            res,
            "Simulate payment",
            `<div class="panel"><small>${escape(session.client_reference_id)}</small><h2>${money(session.amount_total)} USD</h2>
       <p>Choose an outcome for this simulated session. No card information is collected.</p>
       <form method="post">${["success", "fail", "expire"].map((a, i) => `<button class="btn ${i ? "ghost" : ""}" formaction="/practice/pay/${session.id}/${a}">${["Approve payment", "Fail payment", "Expire session"][i]}</button>`).join("")}</form></div><aside><a href="/tracking/">Return without paying</a> · <a href="/practice/">Test inbox</a></aside>`,
          );
          return true;
        }
        if (session && req.method === "POST" && match[2]) {
          await complete(origin, session.id, match[2]);
          jump(res, "/tracking/");
          return true;
        }
        res.writeHead(404);
        res.end();
        return true;
      } catch {
        page(
          res,
          "Check the practice order",
          '<a href="/practice/">Back to practice</a>',
          409,
        );
        return true;
      }
    },
  };
  const server = preview("dist", ":memory:", undefined, lab).listen(
    port,
    "127.0.0.1",
  );
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
  api = await engine(env, origin, provider);
  await api.admin({
    action: "batch",
    version: 1,
    month: "2027-02",
    enabled: true,
    cutoff: day(7),
    start: day(15),
    end: day(28),
    capacity: { 4: 50, 8: 50 },
  });
  await api.admin({ action: "mode", mode: "test", version: 2 });
  return { server, origin, access, manager, messages };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { origin, access } = await practice(4541);
  const folder = ".local/phase1";
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  fs.writeFileSync(folder + "/practice.txt", access, { mode: 0o600 });
  fs.writeFileSync(
    folder + "/Open practice.html",
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>NevaRed rehearsal</title><body style="background:#080c0b;color:white;margin:14vh auto;max-width:520px;font:19px system-ui"><h1>NevaRed • Practice</h1><p>This simulation stays on this Mac. Use fictional information only.</p><form method="post" action="${origin}/practice/unlock"><input type="hidden" name="key" value="${access}"><button style="padding:16px 26px;border:none;border-radius:12px;background:#41ef95;font:inherit">Start rehearsal →</button></form></body></html>`,
    { mode: 0o600 },
  );
  console.log(
    "Local simulation ready. Open .local/phase1/Open practice.html in a browser.",
  );
}
