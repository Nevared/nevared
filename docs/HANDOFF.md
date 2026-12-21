# AI Agent Handoff Log

Newest entry at the top. Both **OpenAI Codex** and **Google Antigravity** must append an entry here after every significant session. **Never include secrets, tokens, or personal emails.**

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
