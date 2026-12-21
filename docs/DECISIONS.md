# NevaRed Architecture Decision Records (ADRs)

Read this before recommending architectural replacements so deliberate choices aren't accidentally undone.

## ADR-001: Zero-Framework Static Site + Cloudflare Pages Functions + D1
- **Decision:** Keep vanilla HTML/CSS/ES modules built by `export-public.mjs` with Pages Functions (`commerce/`) and D1 (`DB`).
- **Why:** Hosting stays near **$0/month** on Cloudflare Free, page weight and JS execution stay minimal (Lighthouse 99–100 historically), and there is no framework upgrade churn.
- **Do not replace** with Next.js, React, WordPress, or external databases unless requirements genuinely outgrow D1/Workers limits.

## ADR-002: Direct `fetch()` Adapters for Stripe & Resend
- **Decision:** Call Stripe (`2026-11-18.endive`) and Resend HTTP APIs directly via `fetch()` with `redirect: "manual"` and explicit HMAC-SHA256 webhook verification (`commerce/providers.js`).
- **Why:** Keeps Workers bundle tiny, avoids Node SDK compatibility issues on older Pages compatibility dates, and prevents following redirects with credentials.
- **Note:** Legacy `server.mjs`/`test.mjs` still import `stripe` and `nodemailer` SDKs; remove once owner approves retiring legacy v1 files.

## ADR-003: D1 Optimistic-Concurrency `guard` Table + Deterministic Idempotency
- **Decision:** Every state transition touching reservations/quotes/settings validates revisions via `INSERT INTO guard ...` inside `db.batch()`, paired with deterministic Stripe/Resend idempotency keys (`checkout-<id>`, `refund-<id>`, `nevared/<mailId>`).
- **Why:** Prevents double-selling, stale quote approvals, and duplicate charges/emails without distributed locks.

## ADR-004: Local Florida Sales Tax Calculation (No Stripe Tax)
- **Decision:** Compute Florida county discretionary sales surtax locally from DOR DR-15DSS tables (`store/tax.js`, `store/fl-zips.js`) instead of enabling Stripe Tax.
- **Why:** Owner declined Stripe Tax recurring fees while collecting in Florida only.
- **Constraint:** Hard-coded 2026–2027 window; must refresh before Jan 1, 2028 (or adopt Stripe Tax if expanding nexus to multiple states).

## ADR-005: Privacy-First `/api/activity` Counters
- **Decision:** Count anonymous 30-day aggregate events in D1 `activity` table, respecting `Sec-GPC` and `DNT`, with zero cookies or third-party trackers.
- **Why:** No cookie banner required, no third-party tracking leakage. Cloudflare Web Analytics auto-inject conflicts with strict CSP (`default-src 'self'`).
- **Follow-up:** Throttle/batch beacons or move high-volume events to Analytics Engine/KV before scaling traffic to protect D1's 100k writes/day free cap.

## ADR-006: Middleware-Enforced Retired SKUs (`retiredPath()`) & Preview Gate
- **Decision:** Wrap requests in `functions/_middleware.js` so `listed: false` products (NevaRed 4) always return 404 even if retained in static asset storage, and preview branches require `__Host-review` cookie.
- **Trade-off:** Static asset requests currently invoke Pages Functions (counts against 100k/day free limit). Any future `_routes.json` optimization must preserve `retiredPath()` blocking and MP4 range handling.

## ADR-007: HSTS Without `includeSubDomains` (Temporary)
- **Decision:** Enable HSTS (`max-age=31536000`, `nosniff: true`) with `include_subdomains: false` and `preload: false`.
- **Why:** Leftover wildcard `*.nevared.com → uixie.porkbun.com` parking CNAME still exists; enabling `includeSubDomains` before removing it could break arbitrary subdomains lacking valid TLS.

## ADR-008: Shared Docs + Thin `AGENTS.md` / `GEMINI.md`
- **Decision:** Both Codex (`AGENTS.md`) and Antigravity (`GEMINI.md`) delegate all mutable project facts and history to `docs/*`, `pricing.json`, and `store/tax.js`.
- **Why:** Prevents multi-agent drift and contradictory rules across branches.
