# NevaRed equipment sales

[Phase 1 preview and walkthrough](PHASE-1.md) · [Architecture](ARCHITECTURE.md) · [Consolidated roadmap](REMAINING_TASKS.md)

Use Practice NevaRed.command for an isolated checkout and refund exercise. The public store remains on the prior quote-only release. The production and rehearsal manager logins are independent.

---

# NevaRed V3

[Protected V3](https://v3.nevared.pages.dev/) · [Public site](https://nevared.com/) · [Owner guide](V3-LAUNCH.md) · [Progress](PROGRESS.md) · [Approvals](REMAINING_TASKS.md)

Double-click Preview NevaRed.command on the Mac or use Node 24, pnpm install --frozen-lockfile --ignore-scripts, node export-public.mjs and node tools/serve.mjs. Visit http://127.0.0.1:4533/ on that computer. Run node tools/verify.mjs with Chrome installed. The current source lives in store/, commerce/ and functions/. The examples below describe the earlier release.

---
# Historical v1 instructions

# NevaRed website development

Double-click **Preview NevaRed.command** in Finder. Leave the Terminal window open while reviewing. Open [the local preview](http://127.0.0.1:4519/) on this Mac. If another preview is already running, refresh after rebuilding. The launcher serves only the public output. It does not publish anything.

[Live website](https://nevared.com/) · [Preview new changes](https://main.nevared.pages.dev/) · [Production mirror](https://nevared.pages.dev/) · [Private GitHub project](https://github.com/Nevared/nevared) · [Original site](https://nevared.cristiancraft.chatgpt.site/) · [Progress](PROGRESS.md) · [Next tasks](REMAINING_TASKS.md) · [Deployment and recovery](DEPLOYMENT_GUIDE.md)

## Requesting edits

Open this folder in Codex and describe the change. For example, “Update the 8-slot product introduction, leave the prices alone, test it on mobile and show me a preview before publishing.” Give feedback until the preview looks right. Specify whether you approve saving to GitHub, staging, or releasing that version. Changes to the public domain require separate DNS review.

The main branch builds the preview automatically. Only approved releases go to the production branch. Both web links can be viewed on a phone. Keep private business files outside this project.

## What runs where

The storefront has six pages, a calculator, a shareable station planner and a future Marketplace page. No customer account, contact form, order submission or checkout appears on the public site. The local test server includes simulated preorder and quote requests. It must stay private. The archive includes all original published assets. No video was linked by the original storefront.

| Task | Command from this folder |
| --- | --- |
| Restore tools on a new computer with Node 24, pnpm and Chrome | `pnpm install --frozen-lockfile --ignore-scripts` |
| Build public output | `node export-public.mjs` |
| Open loopback server after a build | `node tools/serve.mjs` |
| Test the build and local checkout workflows | `node tools/verify.mjs` |
| Compare against the original | `node tools/parity.mjs` |
| Start the separate private test application | `node server.mjs` |

The private test site is at [port 4173](http://127.0.0.1:4173/). Use only fictional data. The [admin dashboard](http://127.0.0.1:4173/admin) uses a local key generated on first launch at .local/admin.key. Keep it private. With no Stripe credentials the server simulates payments. Email stays in a local outbox unless an isolated SMTP capture port is configured. Use test credentials only via the process environment. Never save them in tracked files.

For a rehearsal, create a future test batch with a cutoff, dispatch range, enabled compact products and quantities. Submit a sample request, approve a test rate through the dashboard, open the order, accept the terms and simulate payment. Review notifications, delays and refunds there. Leave the advertised batch disabled. Tests use temporary records.
