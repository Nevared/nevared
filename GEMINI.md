# NevaRed — Google Antigravity Instructions (`GEMINI.md`)

This file is automatically read by **Google Antigravity**. **OpenAI Codex** reads [`AGENTS.md`](AGENTS.md). Both agents share the **exact same canonical documentation** in `docs/` so either AI can continue the other's work seamlessly without relying on prior conversations.

## 1. Mandatory Start-of-Session Checklist

1. Run `git status --short --branch`, `git branch -vv`, and `git log -n 10 --oneline`. Confirm you are on a clean feature/fix branch off `main` (never directly on `production`, and verify you are not mistakenly editing a stale `v3` checkout).
2. Read [`docs/HANDOFF.md`](docs/HANDOFF.md) and [`docs/STATUS.md`](docs/STATUS.md).
3. Read only the relevant shared doc(s) for the task:
   - Architecture & boundaries → [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
   - Pricing, tax, shipping, copy & legal rules → [`docs/BUSINESS-AND-PRICING.md`](docs/BUSINESS-AND-PRICING.md)
   - Stripe, Resend, Zoho & Cloudflare → [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md)
   - Build, test, release, rollback & recovery → [`docs/OPERATIONS.md`](docs/OPERATIONS.md)
   - Technical decisions & rationale → [`docs/DECISIONS.md`](docs/DECISIONS.md)
4. Read `pricing.json` and `store/tax.js` directly for any prices, bundle totals, or tax rates — never rely on memory or cached tables.

## 2. Non-Negotiable Rules (Identical to `AGENTS.md`)

- **Branch workflow:** Always edit on a descriptive branch off `main` (e.g., `agy/<topic>`, `codex/<topic>`, or `feat/<topic>`). Never commit directly to `production`, never force-push, and never discard uncommitted owner edits.
- **Explicit approval gates:** Never push to `origin/production`, deploy live, change DNS, modify live Stripe settings, send real emails, charge cards, spend money, or delete Cloudflare resources without explicit owner approval for that exact action.
- **Preserve the architecture:** Zero-framework static build (`store/` → `export-public.mjs` → `dist/`) + Cloudflare Pages Functions (`functions/_middleware.js` → `commerce/`) + D1 (`DB`). Do not add React/Next.js, duplicate catalogs, duplicate order models, or third-party ad trackers.
- **Never hand-edit `dist/`** — regenerate via `node export-public.mjs`.
- **Zero secrets & privacy:** Never commit or write API keys, webhook secrets, passwords, tracking tokens, customer emails, supplier names, wholesale costs, local absolute home paths, or personal email addresses in Git, `docs/`, or `dist/`. Document environment variable **names** only.
- **Brand, SEO & claims integrity:** Preserve black background, green CTAs, existing logo, responsive layout, accessibility, and `prefers-reduced-motion`. Never fabricate locations, stock, deadlines, discounts, earnings promises, testimonials, or certifications. Keep the `google-site-verification` meta tag on `index.html`.
- **Honest verification:** Never claim something works unless actually verified. Mark unavailable tools (e.g., `node`, `pnpm`, `wrangler`, Chrome) as *Not run (tool unavailable)*.

## 3. Standard Commands (Node 24 + pnpm)

```sh
pnpm install --frozen-lockfile --ignore-scripts
node export-public.mjs
node tools/check.mjs
node --test tests/commerce.mjs tests/film.mjs tests/activation.mjs
node tools/verify.mjs
node tools/audit.mjs
node tools/serve.mjs
```

## 4. Antigravity-Specific Notes

- When using Cloudflare or Stripe MCP servers, default to **read-only** inspection until the owner approves specific mutations. Before mutating Stripe, verify `list_available_accounts_or_orgs` points to the intended account and `livemode`.
- Remember `tools/audit.mjs` enforces an allowlist on `.pdf` files and rejects absolute home-directory paths, personal email patterns, and secret-key patterns across tracked files — keep all docs and artifacts compliant.

## 5. Mandatory End-of-Session Handoff

Update [`docs/HANDOFF.md`](docs/HANDOFF.md) (and [`docs/STATUS.md`](docs/STATUS.md) / [`docs/DECISIONS.md`](docs/DECISIONS.md) as needed) at the end of any meaningful task so Codex can pick up immediately with: date, agent name, branch & commit SHA, files changed, verification run + results, unverified items, and next step.
