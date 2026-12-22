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
- [x] Re-enabled free Cloudflare Web Analytics (`rum` ruleset `enabled: true`, 1 rule covering all public pages on Free plan) with CSP permitting `https://static.cloudflareinsights.com` and `https://cloudflareinsights.com`. Verified live in Chrome (`0` errors, `/cdn-cgi/rum` `POST`).
- [x] Backed up (12 files in `.local/backups/nevared-preview-2026-12-21/`) and deleted legacy `nevared-preview.pages.dev` (`HTTP 530`).
- [x] Removed stray `*.nevared.com → uixie.porkbun.com` wildcard DNS (`NXDOMAIN` verified; all 14 real DNS records intact) and enabled HSTS `include_subdomains: true` (`preload: false`).
- [x] Encrypted Production `ADMIN_DIGEST` as `secret_text`; added Preview `REVIEW_DIGEST` & `PREVIEW_ADMIN_DIGEST` as `secret_text`; kept `fail_open` equal (unchanged) as required by Cloudflare API.
- [x] Created free Cloudflare Turnstile managed widget (`0x4AAAAAAG7VrM6Yixc2FiBd`) and stored `TURNSTILE_SECRET`, `TURNSTILE_SITEKEY`, `TURNSTILE_HOSTNAMES` in Pages (activates when branch deploys).
- [x] Enabled free Cloudflare Zero Trust Access (`nevared.cloudflareaccess.com`) with One-Time PIN IdP protecting `nevared.com/manage` and `nevared.com/api/manage` for both owner emails. Verified `/`, `/pricing/`, `/stations/8/`, `/tracking/`, `/api/catalog`, `/api/webhook`, and `/api/maintenance` are undisrupted.
- [x] Enabled Cloudflare `early_hints: "on"` and tightened SSL mode `full` → `strict` (verified live `HTTP 200` and `/api/catalog` `200`).
- [x] Created 3 free Cloudflare email alerting policies (`workers_observability_issue_detected`, `universal_ssl_event_type`, `dos_attack_l7`) to `cristian@nevared.com`.

## Fixed on Branch `feat/audit-hardening-and-docs` (Not Yet Merged/Deployed)

- [x] Unified `AGENTS.md`, `GEMINI.md`, and `docs/*` shared Codex + Antigravity documentation suite.
- [x] Rate-limit auth failures on `/api/manage`, `/api/maintenance`, `/unlock` before digest check.
- [x] Correlate `payment_intent.payment_failed` alerts via Checkout Session/metadata lookup; freeze fulfillment (`ship`) & flag `disputed` on `charge.dispute.created`.
- [x] Fix UTC midnight shipping/auto-refund cutoff buffer (`America/New_York` grace).
- [x] Fix `store/orders.js` direct checkout cleanup order and surface errors instead of silent `/tracking/` redirect.
- [x] Improve `store/manage.js` (preselect current payment mode, guard `made-to-order` out of `<input type="month">`, show dollar helper labels beside cents inputs).
- [x] SEO/HTML hardening (`store/pages.mjs`): escape `desc` attribute, add `twitter:card`/`og:site_name`/`og:image:alt`, fix `About NevaRed | NevaRed` title, add `deliveryTime` to `Product` JSON-LD, clarify return/cancel policy, add `FAQPage` schema.
- [x] Code hygiene: remove dead SKU `"4"` branch in `commerce/payments.js`, trim/lowercase `content-type`, constant-time digest compare, optional `OWNER_EMAIL` env override + `reply_to` on owner alerts, handle negative clock skew in `validMailId()`.
- [x] Wired free Cloudflare Turnstile client+server Siteverify (gated on `TURNSTILE_SECRET`, CSP updated for `challenges.cloudflare.com`), batched `/api/activity` beacon (`{ types: [...] }`, 67% fewer D1 writes per page view), `findSession()` pagination (up to 500 sessions), and raised `sweep()` `LIMIT 2` → `LIMIT 5`.
- [x] Round 2 fixes: plain number inputs for batch `qty-*` capacities in `store/manage.js` (fixing dollar preview regression), `.turnstileBox`/`.disputeHold`/`[data-cents-preview]` CSS, Turnstile `script.onerror` + 12s fallback notice & commit-hash preview hostname gate, Access `302` handling in `tools/remote-check.mjs`, `/for-venues/` `h2` outline fix, `/quote/` image `width`/`height`, dynamic footer copyright year, `1200×630` `store/media/og.png` + `og:image:width`/`height`, `BreadcrumbList` JSON-LD, `public/manifest.webmanifest`, `public/llms.txt`, `sitemap.xml` `<lastmod>` + `<image:>`, production-only `_routes.json` bypass (keeping preview gate, Range video & retired 4-bay paths routed), mobile `.kicker` bump, dynamic `/demo/` math & touch labels, bfcache-friendly `pageshow` cart sync, `viewer.js` slot lookup, `domain-check.mjs` URL update, and historical banners on 6 legacy root `*.md` docs.

## Open Gates & Owner Decisions Required

- [x] **Branch consolidation:** Preserved Desktop `v3` WIP on `feat/operator-phase3` (plus `.local/backups/v3-wip-2026-12-21/`) and aligned Desktop checkout onto `feat/audit-hardening-and-docs`.
- [ ] **Legal entity & counsel review:** Left pending per owner instruction (legal entity name, physical mailing address, state/governing law, limitation of liability, indemnification, force majeure).
- [ ] **Pages deployment alert:** Optional — add `pages_event_alert` manually in Cloudflare Dashboard → Notifications (API rejected `EVENT_DEPLOYMENT_FAILED` enum string).
- [ ] **Stripe real-account audit:** Owner to connect live/sandbox NevaRed Stripe account via `manage_stripe_accounts` OAuth URL.
- [ ] **DMARC enforcement & preview key rotation:** Monitor DMARC reports before moving `_dmarc` from `p=none` → `p=quarantine` → `p=reject`. Remove `commerce/staging.js` fallback digests after verifying Preview login works with encrypted env vars.
- [ ] **Legacy v1 cleanup (deferred until Node 24 + pnpm installed):** Remove `server.mjs`, `store.mjs`, `views.mjs`, `test.mjs`, update `tests/orders.mjs` & `tools/verify.mjs`, remove unused `stripe`/`nodemailer` from `package.json`, and regenerate `pnpm-lock.yaml` with `pnpm install`. *(Do not edit `package.json` without regenerating `pnpm-lock.yaml` or Pages `--frozen-lockfile` CI breaks.)*
- [ ] **First live verification:** Controlled genuine order → signed live webhook → Resend email → owner alert → refund/payout check, isolated D1 cloud export/restore drill, physical phone 3D/HD video test, hardware sample inspection (UL/FCC/weights/reader/SIM costs).
- [ ] **Annual tax cliff:** Refresh `store/tax.js` and `store/fl-zips.js` before **January 1, 2028**.
- [ ] **Kiosk raw photo supplier branding (NEW Round 2.5):** All 6 raw kiosk images (`store/media/32-{0,1,card}.webp`, `48-{0,1,card}.webp`) contain `"BAJIE CHARGING"` (plus `"Baoan Airport Cabinet No. 1"` / `"0.75€/30 mins"` on 48) beneath the HTML SVG screen overlays. PDF handouts for 32/48 intentionally stayed text-only to avoid baking supplier branding into PDFs. Replace those 6 WebPs with composited/clean NevaRed-branded renders once approved.
- [ ] **Local tooling & deploy gate:** Local Node `v24.24.0` is available via Codex's runtime path (`docs/OPERATIONS.md`). Verify `feat/audit-hardening-and-docs` preview + Turnstile on `main.nevared.pages.dev` or `v3.nevared.pages.dev`, then approve merge/deploy to `production`.

## Future Phases (Not Live)

- Phase 3: Multi-tenant Operator platform (uncommitted prototype in `v3` backup `operator/`).
- Phase 4: Stripe Connect & Terminal rental payouts.
- Phase 5: Durable rental engine & virtual machine.
- Phase 6: Network marketplace (`/marketplace/` informational stub).
- Phase 7: Physical hardware integration (waiting on unit + vendor protocol).
