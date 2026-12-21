# NevaRed equipment payments

December 20, 2026 (US Eastern) · [Stripe test payments](https://dashboard.stripe.com/test/payments) · [Preview manager](https://v3.nevared.pages.dev/manage/) · [Launch runbook](V3-LAUNCH.md)

**Eligible NevaRed 8 orders proceed directly to Stripe, including Florida. The checkout calculates Florida tax locally.** The activation form is complete. On December 20 the representative and website checks initially showed in review. The subsequent [Stripe account status](https://dashboard.stripe.com/settings/account/status) showed no active tasks, Payments and Payouts active, and Cartes Bancaires paused. After the owner linked a bank, the default USD row showed a masked payout destination. Stripe listed Payments and Payouts as active with no outstanding tasks. No funds were moved and no real payment or payout has been tested. Radar Lite is included. Automated tax and climate contributions are off.

## Buy Now operations

Live release e9a0b25 includes the e69b73d checkout and reporting changes. The live Stripe destination now has eleven events, retaining the existing checkout and refund events and adding charge.dispute.created, charge.dispute.updated, charge.dispute.closed and payment_intent.payment_failed. Open the Activity tab in the manager for aggregate stats and job health. Reports use order creation date, USD amounts and the last 30 UTC dates. Payment and dispute alerts never substitute for reconciliation in Stripe. Owner alerts use the business contact inbox. Escalate missing alerts and bounces separately.

## Activation check on December 20

- The owner confirmed made-to-order availability for NevaRed 8. Production `32d2bb9` introduced made-to-order quotes with up to two calendar months from payment to dispatch, plus transit. No fixed capacity or cutoff applies to this option. Subsequent release `20d2e92` adds direct checkout and free ground shipping. Stripe Tax remains off. Florida is the only tax collection state the owner identified. Review other [state thresholds](https://www.streamlinedsalestax.org/for-businesses/remote-seller-faqs/remote-seller-state-guidance) as the business expands. Update the tax review rules, customer notices and tests before extending collection.
- Created the initially disabled live endpoint `nevared-live-checkout` at `https://nevared.com/api/webhook`. It uses the account's own snapshot events, API version `2026-11-18.endive` and the seven event types listed below. No sandbox data was copied. Stored its signing secret in Cloudflare Pages Production as an encrypted `WEBHOOK_SECRET` and rebuilt the same revision. Cloudflare reported success. An unsigned empty webhook request returned HTTP 401. This check does not verify signed delivery.
- Restricted server key support went live at `ca5216f`. The owner approved write access for Checkout Sessions and Charges and Refunds only. After email verification, the limited live key was saved directly to encrypted Pages Production storage as `STRIPE_KEY`. Cloudflare rebuilt revision `32d2bb9` at `5c87a40b`. Stripe now shows the seven-event destination as Active. Signed live delivery has not yet been observed. The production Worker logged 12 successful scheduled events and zero errors in the hour checked at 14:51 EST.
- Pages Production has `AUTOMATION_READY=yes` and `PAYMENTS_APPROVED=open`. The manager and public catalog both returned `open` on production after the owner linked the bank. The only enabled option was made-to-order. The four prior requests were unchanged.

## Handling a paid order

1. Customers choose **Buy Now** on a [plan](https://nevared.com/pricing/) or **Checkout** from the cart. A Starter or Standard order of 1, 3, 5 or 10 NevaRed 8 stations ships free to eligible street addresses in the contiguous US and DC. Larger models, unlisted quantities, mixed carts, separate accessories and other destinations go to quote review.
2. **Outside Florida**, under the owner’s current collection instructions, eligible orders continue directly to Stripe. The server fixes the order total from the catalog and sets shipping and tax to zero. Check the paid status before dispatch. Do not treat a checkout link or pending session as proof of payment.
3. **Florida** orders use automatic sales tax at checkout. The ZIP narrows down the delivery county. Customers select the county when there are multiple matches. The server recalculates the total before payment. No manager approval is needed on direct orders. Confirm custom quote amounts separately and route exemptions or missing ZIPs to support. Keep [county rates](https://floridarevenue.com/Forms_library/current/dr15dss_27.pdf) and [ZIP coverage](https://pointmatch.floridarevenue.com/General/AddressFiles.aspx) current. The release includes schedules through 2027. Review changes before they take effect and refresh before 2028.

4. For the first paid order, compare the amount and status in the manager with Stripe, check the signed event delivery and confirmation email, and verify the ship-by date. Resolve mismatches before dispatch. The deadline is up to two calendar months from payment, plus transit.
5. If needed, use **Pause payments** in the manager. Reconcile pending sessions and leave the webhook and scheduler running. Follow [recovery steps](V3-LAUNCH.md).

## Website deployment

The payment integration was deployed in closed mode to [nevared.com](https://nevared.com/) at commit `73b7c94`. Production uses separate data and has no sandbox secrets. At that release no live destination was connected. [Release verification](PROGRESS.md) covers the public API and browser checks.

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

- Cloudflare Pages project nevared uses encrypted STRIPE_KEY and WEBHOOK_SECRET values in **Preview** with nevared-v3-staging. Keep preview builds restricted to trusted code. Production has an independent restricted live key and encrypted webhook secret. No credentials belong in the repository. Rotate keys in Stripe and replace the encrypted values in Cloudflare if needed, then redeploy V3.
- Workbench destination **nevared-v3-sandbox** is active for account snapshots at https://v3.nevared.pages.dev/api/webhook. Its seven event types are checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, refund.created, refund.updated and refund.failed.
- Stripe API and webhook version 2026-11-18.endive. The integration creates one-time USD sessions from server prices using allowed_payment_method_types for cards. Stripe may surface wallets and Link options. No recurring equipment billing or software fees are created. The sandbox has the V3 icon and colors. These were saved after the checkout tests.
- V3 sends explicitly encoded form requests and rejects redirects without forwarding credentials, including on [older Workers compatibility dates](https://developers.cloudflare.com/workers/runtime-apis/request/). Only authenticated preview managers receive fixed error categories. A stale test hold can be released only after the expiry margin and a complete session lookup. Incomplete or ambiguous results require review. Live holds still require reconciliation.
- To retest, confirm Sandbox and staging D1, use fictional data, create an isolated test batch with adequate capacity for existing allocations, choose test mode and approve a quote. Inspect Transactions, Workbench deliveries, tracking and manager history. Close test mode, expire any open sessions and disable the test batch. Keep credentials, session links and tracking codes out of tickets and commits.

## Follow-up checks

1. Confirm that the first genuine payout reaches the linked bank. Continue reviewing Stripe account notices.
2. [Stripe's preorder guidance](https://support.stripe.com/questions/accepting-payments-for-pre-orders) describes saving a payment method for later, manual capture during a valid authorization window, and custom flows. NevaRed intends to charge the full amount before fulfillment. Confirm the actual lead time, supply, refund funding and terms with Stripe before using that arrangement. A test payment does not establish underwriting approval. [Initial payouts](https://docs.stripe.com/payouts) typically take 7–14 days and may take longer. Check Balance for any [account reserve](https://support.stripe.com/questions/view-reserve-status-and-details-in-dashboard). The exact payout schedule, reserve and restrictions for NevaRed remain unknown.
3. Use the approved made-to-order shipping window. Confirm costs, taxes, cancellation and refund terms. Verify notifications, scheduled reconciliation and recovery procedures. Clear staging test messages from any future delivery workflow. Keep the existing production and staging databases separate.
4. Use the existing live destination. Keep API credentials and endpoint signatures separate for production and preview. Follow V3-LAUNCH.md for the production approval variables, controlled order and emergency pause. Never reuse sandbox keys or give a staging deployment live credentials.
5. No additional recurring costs were incurred. Live processing fees depend on the account and payment method. See [Stripe pricing](https://stripe.com/pricing).
