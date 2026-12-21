# NevaRed Architecture

Canonical technical map for both Codex and Antigravity. Reflects the live Cloudflare Pages + D1 application on `main`/`production`.

## Stack Summary

- **Frontend / SSG:** Zero-framework Node 24 build (`export-public.mjs`) turning `store/pages.mjs`, `store/policies.mjs`, `store/studio.mjs`, `pricing.json`, and `public/` into static files in `dist/`. Vanilla ES modules in the browser (`store/*.js`), self-hosted Manrope WOFF2 font, custom WebGL 2 viewer for quantized `.glb.gz` 3D models, on-demand MP4 rental films (600 / 900 / 1320 px), single CSS stylesheet (`store/style.css`).
- **Edge & API:** Cloudflare Pages Functions (`functions/_middleware.js` → `commerce/http.js` → `commerce/engine.js`).
- **Database:** Cloudflare D1 (`DB` binding). Separate databases for Production and Preview (`nevared-v3-production` vs `nevared-v3-staging`). Local SQLite adapter (`tools/local-db.mjs`) runs tests and previews.
- **Background Cron:** Standalone Cloudflare Worker (`ops/maintenance.js`, `nevared-production-maintenance`) running every 5 minutes UTC (`*/5 * * * *`), calling `POST https://nevared.com/api/maintenance` with `Bearer JOB_KEY`.
- **Payments & Email:** Direct `fetch()` calls (no SDKs in Workers) to Stripe REST API (`Stripe-Version: 2026-11-18.endive`) and Resend HTTP API (`orders@notify.nevared.com`). Zoho Mail handles inbound/replies at `cristian@nevared.com`.

## Directory Structure

```text
pricing.json              # Authoritative catalog, plan totals, upgrade & calculator fee inputs
export-public.mjs         # Static generator: store/ + public/ + pricing.json -> dist/
functions/_middleware.js  # Cloudflare Pages Functions entrypoint (wraps static + API)
store/
  pages.mjs               # All HTML route templates, SEO meta, JSON-LD, sitemap eligibility
  policies.mjs            # 12 legal/policy documents and shipping notice copy
  catalog.js              # Shared equipment lookup, bundle eligibility, deliveryRoute(), calculator math
  tax.js, fl-zips.js      # Florida DR-15DSS (2026-2027) county surtax calculator + ZIP mapping
  studio.mjs, studio/     # 3D models (.glb.gz), AVIF/WebP stills, rental MP4s, SVG overlays
  media/, downloads/      # Product photography + 8 allowlisted PDF spec sheets/brochure
  app.js, style.css       # Storefront interactivity, cart, calculator, gallery, video, analytics beacons
  orders.js               # Quote/Buy Now form, FL county selector, direct Stripe handoff, tracking UI
  manage.js               # Single-merchant owner dashboard (/manage/)
  viewer.js, viewer.css   # Lazy-loaded WebGL 2 3D viewer
  demo.js                 # Simulated Operator preview (/demo/)
  film-response.js        # Single-range HTTP 206 handler for the 3 bounded MP4 files
commerce/
  http.js                 # Host/stage check, preview review cookie gate, retiredPath() 404, auth, routing
  engine.js               # Core order/quote/checkout/webhook/refund/delay/sweep state machine
  payments.js             # Payment eligibility gates, session/refund verification, quote snapshots
  providers.js            # Stripe & Resend fetch() adapters, HMAC webhook verify(), SHA-256 hash()
  shipping.js             # Date validation, lane check, 2-month UTC preorderDeadline()
  delivery.js             # D1 transactional email outbox, conditional claims, backoff, retry
  email.js                # Plain-text & HTML transactional email renderer (owner + customer templates)
  insights.js             # Privacy-first 30-day aggregate counters + manager report SQL
  storage.js              # Atomic D1 schema initialization & indexes
  staging.js              # Preview-only fallback SHA-256 digests (move to env vars when rotated)
  pricing.cjs             # CJS bridge so Pages Functions bundler loads pricing.json
public/                   # _headers, 404.html, favicons (SVG/ICO/PNG/apple-touch-icon)
ops/
  maintenance.js          # Scheduled reconciliation Worker entrypoint
  wrangler.toml           # Worker config (workers_dev = false, */5 * * * *)
  redirect.json           # Reference Cloudflare Single Redirect rule (HTTP/www -> https://nevared.com)
tests/                    # commerce, activation, film, plans, practice, orders, public-check, studio
tools/                    # check, verify, audit, serve, practice, release, remote-check, dns/domain checks, handouts.py
archive/                  # Immutable original static Sites v1 export (provenance only)
server.mjs, store.mjs, views.mjs, test.mjs
                          # Legacy v1 local Node sandbox (NOT deployed to Cloudflare Pages)
```

## D1 Tables (`commerce/storage.js`)

| Table | Purpose |
| --- | --- |
| `commerce_schema_1` | Additive schema marker preventing repeated initial DDL |
| `settings` | Single row (`id=1`): payment `mode`, `batches` (`made-to-order`, monthly), `accessories`, revision `version` |
| `records` | Orders & inquiries (`id`, `version`, hashed tracking `secret`, JSON `data`, `created`) |
| `events` | Deduplication IDs for Stripe webhooks and daily owner alerts |
| `guard` | Single-row CHECK(`ok=1`) optimistic-concurrency guard rolled back by D1 batch on mismatch |
| `outbox` | Transactional email queue (`id`, `recipient`, `subject`, `body`, `tries`, `due`) |
| `mail_attempts` | Latest delivery outcome, timestamp & provider ref (no message bodies or recipient addresses) |
| `limits` | Per-IP/route/minute hashed rate-limit counters |
| `activity` | 30-day aggregate storefront action counters (no PII, cookies, URLs, or keys) |
| `jobs` | Latest scheduled maintenance run timestamp & error count (`id=1`) |

Indexes: unique `payment_intent_idx`, partial `checked_idx` on active states, `created_idx`, `mail_idx`, `limit_idx`.

## Request & Purchase Lifecycle

1. **Middleware perimeter (`commerce/http.js`):**
   - Excludes `/.well-known/acme-challenge/*` for TLS validation.
   - Blocks non-production `nevared.com` calls (503) and blocks `nevared.pages.dev` when `STAGE=production` (403).
   - Preview hosts require `__Host-review` cookie matching `REVIEW_DIGEST` (or fallback in `commerce/staging.js`).
   - Enforces `retiredPath()` → HTTP 404 for `listed: false` SKUs (NevaRed 4) even if retained by asset hosting.
   - Allows indexing on 36 public routes; injects `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store` on utility routes (`manage`, `tracking`, `checkout`, `quote`, `cart`, `marketplace`, `preorder`, `demo`, `404`) and all `/api/*` or non-2xx/3xx responses.
2. **Order creation (`/api/request`):**
   - Client generates a 192-bit `nonce` stored in `sessionStorage` for safe retry deduplication; server hashes tracking key before storing.
   - Server validates SKU, plan, quantity, address, shipping route, and Florida county tax independently of browser values.
   - Direct Buy Now (`purchase: "card"`) creates a `quoted` direct order (`direct: true`) with `shipping: 0`, checks `canPay()`, and client immediately calls `/api/checkout`.
3. **Checkout creation (`/api/checkout`):**
   - D1 batch checks `guard` revisions on both `records` and `settings`, increments `used`, snapshots `agreement`, sets `creating`, and calls Stripe Checkout Sessions with deterministic `Idempotency-Key: checkout-<orderId>`.
   - Returns `https://checkout.stripe.com/...` URL only (1-hour session lifetime).
4. **Settlement & webhooks (`/api/webhook`):**
   - Verifies raw body HMAC-SHA256 `Stripe-Signature` within 300s tolerance and `event.livemode === live`.
   - Deduplicates via `events` table. Transitions `pending` → `paid` (recording `intent`, `start`, `originalEnd`, `end`) or `expired`/`failed`.
   - Handles `refund.*`, `charge.dispute.*` (owner alert; adds review hold on branch fixes), and `payment_intent.payment_failed`.
5. **Fulfillment, delays & refunds:**
   - Dispatch only allowed while `paid` inside `[start, end]` after checking live Stripe refund activity.
   - Delays require explicit customer consent before `respondBy`; missed response or missed dispatch triggers auto-cancellation/refund via `sweep()`.
   - Full refunds use deterministic `Idempotency-Key: refund-<orderId>`; uncertain refunds after 23h require lookup before manual review.

## Single-Merchant Boundary

`/manage/` and `/api/manage` use one shared merchant credential (`ADMIN_DIGEST`). Before building Phase 3 (Operator) or multi-tenant features, introduce a separate identity/role/tenant model and never reuse guest tracking keys or `ADMIN_DIGEST`.
