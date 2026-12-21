import { engine, Input } from "./engine.js";
import { hash, ProcessorError } from "./providers.js";
import staging from "./staging.js";
import config from "./pricing.cjs";

// A host may retain files from earlier builds. Check the current listing before
// handing any station detail, sheet, photo or 3D model to the asset service.
const retired = new Set(
  config.stations.filter((s) => s.listed === false).map((s) => String(s.slots)),
);
function retiredPath(path) {
  const match = path.match(
    /^\/(?:stations\/(\d+)(?:\/|$)|downloads\/nevared-(\d+)\.|(?:media|studio)\/(?:nevared-)?(\d+)[.-])/,
  );
  return match && retired.has(match[1] || match[2] || match[3]);
}
const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
const gate = `<!doctype html><html lang="en"><head><title>NevaRed review</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><style>body{background:#080c0b;color:white;font:16px system-ui;margin:12vh auto;width:min(88%,420px)}h1{font-size:40px;letter-spacing:-2px}p{line-height:1.6;color:#bac4bf}button,input{display:block;padding:16px;width:100%;box-sizing:border-box;margin:12px 0;border-radius:10px;border:1px solid #39443c;font:inherit}input{background:#121a16;color:white}button{background:#39f592;font-weight:bold;cursor:pointer}</style></head><body><b>NevaRed / V3</b><h1>Private review</h1><p>Enter the review key saved on the business Mac. Use fictional data only.</p><form method="post" action="/unlock"><label>Review key<input required name="key" type="password" autocomplete="current-password"></label><button>Open storefront →</button></form></body></html>`;
const allowed = async (key, digest) => {
  if (
    typeof key !== "string" ||
    typeof digest !== "string" ||
    key.length < 32 ||
    key.length > 160
  )
    return false;
  const computed = await hash(key);
  if (computed.length !== digest.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++)
    diff |= computed.charCodeAt(i) ^ digest.charCodeAt(i);
  return diff === 0;
};
async function recordAuthFailure(env, origin, req) {
  if (!env.DB) return false;
  try {
    const api = await engine(env, origin);
    await api.limit(req.headers.get("cf-connecting-ip") || "local", "auth_fail");
    return false;
  } catch (e) {
    return e instanceof Input && e.status === 429;
  }
}
export async function handle(
  req,
  env,
  next,
  waitUntil = () => {},
  local = false,
  localProvider,
) {
  const url = new URL(req.url),
    path = url.pathname,
    origin = url.origin;
  const production =
    env.STAGE === "production" &&
    url.hostname === "nevared.com" &&
    url.protocol === "https:";
  const webhook = path === "/api/webhook",
    cron = path === "/api/maintenance";
  try {
    // The HTTPS/www redirect excludes ACME. Keep its asset route reachable.
    if (
      env.STAGE === "production" &&
      ["nevared.com", "www.nevared.com"].includes(url.hostname) &&
      ["GET", "HEAD"].includes(req.method) &&
      /^\/\.well-known\/acme-challenge\/[a-zA-Z0-9_-]+$/.test(path)
    )
      return next();
    if (
      !local &&
      ["nevared.com", "www.nevared.com"].includes(url.hostname) &&
      env.STAGE !== "production"
    )
      return json({ error: "Production configuration unavailable." }, 503);
    if (!local && !production) {
      if (env.STAGE === "production")
        return json({ error: "Unavailable" }, 403);
      const digest = env.REVIEW_DIGEST || staging.review;
      if (
        path === "/unlock" &&
        req.method === "POST" &&
        Number(req.headers.get("content-length") || 1000) < 512
      ) {
        const key = new URLSearchParams(await req.text()).get("key");
        if (await allowed(key, digest))
          return new Response(null, {
            status: 303,
            headers: {
              Location: "/",
              "Set-Cookie":
                "__Host-review=" +
                key +
                "; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800",
              "Cache-Control": "private, no-store",
            },
          });
        if (await recordAuthFailure(env, origin, req))
          return json({ error: "Please wait one minute before trying again." }, 429);
      }
      const cookie = req.headers
        .get("cookie")
        ?.match(/(?:^|; *)__Host-review=([a-f0-9]{48})(?:;|$)/)?.[1];
      if (!webhook && !cron && !(await allowed(cookie, digest)))
        return new Response(gate, {
          status: 401,
          headers: {
            "Content-Type": "text/html;charset=utf-8",
            "Cache-Control": "private, no-store",
            "Content-Security-Policy":
              "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
            "X-Robots-Tag": "noindex",
          },
        });
    }
    if (!path.startsWith("/api/")) {
      if (!["GET", "HEAD"].includes(req.method))
        return json({ error: "Method not supported" }, 405);
      if (retiredPath(path))
        return new Response(
          req.method === "HEAD"
            ? null
            : '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Station unavailable | NevaRed</title><link rel="stylesheet" href="/style.css"><main class="wrap section"><h1>Station unavailable</h1><a class="btn" href="/stations/">Browse available stations</a></main></html>',
          {
            status: 404,
            headers: {
              "Content-Type": "text/html;charset=utf-8",
              "Cache-Control": "no-store",
              "X-Robots-Tag": "noindex, nofollow",
              "Content-Security-Policy":
                "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
            },
          },
        );
      const res = await next();
      if (production) {
        if (
          res.status < 400 &&
          !/^\/(manage|tracking|checkout|quote|cart|marketplace|preorder|demo|404)(?:[/.]|$)/.test(
            path,
          )
        )
          return res;
        const headers = new Headers(res.headers);
        headers.set("X-Robots-Tag", "noindex, nofollow");
        headers.set("Cache-Control", "private, no-store");
        return new Response(res.body, { status: res.status, headers });
      }
      const h = new Headers(res.headers);
      h.set("Cache-Control", "private, no-store");
      h.set("X-Robots-Tag", "noindex,nofollow");
      return new Response(res.body, { status: res.status, headers: h });
    }
    if (req.method !== "POST") return json({ error: "POST required." }, 405);
    if (
      !webhook &&
      !cron &&
      (req.headers.get("origin") !== origin ||
        req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
          "application/json")
    )
      return json({ error: "Invalid request origin." }, 403);
    const cap = webhook ? 256000 : 18000;
    if (+req.headers.get("content-length") > cap)
      return json({ error: "Request too large." }, 413);
    const reader = req.body?.getReader();
    let size = 0,
      raw = "",
      decode = new TextDecoder();
    while (reader) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > cap) return json({ error: "Request too large." }, 413);
      raw += decode.decode(value, { stream: true });
    }
    raw += decode.decode();
    const token = (req.headers.get("authorization") || "").replace(
      /^Bearer /,
      "",
    );
    if (cron && !(await allowed(token, env.JOB_DIGEST))) {
      if (await recordAuthFailure(env, origin, req))
        return json({ error: "Please wait one minute before trying again." }, 429);
      return json({ error: "Unauthorized." }, 401);
    }
    if (
      path === "/api/manage" &&
      !(await allowed(
        token,
        production
          ? env.ADMIN_DIGEST
          : env.PREVIEW_ADMIN_DIGEST || staging.manager,
      ))
    ) {
      if (await recordAuthFailure(env, origin, req))
        return json({ error: "Please wait one minute before trying again." }, 429);
      return json({ error: "Unauthorized." }, 401);
    }
    const api = await engine(env, origin, local ? localProvider : undefined);
    if (webhook) {
      await api.webhook(raw, req.headers.get("stripe-signature") || "");
      if (env.MAIL_KEY) waitUntil(api.flush());
      return json({ received: true });
    }
    if (cron) {
      try {
        const result = await api.sweep();
        await api.insights.pulse(result.errors.length);
        return json(result);
      } catch (error) {
        await api.insights.pulse(1);
        throw error;
      }
    }
    const route = path.slice(5);
    if (
      ![
        "catalog",
        "request",
        "manage",
        "checkout",
        "customer",
        "activity",
      ].includes(route)
    )
      return json({ error: "Unknown action." }, 404);
    if (
      route === "activity" &&
      (req.headers.get("sec-gpc") === "1" || req.headers.get("dnt") === "1")
    )
      return json({ counted: false });
    if (
      (await api.limit(
        req.headers.get("cf-connecting-ip") || "local",
        route,
      )) === false &&
      route === "activity"
    )
      return json({ counted: false });
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Input("Invalid body.");
    if (route === "activity") {
      if (!(await api.insights.count(data)))
        return json({ error: "Unknown event." }, 400);
      return json({ counted: true });
    }
    if (route === "manage" && data.action === "insights")
      return json(await api.insights.report());
    const turnstileHostnames = new Set(
      (env.TURNSTILE_HOSTNAMES || (production ? "nevared.com" : ""))
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean),
    );
    const turnstileActive =
      Boolean(env.TURNSTILE_SECRET) &&
      !local &&
      (production || turnstileHostnames.has(url.hostname));
    let result = {};
    if (route === "catalog") {
      const c = await api.settings();
      result = {
        mode: c.mode,
        staging: !production,
        ...(turnstileActive && env.TURNSTILE_SITEKEY
          ? { turnstileSiteKey: env.TURNSTILE_SITEKEY }
          : {}),
        batches: Object.entries(c.batches)
          .filter(
            ([id, b]) =>
              b.enabled ||
              (id === "2027-02" && !c.batches["made-to-order"]?.enabled),
          )
          .sort(
            ([a], [b]) =>
              Number(b === "made-to-order") - Number(a === "made-to-order"),
          )
          .map(([month, b]) => ({
            month,
            start: b.enabled ? b.start : "",
            end: b.enabled ? b.end : "",
          })),
      };
    } else if (route === "request") {
      if (turnstileActive) {
        const token = data.turnstileToken;
        delete data.turnstileToken;
        if (
          typeof token !== "string" ||
          !token ||
          token.length > 2048 ||
          !turnstileHostnames.size
        )
          return json({ error: "Please complete the verification check." }, 403);
        let verifyRes;
        try {
          const r = await fetch(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              signal: AbortSignal.timeout(10000),
              body: new URLSearchParams({
                secret: env.TURNSTILE_SECRET,
                response: token,
                remoteip: req.headers.get("cf-connecting-ip") || "",
              }),
            },
          );
          if (!r.ok) throw Error("siteverify");
          verifyRes = await r.json();
        } catch {
          return json(
            { error: "Verification service unavailable. Please retry." },
            403,
          );
        }
        if (
          verifyRes.success !== true ||
          verifyRes.action !== "request" ||
          !turnstileHostnames.has(verifyRes.hostname)
        )
          return json(
            { error: "Verification failed. Please retry the check." },
            403,
          );
      } else {
        delete data.turnstileToken;
      }
      result = await api.request(data);
    }
    else if (route === "customer") result = await api.customer(data);
    else if (route === "checkout")
      result = await api.checkout(data.key, data.version, data.agree);
    else if (route === "manage") {
      let outcome;
      if (data.action !== "list") outcome = await api.admin(data);
      result = await api.list(data.cursor);
      if (outcome?.errors) result.errors = outcome.errors;
    }
    if (
      env.MAIL_KEY &&
      ["request", "customer", "manage"].includes(route) &&
      data.action !== "sweep"
    )
      waitUntil(api.flush());
    return json(result);
  } catch (e) {
    if (e instanceof SyntaxError)
      return json({ error: "Invalid format." }, 400);
    if (e instanceof Input) return json({ error: e.message }, e.status);
    if (e instanceof ProcessorError && !production && path === "/api/manage")
      return json({ error: e.diagnostic }, 502);
    if (local) console.error(e);
    return json(
      {
        error:
          "Service unavailable. Check the status of any existing request before retrying.",
      },
      503,
    );
  }
}
