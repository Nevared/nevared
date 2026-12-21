# NevaRed — Codex Agent Instructions (`AGENTS.md`)

This file is automatically read by **OpenAI Codex**. **Google Antigravity** reads [`GEMINI.md`](GEMINI.md). Both agents share the **exact same canonical documentation** in `docs/` so either AI can continue the other's work without relying on prior chat history.

## 1. Mandatory Start-of-Session Checklist

1. Run `git status --short --branch`, `git branch -vv`, and `git log -n 10 --oneline`. Confirm you are on the intended branch off `main` (not `production` and not a stale `v3` checkout).
2. Read [`docs/HANDOFF.md`](docs/HANDOFF.md) (latest state, commit SHA, tests run, next steps) and [`docs/STATUS.md`](docs/STATUS.md) (known issues & open gates).
3. Read only the relevant doc(s) for your task:
   - Architecture & boundaries → [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
   - Pricing, tax, shipping, copy & legal rules → [`docs/BUSINESS-AND-PRICING.md`](docs/BUSINESS-AND-PRICING.md)
   - Stripe, Resend, Zoho & Cloudflare → [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md)
   - Build, test, release, rollback & recovery → [`docs/OPERATIONS.md`](docs/OPERATIONS.md)
   - Why existing systems were built this way → [`docs/DECISIONS.md`](docs/DECISIONS.md)
4. Treat `pricing.json` and `store/tax.js` as the **only** source of truth for numbers. Never duplicate mutable price tables in agent instruction files.

## 2. Non-Negotiable Rules (Both AIs)

- **Branch workflow:** Work on a descriptive feature/fix branch off `main` (e.g., `codex/<topic>`, `agy/<topic>`, or `feat/<topic>`). Never commit directly to `production`, never force-push, never discard uncommitted owner work.
- **Authorization gates:** An edit or audit request never authorizes deploying to `production`, pushing to `origin/production`, changing DNS, enabling/modifying live Stripe settings, sending outbound emails, charging cards, spending money, or deleting Cloudflare resources.
- **Preserve existing architecture:** Keep the zero-framework static build (`store/` → `export-public.mjs` → `dist/`), Cloudflare Pages Functions (`functions/_middleware.js` → `commerce/`), and D1 (`DB`). Do not introduce a second catalog, second order model, React/Next.js rewrite, or third-party ad trackers.
- **Never hand-edit `dist/`** — always regenerate via `node export-public.mjs`.
- **Never expose secrets or private records:** Zero API keys, webhook secrets, passwords, tracking tokens, customer emails, supplier identities, wholesale costs, local absolute home paths, or personal email addresses in Git, `docs/`, or `dist/`. Only list environment variable **names**.
- **Copy & claims discipline:** Preserve the black background, green primary actions, existing logo, responsive design, accessibility, and `prefers-reduced-motion` support. Never invent locations, stock counts, deadlines, discounts, revenue guarantees, certifications, or testimonials. Keep the `google-site-verification` meta tag on `index.html`.
- **Single-merchant scope:** Current backend is single-merchant (`ADMIN_DIGEST`). Do not repurpose guest or manager keys for future multi-tenant Operator access.
- **Verification honesty:** Never claim a test passed unless you actually ran it. If a tool (`node`, `pnpm`, `wrangler`, Chrome) is unavailable, record it explicitly as *Not run (tool unavailable)*.

## 3. Standard Commands (Node 24 + pnpm)

```sh
pnpm install --frozen-lockfile --ignore-scripts
node export-public.mjs          # Build dist/
node tools/check.mjs            # Public allowlist, links, pricing, SEO & secret checks
node --test tests/commerce.mjs tests/film.mjs tests/activation.mjs
node tools/verify.mjs           # Full build + unit + Playwright browser suite
node tools/audit.mjs            # Tracked-file allowlist & secret-pattern audit
node tools/serve.mjs            # Local review preview (port 4533)
```

## 4. Mandatory End-of-Session Handoff

After any significant change, update [`docs/HANDOFF.md`](docs/HANDOFF.md) (and [`docs/STATUS.md`](docs/STATUS.md) / [`docs/DECISIONS.md`](docs/DECISIONS.md) if behavior or architecture changed) with: date, agent name, branch & commit SHA, files touched, exact verification commands run & actual results, unverified items, and recommended next step.

## 5. Historical Files

Legacy root docs (`README.md`, `PROGRESS.md`, `REMAINING_TASKS.md`, `STRIPE-SETUP.md`, `V3-LAUNCH.md`, `DEPLOYMENT_GUIDE.md`) retain historical evidence and release logs. If anything conflicts between a legacy doc and `docs/` + live code, **`docs/` + the actual source on `main` win**.
