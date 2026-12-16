# NevaRed equipment checkout • Stripe acceptance record

December 15, 2026 · [Dashboard](https://dashboard.stripe.com/) · [Protected store](https://v3.nevared.pages.dev/) · [Preview manager](https://v3.nevared.pages.dev/manage/)

## Setup status

- V3 storefront and manager returned HTTP 200 after separate access checks. Preview is closed with February 2027 disabled. Production returned closed, with no dispatch window. Keep production unchanged.
- The deployed preview webhook rejected an unsigned POST with HTTP 401. This proves reachability and rejection only. A signed Stripe event and Dashboard delivery receipt are outstanding.
- Existing provider code builds single-payment USD card sessions with server-side prices, quantities and reviewed freight and tax. The reference and payment metadata identify the order. There is no subscription or rental fee. Only 4 and 8 are eligible station sizes. Inspect the actual hosted line items before accepting any test result.
- Stripe Dashboard identified NevaRed sandbox (NevaRed). Online payments selected. No banking, recurring payments, automatic tax or invoicing added. The setup guide showed email verification and Activate Payments as Not Started.
- Stripe Workbench confirmed **nevared-v3-sandbox** active for seven account snapshot events on API version 2026-11-18.endive. Cloudflare showed both variables encrypted in Preview with D1 bound to nevared-v3-staging. The sandbox has its own test key. No production settings changed.
- Local rehearsal results do not count toward the checklist below.

## Stripe sandbox only

1. Sign in to the intended NevaRed account and confirm the sandbox indicator. Use an isolated [sandbox](https://docs.stripe.com/sandboxes). Identity, banking, ownership declarations and agreements belong to the account owner. Avoid live activation.
2. In Workbench create a snapshot webhook destination for the account at `https://v3.nevared.pages.dev/api/webhook`. Select `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `refund.created`, `refund.updated` and `refund.failed`. Do not substitute a local listener secret.
3. Store the matching sandbox API credential in `STRIPE_KEY` and the destination signing secret in `WEBHOOK_SECRET` as encrypted Cloudflare Pages **Preview** secrets only. The current provider expects the standard test secret. Preview bindings can be shared by branches, so keep Git access restricted and use an isolated sandbox without live data. Never display credentials in chat, screenshots, build logs or the browser client. Redeploy V3 after configuring.
4. Configure only fictional February inventory and dispatch dates in the preview manager. Use test mode, preserve the production batch and never enable public payments. Use fictional US destinations, zero shipping and tax for the exact-price fixtures only. Do not interpret these test amounts as shipping or tax policy.
5. Confirm return to `/tracking/?result=return` and cancellation to `/tracking/`. A return URL alone cannot establish payment. Reconcile signed events and authenticated Stripe status with each matching order, then close preview payments and expire leftover sessions.

## Evidence required for completion

| Case | Expected result | Status |
| --- | --- | --- |
| One 8-slot | $849.00 USD, paid, visible in both dashboards | Pending |
| One 4-slot | $699.00 USD, paid, visible in both dashboards | Pending |
| One of each | $1,548.00 USD with quantities and no recurring billing | Pending |
| [Official test methods](https://docs.stripe.com/testing) | Successful and declined outcomes, no false confirmation | Pending |
| Cancel and expire | No charge, correct pending/resumable state until expired or explicitly cancelled, release once | Pending |
| Altered price and larger SKU | Server recomputes amount, quote-only models blocked | Pending |
| Signed event and duplicate resend | Successful delivery, one paid transition and one allocation | Pending |
| Full refund | Stripe confirms the full amount, manager and D1 reflect refunded state and one stock release | Pending |

Record only redacted references, amounts and statuses. Never record session URLs, client secrets, tracking keys or card data.

## Business review before future activation

[Stripe’s preorder guidance](https://support.stripe.com/questions/accepting-payments-for-pre-orders) discusses charging near shipment and delayed capture within authorization limits. It also describes custom flows, fulfillment limits and adequate refund funding. A February target does not establish approval for collecting the entire amount months ahead. Confirm the exact lead time, inventory, availability, refund policy and upfront model with Stripe before enabling live payment. Review [business restrictions](https://stripe.com/legal/restricted-businesses) and avoid any implied guaranteed income from equipment ownership.

The owner must verify the actual [account requirements](https://docs.stripe.com/get-started/account/activate), entity, representative, tax and payout details directly with Stripe. Check payments and payouts status, restrictions and any outstanding verification requests. [Initial payout timing](https://docs.stripe.com/payouts) is typically 7–14 days and can vary. Review any [reserve](https://support.stripe.com/questions/view-reserve-status-and-details-in-dashboard) in Balance. No NevaRed-specific payout date, reserve or approval has been confirmed. The equipment checkout is one-time only. No additional recurring service has been purchased.

Production remains independently gated by fulfillment, tax, refund and availability approval, working mail and automation, separate live credentials and explicit owner authorization. See [the activation runbook](V3-LAUNCH.md).
