# NevaRed External Integrations & Configuration

> **SECURITY RULE:** Never store secret values, API keys, webhook signing secrets, tracking links, or personal inbox addresses here. Document **variable names and architecture only**.

## Cloudflare (`nevared.com` — Free Website Plan)

- **Pages Project (`nevared`):** Git-integrated with private repo `Nevared/nevared`.
  - Production branch: `production` → `https://nevared.com` (alias `nevared.pages.dev` blocked with HTTP 403 in `STAGE=production`).
  - Preview branches (`main`, `v3`, etc.): protected behind `__Host-review` cookie (HTTP 401 without cookie).
  - Build command: `node tools/verify.mjs --build-only`, output dir: `dist`, compatibility date: `2026-12-15`.
- **Legacy Project (`nevared-preview`):** Outdated Dec 15 v1 static upload still publicly reachable on `nevared-preview.pages.dev`. Pending owner confirmation to delete.
- **D1 Databases (separate per environment):**
  - Production binding `DB`: `nevared-v3-production`
  - Preview binding `DB`: `nevared-v3-staging`
- **Maintenance Worker:** `nevared-production-maintenance` (`ops/maintenance.js`), cron `*/5 * * * *`, `workers_dev = false`, `observability.enabled = true`, `logs.enabled = true`.
- **Zone Settings (updated Dec 21, 2026):**
  - `email_obfuscation`: `off` (prevents `[email protected]` rewriting & `/cdn-cgi/l/email-protection` 404s)
  - `min_tls_version`: `1.2`
  - `security_header.strict_transport_security`: `enabled: true`, `max_age: 31536000`, `include_subdomains: false` (keep `false` while `*.nevared.com` parking wildcard exists), `preload: false`, `nosniff: true`
  - `bot_management`: `fight_mode: false`, `ai_bots_protection: "disabled"`, `is_robots_txt_managed: false`
  - `redirect` ruleset: 301 HTTP and `www` → `https://nevared.com`, preserving path/query, excluding `/.well-known/acme-challenge/`.
  - DNSSEC: active (`ECDSAP256SHA256`).
- **DNS Architecture (15 records):**
  - Apex & `www`: proxied CNAME → `nevared.pages.dev`
  - Wildcard `*`: leftover DNS-only CNAME → `uixie.porkbun.com` (pending owner approval to remove)
  - Zoho Mail: 3 MX (`mx`, `mx2`, `mx3.zoho.com`), apex SPF (`zohomail.com`, `_spf.porkbun.com`), Zoho verify TXT, `zmail._domainkey` DKIM
  - DMARC: `_dmarc` TXT (`p=none`, monitoring only)
  - Resend subdomain `notify.nevared.com`: `resend._domainkey.notify` TXT, `rsend.notify` CNAME, `send.notify` CNAME (`forge.rmta.net`)
  - ACME challenge: 2 `_acme-challenge` TXT records (**preserve!**)

## Environment Variable Names Only

| Name | Environment | Type | Purpose |
| --- | --- | --- | --- |
| `STAGE` | Production | plain_text (`production`) | Enforces live Stripe/Resend/origin gates |
| `PAYMENTS_APPROVED` | Production | plain_text (`open` / `controlled`) | Server-side gate required alongside DB `mode` |
| `AUTOMATION_READY` | Production | plain_text (`yes`) | Gate confirming cron maintenance is active |
| `ADMIN_DIGEST` | Production | **Currently `plain_text` — migrate to `secret_text`** | SHA-256 verifier for `/api/manage` |
| `JOB_DIGEST` | Production | `secret_text` | SHA-256 verifier matching Worker `JOB_KEY` |
| `STRIPE_KEY` | Both (separate) | `secret_text` | Restricted key (`rk_live_` prod / `rk_test_` or `sk_test_` preview) |
| `WEBHOOK_SECRET` | Both (separate) | `secret_text` | Stripe endpoint HMAC signing secret |
| `MAIL_MODE` | Both | plain_text (`production` / `test`) | Scopes Resend sender behavior |
| `MAIL_FROM` | Both | plain_text (`orders@notify.nevared.com`) | Verified Resend sending address |
| `MAIL_KEY` | Both (separate) | `secret_text` | Sending-only Resend key for `notify.nevared.com` |
| `TEST_INBOX` | Preview only | `secret_text` | Single allowed recipient for staging tests (must be absent in prod) |
| `REVIEW_DIGEST` / `PREVIEW_ADMIN_DIGEST` | Preview (recommended) | `secret_text` | Overrides fallback hashes in `commerce/staging.js` (currently unset!) |
| `CONTROLLED_ORDER` / `CONTROLLED_EMAIL` | Production (optional) | `secret_text` | Allowlist for `controlled` single-order launch testing |
| `JOB_KEY` / `ORIGIN` | Maintenance Worker | `secret_text` / `plain_text` | Worker bearer key + target origin (`https://nevared.com`) |

Optional future env vars supported after audit fixes: `OWNER_EMAIL` (defaults to `cristian@nevared.com`), `TURNSTILE_SECRET` (pending owner Turnstile setup).

## Stripe

- API & webhook version: `2026-11-18.endive` (pinned in `commerce/providers.js`).
- Integration: raw `fetch()`, Checkout Sessions (`mode: payment`, `allowed_payment_method_types[0]: card`), 1-hour expiry, deterministic idempotency keys (`checkout-<id>`, `refund-<id>`, `expire-<id>`).
- Live destination: `nevared-live-checkout` → `https://nevared.com/api/webhook` (11 events documented in `STRIPE-SETUP.md`: checkout completed/expired/async succeeded/async failed, refund created/updated/failed, dispute created/updated/closed, payment_intent failed).
- **Stripe Tax is OFF** (Florida tax calculated locally in `store/tax.js`).
- **Note:** Verify `list_available_accounts_or_orgs` before using Stripe MCP — the initial OAuth test account connected in Dec 2026 (`acct_1UpDw5FM3LQBxYcQ`) was an empty sandbox, not live NevaRed.

## Resend & Zoho Mail

- **Resend (outbound transactional):** `orders@notify.nevared.com` via `https://api.resend.com/emails`. Free tier: **100 emails/day, 3,000/month** across Preview + Production. Uses `Idempotency-Key: nevared/<mailId>` within a 23-hour send window.
- **Zoho Mail (inbound & replies):** `cristian@nevared.com`. Set as `reply_to` on customer notices.
- **Registrar:** Porkbun LLC (domain created `2026-12-15`, expires `2027-12-15`, transfer/delete locks active).
