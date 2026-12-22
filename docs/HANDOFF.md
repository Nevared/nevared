# AI Agent Handoff Log

Newest entry at the top. Both **OpenAI Codex** and **Google Antigravity** must append an entry here after every significant session. **Never include secrets, tokens, or personal emails.**

---

## 2026-12-21 · Google Antigravity · Promote `b9ef775` Live & Re-enable Cloudflare Web Analytics

- **Promoted live:** Fast-forwarded `main` and `production` from `dd8a2b6` → `b9ef775` (rollback tag `rollback-before-audit-hardening-2026-12-21` pushed at `dd8a2b6`, full bundle + CF snapshot in `.local/backups/pre-promote-2026-12-21/`). Existing product photos and PDFs left untouched. Verified live (`remote-check.mjs`, `domain-check.mjs`, `dns-check.mjs`, Turnstile fail-closed `403`, Range `206`, retired 4-bay `404`s, cron `errors: 0`).
- **Cloudflare Web Analytics re-enabled:** Updated `public/_headers` CSP (`script-src` += `https://static.cloudflareinsights.com`, `connect-src 'self' https://cloudflareinsights.com`) and `tools/remote-check.mjs` beacon strip; enabled `rum` ruleset (Free plan allows max 1 rule, so `host: "*", paths: ["*"]` stays active; verified live in Chrome with `0` console errors and `/cdn-cgi/rum` `POST`).
- **Upgraded Manager `Activity` dashboard (zero public perf impact):** Added read-only 14-day `daily` page-view trend in `commerce/insights.js`, redesigned `/manage/` `Activity` tab in `store/manage.js` + `store/style.css` with KPI cards, 14-day bar chart, traffic-source & device split bars, engagement funnel, health pill, and quick links to Cloudflare Web Analytics, Search Console, Bing Webmaster Tools, Stripe, and Resend.
- **Official social links live:** Added verified Instagram (`@nevaredmedia`) and YouTube (`@NevaRedMedia`) to `store/catalog.js`, footer + `Organization.sameAs` schema (`store/pages.mjs`), `public/llms.txt`, and `tools/check.mjs` allowlist. Held back Facebook and TikTok until usernames are claimed live.

---

## 2026-12-21 · Google Antigravity · Round 2 Audit Fixes, SEO/OG Polish & Free CF Tightening

- **Branch:** `feat/audit-hardening-and-docs` (branched from `origin/main` @ `dd8a2b6`; `main` & `production` untouched)
- **Cloudflare live changes:** Enabled `early_hints: "on"` and tightened SSL `full` → `strict` (verified live `HTTP 200` + `POST /api/catalog` `200`).
- **Code/asset/doc changes:**
  - `store/manage.js`: fixed `qty-*` capacity regression (`input(..., "number")` instead of `cents()`); added `disputeHold` class.
  - `store/orders.js`: added Turnstile `script.onerror` + 12s fallback notice, blocked silent submit when widget fails to load, cleared `pending` nonce on mismatched-total redirect.
  - `commerce/http.js`: scoped Turnstile enforcement on non-production hosts to `TURNSTILE_HOSTNAMES` (production always fail-closed), clarified `route === "activity"` rate-limit branch.
  - `tools/remote-check.mjs`: handled expected Access `302` → `nevared.cloudflareaccess.com` on `/manage/`; removed obsolete email-obfuscation decode workaround.
  - `store/pages.mjs`: dynamic copyright year, `BreadcrumbList` JSON-LD (array `extraSchema`), `og:image:width`/`height` + `1200×630` `media/og.png` default, `manifest.webmanifest` link, `/for-venues/` `h2`, `/quote/` `width="480" height="480"`.
  - `store/media/og.png`, `public/manifest.webmanifest`, `public/llms.txt`, `export-public.mjs` (`sitemap.xml` `<lastmod>` + `<image:>`, production-only `_routes.json` keeping preview gate, `/studio/rental-*.mp4` Range seeking, and retired 4-bay paths routed), `tools/check.mjs` allowlist updates.
  - `store/style.css`: added `.turnstileBox`, `.turnstileFallback`, `.disputeHold`, `[data-cents-preview]`, `.chartBar`; raised mobile `.kicker` sizes (`0.68rem`/`0.62rem` → `0.75rem`/`0.72rem`).
  - `store/demo.js`: dynamic simulated payout/refund math + accessible bar counts for touch devices.
  - `store/app.js`: bfcache-friendly `pageshow` cart sync (`refreshCart`), consolidated SKU 8 input listener & `NaN` href guard.
  - `store/viewer.js`: slot lookup by `s.index === p.slot`; `tools/domain-check.mjs`: updated probe URL off retired `/preorder/?slots=4`.
  - Added deprecation banners to 6 legacy root `*.md` docs (`README.md`, `PROGRESS.md`, `REMAINING_TASKS.md`, `STRIPE-SETUP.md`, `V3-LAUNCH.md`, `DEPLOYMENT_GUIDE.md`); updated `docs/{OPERATIONS,STATUS,HANDOFF}.md`.
- **CRITICAL visual discovery:** Did **not** embed raw `32-0.webp`/`48-0.webp` into `nevared-32.pdf`/`nevared-48.pdf` because all 6 raw kiosk WebPs (`store/media/{32,48}-{0,1,card}.webp`) visibly contain `"BAJIE CHARGING"` supplier branding (`48-*` also shows `"Baoan Airport Cabinet No. 1"` and `"0.75€/30 mins"`) underneath the HTML SVG overlays. Flagged for owner approval to bake clean NevaRed renders.
- **Verification (Node `v24.24.0` local runtime):**
  - `node tools/verify.mjs` (full clean build + `tools/check.mjs` + 60/60 unit tests + Playwright Chrome `320/390/768/1440`, `axe`, `plans`, `practice`, `orders`, `measure`, `studio` 3D/HD video): **PASSED** (`0` failures, `axe violations []`).
  - `CF_PAGES_BRANCH=production node tools/verify.mjs --build-only`: **PASSED** (`_routes.json`: 1 include, 58 excludes, keeps `rental-*.mp4` and retired 4-bay paths routed).
  - `node tools/audit.mjs`: **PASSED** (286 files, 0 secret/allowlist errors).
  - `node tools/domain-check.mjs` & `node tools/dns-check.mjs`: **PASSED** live against `https://nevared.com` after enabling `ssl: "strict"` and `early_hints: "on"`.
  - Note: macOS iCloud Desktop sync can create `* 2.*` conflict copies inside `dist/` between rapid back-to-back local builds; always `rm -rf dist` first when rebuilding locally.
  - Real Stripe account audit & live Turnstile check on `main.nevared.pages.dev` / `v3.nevared.pages.dev`: **Still pending**.

---

## 2026-12-21 · Google Antigravity · Audit, Cloudflare Fixes, Shared Docs & Hardening

- **Branch:** `feat/audit-hardening-and-docs` (created from `origin/main` @ `dd8a2b6`, inside `.local/worktrees/audit-hardening`)
- **Desktop checkout:** Left untouched on diverged `v3` (`3769dd2` + uncommitted work); full non-destructive backup saved to `.local/backups/v3-wip-2026-12-21/` (`v3-head.bundle`, `working-tree.patch`, `status.txt`, `untracked/`).
- **Live Cloudflare changes executed (read-only audit → approved reversible fixes):**
  1. `email_obfuscation` → `off` (verified live: `mailto:cristian@nevared.com` clean, `__cf_email__` gone)
  2. `min_tls_version` → `1.2`
  3. `security_header.strict_transport_security` → `enabled: true, max_age: 31536000, include_subdomains: false, preload: false, nosniff: true` (verified live header present)
  4. `purge_cache` → `purge_everything: true` (verified live: stale `X-Robots-Tag: noindex, nofollow` gone from `/type.woff2`, `/studio/8-hero-1200.avif`, `/studio/rental-1320.mp4`, `/downloads/venue-guide.pdf`, `/media/32-0.webp`, `/media/mark.png`)
  5. RUM site `f008e4d0...` ruleset disabled (`enabled: false`) + cache purged — verified live: `beacon.min.js` **gone** from HTML.
  6. Backed up `nevared-preview.pages.dev` (12 files to `.local/backups/nevared-preview-2026-12-21/`) and deleted project (`HTTP 530`).
  7. Deleted `*.nevared.com → uixie.porkbun.com` wildcard DNS (`NXDOMAIN` verified; all 14 real DNS records intact) and upgraded HSTS to `include_subdomains: true`.
  8. Encrypted Production `ADMIN_DIGEST` as `secret_text`; added Preview `REVIEW_DIGEST` & `PREVIEW_ADMIN_DIGEST` as `secret_text`.
  9. Created free Turnstile managed widget (`0x4AAAAAAG7VrM6Yixc2FiBd`) and stored `TURNSTILE_SECRET` / `TURNSTILE_SITEKEY` / `TURNSTILE_HOSTNAMES` in Pages.
  10. Enabled free Zero Trust Access (`nevared.cloudflareaccess.com`) with One-Time PIN IdP protecting `/manage` and `/api/manage` (2 owner emails allowlisted; webhooks & cron bypass verified).
  11. Created 3 free Cloudflare alert policies (`workers_observability_issue_detected`, `universal_ssl_event_type`, `dos_attack_l7`) → `cristian@nevared.com`.
- **Code/doc changes:** `AGENTS.md`, `GEMINI.md`, `docs/*`, `public/_headers`, `commerce/{http,engine,email,providers,payments,insights}.js`, `store/{app,orders,manage}.js`, `store/pages.mjs`.
- **Branch consolidation:**
  - All `v3` WIP (including `operator/` Phase 3 prototype, `tools/recovery.mjs`, `tools/schedules.py`) preserved on `feat/operator-phase3` (and backed up in `.local/backups/v3-wip-2026-12-21/`).
  - Active Desktop checkout aligned onto `feat/audit-hardening-and-docs` (branched from `origin/main` @ `dd8a2b6`).
- **Verification:**
  - Live HTTP, authoritative DNS (`amber.ns.cloudflare.com`), Access redirects, API catalog/401 checks: **Run & passed**.
  - Python `tools/audit.mjs` parity check (allowlist + secret/PII regexes): **Run & passed (0 errors)**.
  - Apple JavaScriptCore (`jsc -m`) syntax parse on all modified JS/MJS files: **Run & passed (0 syntax errors)**.
  - `node export-public.mjs`, `node tools/check.mjs`, `node --test ...`, `node tools/verify.mjs`, `node tools/audit.mjs`, and live Turnstile end-to-end test: **Not run (Node 24 / pnpm not installed on default shell PATH on this Mac).**
- **Legacy v1 cleanup deferred:** `server.mjs`, `store.mjs`, `views.mjs`, `test.mjs` and unused `stripe`/`nodemailer` deps are retained temporarily because `tests/orders.mjs` & `tools/verify.mjs` import them and `pnpm-lock.yaml` must be regenerated with `pnpm` when removing deps from `package.json`.
- **Do NOT deploy to `production` until:** Node 24 + `pnpm` run `node tools/verify.mjs && node tools/audit.mjs` cleanly, Turnstile is verified on protected preview (`main.nevared.pages.dev`), and the owner explicitly approves promotion.

---

### Entry Template

```markdown
## YYYY-MM-DD · <Codex | Antigravity> · <Short Summary>
- **Branch / SHA:** `<branch>` @ `<sha>`
- **Changed:** `<files & why>`
- **Verification:** `<exact commands run and pass/fail, or Not run (reason)>`
- **Live vs Local:** `<what is only local vs on main vs on production>`
- **Blockers / Next step:** `<concrete handoff>`
```
