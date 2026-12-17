# NevaRed equipment payments

December 16, 2026 (US Eastern) · [Stripe test payments](https://dashboard.stripe.com/test/payments) · [Preview manager](https://v3.nevared.pages.dev/manage/) · [Launch runbook](V3-LAUNCH.md)

**Stripe-hosted sandbox payments passed. Live checkout remains disabled.** The NevaRed account and its separate sandbox exist. Stripe's setup guide still marked email verification and Activate Payments as not started. There is no evidence of live approval, payout eligibility or account-specific preorder clearance. No money moved. No paid service, subscription, automatic tax, banking or rental payment product was added.

## Website deployment

The payment integration was deployed in closed mode to [nevared.com](https://nevared.com/) at commit `73b7c94`. Production uses separate data and has no sandbox secrets. No live destination was connected. [Release verification](PROGRESS.md) covers the public API and browser checks.

## Evidence from Stripe and NevaRed

The records below use the last five characters of the order reference. The amounts exclude freight and tax for these fictional tests only. The February 15–28 dispatch window and January 20 cutoff were fixtures, not commitments. Stripe used its [official test payment methods](https://docs.stripe.com/testing) on checkout.stripe.com. The customer tracking page, Stripe Dashboard, staging manager and D1-backed management API were checked.

| Test | Verified result |
| --- | --- |
| 155D5 · NevaRed 8 | $849 USD succeeded, then Stripe showed Refunded for the full amount. Manager and customer tracking showed the refund. D1 recorded one confirmation, one refund and one eight-slot release. |
| 5E613 · NevaRed 4 | $699 USD succeeded. Keep order preserved paid status. Confirm $699 refund completed in the browser. Stripe, customer tracking and the D1 manager API verified the full refund. |
| 19ECC · one of each | Separate $699 and $849 line items. $1,548 USD succeeded. One confirmation, one allocation of each SKU after manually resending the completion event. |
| C2D71 · decline | Stripe showed Failed for $699 and displayed the decline. No paid transition. Expiring the unpaid session restored the hold. |
| 27CCE · back link | Stripe returned to /tracking/ without the success query. The $849 order remained unpaid and resumable. Explicit cancellation expired the session and released its hold. |
| Tampering and duplicate requests | One-cent totals, EUR and a substituted cart did not change server-calculated USD amounts. Repeat checkout on an accepted quote returned HTTP 409. The 12-slot order 8F875 was blocked from checkout and then cancelled. |
| Redirect and confirmation | All three successful hosted payments returned to /tracking/?result=return and showed Payment confirmed. The server verifies a signed event or authenticated session before confirming any payment. |
| Signed event delivery | Stripe recorded ten HTTP 200 deliveries. Three completions, one manual redelivery for 19ECC, two expirations and two pairs of refund.created and refund.updated. An unsigned request returned 401. |
| Earlier failed attempt 7C13F | The original request failed before a session was created. After expiry and a complete Stripe list lookup, the sandbox hold was released. No payment or refund was recorded. |

Chrome stalled at the customer refund confirmation dialog. After verifying the order was still paid with no refund pending, the same authenticated customer cancellation endpoint was called directly for the test order. A separate tracking page verified the result. The revised tracking page now shows the exact amount inline and defaults to Keep order. The $699 test verified this path from start to finish through the browser.

At close, both public and preview modes were closed. The preview batch was disabled. The mixed cart remains paid in the sandbox for inspection, with exactly one unit of each size allocated in staging only. No open or creating test session remains. No fulfillment, transactional email or payout was tested.

## Configuration and repeat tests

- Cloudflare Pages project nevared uses encrypted STRIPE_KEY and WEBHOOK_SECRET values in **Preview** with nevared-v3-staging. Keep preview builds restricted to trusted code. No Stripe credentials were added to Production or the repository. Rotate keys in Stripe and replace the encrypted values in Cloudflare if needed, then redeploy V3.
- Workbench destination **nevared-v3-sandbox** is active for account snapshots at https://v3.nevared.pages.dev/api/webhook. Its seven event types are checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, refund.created, refund.updated and refund.failed.
- Stripe API and webhook version 2026-11-18.endive. The integration creates one-time USD sessions from server prices using allowed_payment_method_types for cards. Stripe may surface wallets and Link options. No recurring equipment billing or software fees are created. The sandbox has the V3 icon and colors. These were saved after the checkout tests.
- V3 sends explicitly encoded form requests and rejects redirects without forwarding credentials, including on [older Workers compatibility dates](https://developers.cloudflare.com/workers/runtime-apis/request/). Only authenticated preview managers receive fixed error categories. A stale test hold can be released only after the expiry margin and a complete session lookup. Incomplete or ambiguous results require review. Live holds still require reconciliation.
- To retest, confirm Sandbox and staging D1, use fictional data, create an isolated test batch with adequate capacity for existing allocations, choose test mode and approve a quote. Inspect Transactions, Workbench deliveries, tracking and manager history. Close test mode, expire any open sessions and disable the test batch. Keep credentials, session links and tracking codes out of tickets and commits.

## Live activation remains blocked

1. The owner must verify the email and complete [Stripe activation](https://docs.stripe.com/get-started/account/activate) directly, including any requested legal entity, representative, ownership, identity, tax, bank, public support and statement descriptor details. Review and accept any agreements personally. Check the actual payments and payouts status, account notices and [restricted businesses](https://stripe.com/legal/restricted-businesses). No live settings were changed.
2. [Stripe's preorder guidance](https://support.stripe.com/questions/accepting-payments-for-pre-orders) describes saving a payment method for later, manual capture during a valid authorization window, and custom flows. NevaRed intends to charge the full amount before fulfillment. Confirm the actual lead time, supply, refund funding and terms with Stripe before using that arrangement. A test payment does not establish underwriting approval. [Initial payouts](https://docs.stripe.com/payouts) typically take 7–14 days and may take longer. Check Balance for any [account reserve](https://support.stripe.com/questions/view-reserve-status-and-details-in-dashboard). The exact payout schedule, reserve and restrictions for NevaRed remain unknown.
3. Obtain owner approval for stock, shipping dates, costs, taxes, cancellation and refund terms. Verify notifications, scheduled reconciliation and recovery procedures. Clear staging test messages from any future delivery workflow. Keep the existing production and staging databases separate.
4. Only after explicit live authorization, use separate production credentials and a separate live snapshot destination for https://nevared.com/api/webhook. Follow V3-LAUNCH.md for the production approval variables, controlled order and emergency pause. Never reuse sandbox keys or give a staging deployment live credentials.
5. No additional recurring costs were incurred. Live processing fees depend on the account and payment method. See [Stripe pricing](https://stripe.com/pricing).
