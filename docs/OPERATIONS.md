# NevaRed Operations & Runbook

## Local Setup & Verification (Node 24 + pnpm)

On this Mac, if `node` is not on default `PATH`, Codex's bundled Node `v24.24.0` runtime is at `"$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"`:

```sh
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
pnpm install --frozen-lockfile --ignore-scripts
node export-public.mjs
node tools/check.mjs
node --test tests/commerce.mjs tests/film.mjs tests/activation.mjs
node tools/verify.mjs          # Includes Playwright Chrome checks
node tools/audit.mjs           # File allowlist + secret-pattern audit
node tools/serve.mjs           # Local preview on http://127.0.0.1:4533/
```

For isolated checkout/refund rehearsal without Stripe or Resend credentials, use `Practice NevaRed.command` (once merged from `v3`) or `pnpm practice`.

## Git & Release Workflow

1. Start from latest `origin/main` on a feature/fix branch (`codex/...`, `agy/...`, `feat/...`, `fix/...`).
2. Run `node tools/verify.mjs` and `node tools/audit.mjs` before opening review.
3. Update `docs/HANDOFF.md` (and `docs/STATUS.md` if gates/issues changed).
4. After explicit owner review & approval, merge into `main`, verify protected `https://main.nevared.pages.dev/`, record the full SHA, and run:
   ```sh
   node tools/release.mjs --check FULL_SHA
   node tools/release.mjs --publish-approved FULL_SHA   # ONLY after explicit release approval
   ```
5. **Post-release checks:**
   - **Always purge Cloudflare cache** (or purge changed/asset paths) whenever `X-Robots-Tag`, `_headers`, or static assets change — unchanged files keep old edge-cached headers on `304 REVALIDATED`!
   - Run `node tools/domain-check.mjs`, `node tools/dns-check.mjs`, `node tools/remote-check.mjs https://nevared.com`, and `curl -I` on key HTML + static assets (`/type.woff2`, `/studio/8-hero-1200.avif`, `/downloads/venue-guide.pdf`) verifying no stale `X-Robots-Tag: noindex`.
   - Confirm `POST https://nevared.com/api/catalog` returns expected `mode` and `batches`.
   - Inspect `POST /api/webhook`, `/api/maintenance`, `/api/manage` return `401` when unauthenticated.

## Emergency Stop & Rollback

1. Open `https://nevared.com/manage/` → click **Pause payments** (sets DB `mode = "closed"`).
2. Click **Reconcile & retry** repeatedly (each sweep checks up to 5 active orders) and inspect open Checkout Sessions in Stripe Dashboard.
3. Keep webhook endpoint and maintenance Worker running so paid orders, refunds, and disputes continue reconciling.
4. Roll back code via Cloudflare Pages Deployments (or reviewed `git revert` on `main` → `production`). Note: **code rollback does not roll back D1 state or undo payments.**

## D1 Backup & Restore Drill

Verify account & DB name (`nevared-v3-production`) before running:

```sh
wrangler d1 export nevared-v3-production --remote --output <private-dir>/backup.sql
# Local isolated restore verification (zero cloud mutations):
node --input-type=module -e 'import { DatabaseSync } from "node:sqlite"; import { readFileSync } from "node:fs"; const db = new DatabaseSync(":memory:"); db.exec(readFileSync("<private-dir>/backup.sql", "utf8"));'
# Or isolated empty remote D1 restore:
wrangler d1 execute <isolated-empty-restore-db> --remote --file <private-dir>/backup.sql
```

Never restore staging into production, never replay already-sent emails or refunds, and never store SQL backups inside Git. Free D1 Time Travel retention is 7 days.

## Production-Only Static Bypass (`_routes.json`)

`export-public.mjs` emits `dist/_routes.json` **only** when `CF_PAGES_BRANCH === "production"`. This preserves the `__Host-review` password gate and `X-Robots-Tag: noindex, nofollow` across all files on `.pages.dev` preview hosts, keeps `/studio/rental-*.mp4` routed through `filmResponse()` (HTTP Range seeking), and keeps retired 4-bay paths routed through `retiredPath()`.
