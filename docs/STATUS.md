# NevaRed Project Status & Backlog

Last updated: **2026-12-21** (Audit & hardening branch `feat/audit-hardening-and-docs`).

## Live Production (`origin/production` @ `dd8a2b6`)

- **Public Storefront:** 36 indexable pages + 8 utility `noindex` pages, interactive 3D viewer, 18s 60fps rental demo, revenue calculator, favicons, Search Console verification tag.
- **Direct Checkout:** `mode: "open"`, `made-to-order` active (NevaRed 8 Starter/Standard, 1/3/5/10 bundles, free contiguous-US ground shipping, automatic FL DR-15DSS 2026–2027 tax).
- **Email & Cron:** Resend (`orders@notify.nevared.com`), Zoho reply routing, `nevared-production-maintenance` Worker (`*/5 * * * *`).
- **Google Indexing:** Live `robots.txt` serves `Allow: /` + sitemap; `site:nevared.com` already returning pages.

## Cloudflare Fixes Applied & Verified Live (2026-12-21)

- [x] Purged entire Cloudflare cache — stale `X-Robots-Tag: noindex, nofollow` confirmed **removed** on `/type.woff2`, `/studio/8-hero-1200.avif`, `/studio/rental-1320.mp4`, `/downloads/venue-guide.pdf`, `/media/32-0.webp`, `/media/mark.png`.
- [x] Disabled Email Address Obfuscation — raw HTML now serves clean `mailto:cristian@nevared.com` (`__cf_email__` & `email-decode` gone).
- [x] Raised `min_tls_version` to `1.2` and enabled HSTS (`max-age=31536000; nosniff`, `include_subdomains: false`, `preload: false`).
- [x] Disabled Cloudflare Web Analytics (`rum` ruleset `enabled: false`) and purged cache — `beacon.min.js` confirmed **gone** from live HTML.

## Fixed on Branch `feat/audit-hardening-and-docs` (Not Yet Merged/Deployed)

- [x] Unified `AGENTS.md`, `GEMINI.md`, and `docs/*` shared Codex + Antigravity documentation suite.
- [x] Rate-limit auth failures on `/api/manage`, `/api/maintenance`, `/unlock` before digest check.
- [x] Correlate `payment_intent.payment_failed` alerts via Checkout Session/metadata lookup; freeze fulfillment (`ship`) & flag `disputed` on `charge.dispute.created`.
- [x] Fix UTC midnight shipping/auto-refund cutoff buffer (`America/New_York` grace).
- [x] Fix `store/orders.js` direct checkout cleanup order and surface errors instead of silent `/tracking/` redirect.
- [x] Improve `store/manage.js` (preselect current payment mode, guard `made-to-order` out of `<input type="month">`, show dollar helper labels beside cents inputs).
- [x] SEO/HTML hardening (`store/pages.mjs`): escape `desc` attribute, add `twitter:card`/`og:site_name`/`og:image:alt`, fix `About NevaRed | NevaRed` title, add `deliveryTime` to `Product` JSON-LD, clarify return/cancel policy, add `FAQPage` schema.
- [x] Code hygiene: remove dead SKU `"4"` branch in `commerce/payments.js`, trim/lowercase `content-type`, constant-time digest compare, optional `OWNER_EMAIL` env override + `reply_to` on owner alerts, handle negative clock skew in `validMailId()`.

## Open Gates & Owner Decisions Required

- [ ] **Branch unification:** Backup of Desktop `v3` WIP saved in `.local/backups/v3-wip-2026-12-21/`. Confirm moving Desktop checkout onto clean `main` and isolating uncommitted `operator/` Phase 3 prototype on `feat/operator-phase3`.
- [ ] **Legal entity & counsel review:** Supply legal entity name (LLC/Inc), physical mailing address, state/governing law, limitation of liability, indemnification, and force majeure text for footer & 12 policies.
- [ ] **Abuse protection & MFA:** Approve provisioning free **Cloudflare Turnstile** sitekey/secret on `/api/request` + **Cloudflare Access** (Zero Trust free tier) in front of `/manage/`.
- [ ] **Cloudflare hygiene:** Convert `ADMIN_DIGEST` from `plain_text` to `secret_text`; add `REVIEW_DIGEST`/`PREVIEW_ADMIN_DIGEST` secrets to Preview (removing `commerce/staging.js` fallbacks); evaluate `fail_open: false` on Preview; configure Cloudflare alerting policy for `nevared-production-maintenance`; approve deleting legacy `nevared-preview.pages.dev`; approve removing stray `*.nevared.com → uixie.porkbun.com` wildcard DNS; plan `_dmarc` move from `p=none` → `p=quarantine` → `p=reject`.
- [ ] **First live verification:** Controlled genuine order → signed live webhook → Resend email → owner alert → refund/payout check, isolated D1 cloud export/restore drill, physical phone 3D/HD video test, hardware sample inspection (UL/FCC/weights/reader/SIM costs).
- [ ] **Annual tax cliff:** Refresh `store/tax.js` and `store/fl-zips.js` before **January 1, 2028**.
- [ ] **Scaling backlog:** Move `/api/activity` counters off D1 row writes before high traffic; raise `sweep()` `LIMIT 2` and paginate `findSession()` before >24 active orders/hr; evaluate `_routes.json` to bypass Pages Functions on static assets.
- [ ] **Legacy v1 cleanup:** Confirm removing `server.mjs`, `store.mjs`, `views.mjs`, `test.mjs`, and unused `stripe`/`nodemailer` dependencies from `package.json`.
- [ ] **Brand & competitive notes:** Review `nvrdead.com` name collision; address BoostBarz 0%-commission promo positioning on `/pricing/` / `/entrepreneurs/`.
- [ ] **Local tooling:** Install Node 24, `pnpm`, `gh`, and `wrangler` on shell `PATH` to run automated tests locally.

## Future Phases (Not Live)

- Phase 3: Multi-tenant Operator platform (uncommitted prototype in `v3` backup `operator/`).
- Phase 4: Stripe Connect & Terminal rental payouts.
- Phase 5: Durable rental engine & virtual machine.
- Phase 6: Network marketplace (`/marketplace/` informational stub).
- Phase 7: Physical hardware integration (waiting on unit + vendor protocol).
