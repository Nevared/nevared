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
- **Code/doc changes:** See commits on `feat/audit-hardening-and-docs` (`AGENTS.md`, `GEMINI.md`, `docs/*`, `commerce/*`, `store/*`, `tests/*`).
- **Verification:**
  - Live HTTP checks (headers, HSTS, `X-Robots-Tag` removed on assets, email obfuscation off, `beacon.min.js` removed, `/api/catalog` open, unauthorized 401 checks): **Run & passed**.
  - Python `tools/audit.mjs` parity check (283 files, allowlist + secret/PII regexes): **Run & passed (0 errors)** (caught & fixed literal home-path mention in `GEMINI.md`).
  - Apple JavaScriptCore (`jsc -m`) syntax parse on all 8 modified JS/MJS files: **Run & passed (0 syntax errors)**.
  - `node export-public.mjs`, `node tools/check.mjs`, `node --test ...`, `node tools/verify.mjs`, `node tools/audit.mjs`: **Not run (Node/pnpm not installed on default shell PATH on this Mac).** Must be run with Node 24 before merging to `main` or promoting to `production`.
- **Do NOT deploy yet until:**
  1. Node 24 test suite + `tools/verify.mjs` + `tools/audit.mjs` pass on this branch.
  2. Owner confirms legal entity/address details, Turnstile/Access setup, `ADMIN_DIGEST` re-encryption, legacy `nevared-preview` deletion, wildcard DNS cleanup, and Desktop branch alignment.
- **Recommended next step:** Install Node 24 on PATH, run `node tools/verify.mjs && node tools/audit.mjs` on `feat/audit-hardening-and-docs`, address any test failure, merge to `main`, and verify `https://main.nevared.pages.dev/`.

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
