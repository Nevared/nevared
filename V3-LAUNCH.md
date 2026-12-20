# NevaRed V3 • Owner’s launch guide

**Public manual quotes only since December 15, 2026.** [Cloudflare preview](https://v3.nevared.pages.dev/) · [Private source](https://github.com/Nevared/nevared/tree/v3) · [Existing public site](https://nevared.com/)

## Current public operation

Use [the public manager](https://nevared.com/manage/) and the private production-manager.txt file in .local/v3/ on the business Mac. Check Requests and use Customer update to post replies. The buyer needs their tracking key. Automatic transactional emails are active. Live payments remain off. Production D1 is already bound separately as nevared-v3-production. The configuration and activation steps below are for future authorized changes or recovery.

## Review staging on the Mac or phone

Open `.local/v3/Open NevaRed V3.html` in a browser on the business Mac. For a phone, open the Cloudflare preview in Safari or Chrome and paste the contents of `.local/v3/review.txt` privately. Access lasts eight hours. Anyone with that file can enter staging. Never share the shortcut, manager key or review files publicly. Use fictional data with example.invalid addresses except for authorized delivery tests to the configured owner inbox. Order tracking uses a separate per-request key. Save it and clear the session on shared devices.

After unlocking, open [/manage/](https://v3.nevared.pages.dev/manage/) and use `.local/v3/manager.txt`. The operator demo at [/demo/](https://v3.nevared.pages.dev/demo/) uses simulated data and cannot manage orders. The Mac launcher serves the same build at http://127.0.0.1:4533/ with a separate local SQLite database. Never expose the Mac server.

## How a sale works

1. A guest requests a quote directly or builds a cart. Collect the postal code first. The guest can then add a full address in private tracking. Exact freight and quote approval require that address. No money changes hands. The tracking key is unique to that record. Use Requests and Customers to review inquiries and post updates. Replies are visible in tracking even while mail is disabled.
2. Verify the kit, documentation, written warranty, battery shipping, stock, delivery destination and tax. Record the approved kit and terms in the quote. Review any address change as a new request. Enter verified freight and tax **in cents**. These amounts require manual review. The site has no automated tax or carrier service. Free ground requires an approved exact lane and separate approval in pricing.json.
3. In Batches, select or add a month, enter confirmed quantities, cutoff and dispatch dates, and enable it for quotes. Cutoff and delay consent deadlines are exclusive at 00:00 UTC. Dispatch end is inclusive. February 2027 is only a target. Keep capacity at zero until the equipment is allocated. Set accessory unit prices in cents and separate inventory only for approved SKUs. A price of zero disables payment for that item. Quote only for 12–48 slots and custom configurations. Destinations outside the contiguous states and DC require separate handling.
4. Approve the total. The buyer reviews fees, final terms, total and dispatch window before Stripe. Stock is reserved atomically at checkout. A one-hour Checkout Session handles the card. A successful browser return alone never marks an order paid. Check the processor ID, amount, currency and status in both systems before releasing equipment.
5. Record the carrier and tracking number during the confirmed window. Before a delay, propose a new dispatch deadline and a consent deadline no later than the original end. Monitor inbox delivery, replies and deadlines. If consent fails, cancel and refund. The reconciliation job also requests a refund on timeout. Check processor completion. A failed refund needs manual investigation. Shipped returns, partial refunds, disputes and external adjustments need human handling. Do not issue a second refund while one is pending.
6. Load older records before exporting. The CSV covers loaded rows with UTC epoch milliseconds, amounts in cents and processor IDs. Keep it private. Sign out. Reconcile sales, refunds, taxes and payouts against Stripe independently.

## Environments and secrets

Pages project `nevared` builds `production` for the public site. Branch `v3` has a protected preview. All preview branches in this project can share bindings. Keep push access restricted. Never place customer data, live credentials or the production database in Preview. Preview D1 binding `DB` points to `nevared-v3-staging`. The app creates its tables on first use. Production uses the separate `nevared-v3-production` binding as `DB`. Never copy the staging database to production.

In Cloudflare → Workers & Pages → nevared → Settings, select the intended environment before editing Bindings or Variables and Secrets. Store sensitive values as encrypted secrets. Redeploy that environment after changes. Do not put values in Git, chat, screenshots, shell history, browser URLs or analytics. Select the correct account and keep MFA enabled.

To generate an independent 48-character key and its SHA-256 verifier on a trusted Mac, run this once per role with a different filename. Store the private file in a password manager. Only the printed digest belongs in Pages.

```sh
mkdir -p .local/v3
node --input-type=module -e 'import {random,hash} from "./commerce/providers.js";import fs from "node:fs";const k=random();fs.writeFileSync(process.argv[1],k,{mode:0o600,flag:"wx"});console.log(await hash(k))' .local/v3/NEW-ROLE.key
```

Use `REVIEW_DIGEST` and `PREVIEW_ADMIN_DIGEST` to override staging verifiers. Production requires its own `ADMIN_DIGEST` and `STAGE=production` on https://nevared.com. The production alias on pages.dev is denied in this mode. Keep `PAYMENTS_APPROVED` and `AUTOMATION_READY` unset initially. For a single operator, the manager key grants all manager capabilities. Restrict access further with an identity and MFA layer before broader staff access. Protect both /manage/ and /api/manage without intercepting webhooks. Rotate keys on exposure, retire old preview deployments with obsolete verifiers and revoke access to old builds.

## Connect Stripe safely

[December 16 sandbox evidence and remaining live requirements](STRIPE-SETUP.md). The preview destination and secrets are configured. Do not duplicate them.

1. Select the NevaRed sandbox in [Stripe Dashboard](https://dashboard.stripe.com/). Live activation is a separate owner step. Confirm payout ownership, tax and support details, statement descriptor and approval of the preorder model before live use. In Developers → API keys, store the test secret in **Preview** as `STRIPE_KEY`. No publishable key is needed for the hosted redirect.
2. In Workbench → Webhooks, create a snapshot event destination for this account at `https://v3.nevared.pages.dev/api/webhook`. Select `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `refund.created`, `refund.updated` and `refund.failed`. Save the endpoint signing secret separately as `WEBHOOK_SECRET`. Use its actual secret, not a local CLI signing secret. Redeploy, confirm the endpoint receives signed events and unauthorized posts are rejected.
3. In the protected manager use test mode. Create a small fictional batch and quote, then use [Stripe test methods](https://docs.stripe.com/testing) for success, decline and authentication. Verify cancellation, expiration, duplicate delivery, amount mismatch, two buyers competing for one unit, missing webhooks, failed mail, delay consent, refund and reconciliation. Inspect Stripe Events and the D1 order before marking each passed. Close test mode. Do not mix test and live data.
4. Only after approval, configure independent live credentials and an independent live endpoint `https://nevared.com/api/webhook` in Production. Keep payments closed through deployment. Never use live cards for sandbox tests. A controlled production payment requires a separately authorized genuine purchase with agreed amount and refund handling.
5. For that specific purchase only, set `CONTROLLED_ORDER` to the exact request ID, `CONTROLLED_EMAIL` to its lower-case email and `PAYMENTS_APPROVED=controlled`. Confirm the scheduler, mail and all business gates first. Set `AUTOMATION_READY=yes` only after monitoring works. Redeploy and choose controlled mode in the manager. Verify the allowlist excludes other buyers. Close mode and reconcile settlement, fulfillment or the authorized refund.
6. Obtain express launch approval tied to the revision, products, dates, quantities and policies. Remove controlled values, set `PAYMENTS_APPROVED=open`, redeploy and switch the manager from closed to open. Only approved quotes for eligible carts can be paid. Public marketing and indexing require separate authorization.

See [Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/create), [fulfillment](https://docs.stripe.com/checkout/fulfillment), [signatures](https://docs.stripe.com/webhooks/signature), [idempotency](https://docs.stripe.com/api/idempotent_requests) and [refunds](https://docs.stripe.com/refunds).

## Transactional mail

[Delivery evidence, configuration, safe retries and rollback](TRANSACTIONAL-EMAIL.md). The production and preview Resend senders have separate credentials. Zoho continues to handle replies.

## Reconciliation, backup and recovery

Prepare a separate job key for each environment. Put its digest in `JOB_DIGEST` on Pages. Use the original key as the private Worker secret `JOB_KEY`. The optional scheduled Worker in ops/ calls the matching maintenance endpoint every five minutes. After approval, from ops/ use Wrangler with the correct Cloudflare account and set `wrangler secret put JOB_KEY` then `wrangler deploy` for staging. Repeat with `--env production` only for an approved production setup. If the initial Worker needs creating first, deploy it with triggers disabled, set the secret and then enable triggers. Verify invocations, failed-job alerts and manual Reconcile & retry. The Phase 1 branch checks up to two orders per run. This version checks up to two. Monitor backlog and capacity against actual volume. Manual supervision remains necessary.

Before taking money, confirm [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) is available, record a restore point and test recovery in a separate database. Free retention is seven days. Schedule encrypted off-account exports with restricted access and an approved retention policy. Example from a private encrypted directory outside Git, after verifying the database name and account, `wrangler d1 export NAME --remote --output BACKUP.sql`. Restore into an isolated empty database using `wrangler d1 execute RESTORE_NAME --remote --file BACKUP.sql`. Verify settings, order counts, committed stock, events and outbox against Stripe before enabling writes. Do not replay already-sent email or refunds. No production backup schedule or restore drill has been activated.

**Emergency stop.** In the manager click Pause payments, confirm closed and reconcile repeatedly. The first pass checks up to two pending sessions in this release. Review remaining open sessions in Stripe, expire them and check for payment races. Clear the production approval variable and redeploy if needed. Keep webhook processing, refunds, support and dispatch obligations running. Reconcile any creating or refund-review records against the processor before adjusting inventory. Avoid retrying a session with uncertain status after the idempotency window.

**Release.** Follow DEPLOYMENT_GUIDE.md. Merge only the reviewed revision into main, verify the protected main preview, record the exact SHA and obtain release approval. Run `node tools/release.mjs --check FULL_SHA` and then only after approval `node tools/release.mjs --publish-approved FULL_SHA`. Confirm Pages build, production HTTPS, header and file checks, DNS baseline, mobile and manager access, closed mode and an authorized inquiry. No DNS changes are needed.

**Rollback.** Close checkout first. Record current deployment, D1 bookmark and Stripe state. In Pages → Deployments choose the last known good production deployment and Rollback. The original fallback is `195a3c0d` at tag `pre-v3-live`, commit `124f94d`. That version has no order API. If paid orders exist, prefer a compatible closed V3 build, maintain reconciliation and support, and arrange webhook redelivery if necessary. Restore code through a reviewed revert on main, never force-push. Code rollback does not roll back D1 or undo payments. Restore data only for a verified incident after preserving current records. Rerun HTTPS, redirect, security and order checks.

## Cost model

At low traffic, incremental hosting can remain **$0/month** within [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 limits](https://developers.cloudflare.com/d1/platform/pricing/). Functions share the 100,000 daily request limit, including protected assets routed through middleware. Free D1 includes 5 million rows read and 100,000 written per day and 5 GB total. Monitor CPU, request and storage limits. Workers Paid starts at $5/month plus potential usage. No upgrade authorized.

[Stripe US standard pricing](https://stripe.com/pricing) illustrates 2.9% + $0.30 per successful domestic online card payment. A $699 order costs about $20.57 and $849 about $24.92 before additional charges, freight and tax. Check negotiated rates and refund, dispute, international and optional tax costs. For rentals the preview applies 30% on NevaRed 8 Starter and 10% on Standard or other models. The processing charge is separate. The illustrative US domestic Terminal rate is 2.7% plus $0.05 per successful transaction. Verify actual account and unattended reader eligibility. Hardware purchases carry no rental commission. [Resend Free](https://resend.com/pricing) covers 100 messages daily and 3,000 monthly. Existing domain, mailbox, off-site backup, freight, tax advice and hardware costs are excluded. No purchase, ads or new recurring charge was made.
