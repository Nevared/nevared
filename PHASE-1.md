# Equipment sales • Phase 1 review

[Stripe account setup and hosted checkout evidence](STRIPE-SETUP.md)

**December 15, 2026.** The [public store](https://nevared.com/) accepts manual inquiries. The new build is on [protected V3](https://v3.nevared.pages.dev/). No public deployment, live transaction, outbound test email or new paid service was performed in this phase.

## Try a payment without a Stripe account

1. On the Mac, double-click **Practice NevaRed.command** in the Desktop development folder. Keep Terminal open. If the rehearsal is already running, open `.local/phase1/Open practice.html` in a browser and select Start rehearsal.
2. Select **Create test quote**. The included example is one $849 NevaRed 8 plus fictional $20 freight and $10 tax. Neither is a real rate. Confirm the terms and choose Test checkout.
3. Try **Return without paying** and then **Resume checkout**. Choose **Approve payment**. The simulated provider sends a signed event through the same webhook handler as the storefront. Check the order record, then use **Cancel and refund**. Verify Refund confirmed.
4. Return to [the local practice desk](http://127.0.0.1:4541/practice/) in the same browser. Refresh the test inbox. Repeat with failure and expiry. The temporary manager key inside the desk only works on that local server.
5. For manual review, use Build a cart, add a 4 or 8, enter fictional US details and `buyer@example.invalid`, and submit. Keep tracking open. In a separate tab use Open manager from the desk. Find the request, confirm the example kit, enter shipping and tax in cents, verify the checkbox and approve the test quote. Refresh the customer tab. Only the built-in test inbox captures mail for this example address. Do not enter real customer or card information.

The rehearsal is isolated on IPv4 loopback with a private cookie. It uses an in-memory database, generated credentials and a local provider transport. No real Stripe or Zoho API is called. Stop the server to erase orders and rotate the exercise keys on restart. For a manually started process use `pnpm practice`. The normal Mac storefront at port 4533 has separate persistent test records and no simulated checkout.

## Preview from a phone

Visit [V3 staging](https://v3.nevared.pages.dev/) and paste the private review key from `.local/v3/review.txt`. The manager uses `.local/v3/manager.txt`. These are not the public manager credentials. Use only fictional submissions. Online checkout stays closed until test credentials are configured. The local interactive payment exercise never leaves the Mac.

## Evidence

Application revision [abee724](https://github.com/Nevared/nevared/commit/abee724af923f59cfc9bdbf1116c5e2c662fa51e) on the private V3 branch. Public production remained [9a2c719](https://github.com/Nevared/nevared/commit/9a2c7193e5acc5834e948376f4e1506b91210147).

| Check | Result |
| --- | --- |
| Build and unit tests | 33 routes, 89 allowlisted build files, 30 of 30 Node tests passed. Includes duplicate request replay, last-unit contention, stale approval, early webhook, session recovery, payment and refund mismatches, manual refund hold, message retries and access controls. |
| Recovery | Backed up a temporary SQLite fixture, reopened a separate copy through the additive migration, checked the private order, settings, outbox and integrity. No production recovery was attempted. |
| Local Chrome | 320, 390, 768 and 1440 CSS pixels. All routes checked for overflow and image errors. The selected axe rules found zero violations at 390 pixels on initial page states. Manager stock, accessory price, customer reply, CSV, pause, cart and legacy order tests passed. |
| Practice | Browser tests passed for successful, failed and expired checkout, interrupted payment resumption, print privacy, full refund, manager and 11 captured test notifications. The actual local startup file opened in Chrome. |
| Cloudflare | 88 served files matched the build plus header and 404 checks. At 390 pixels all routes were checked, with a second homepage sample at 1440. D1 intake, guest cancellation, tracking, manager and reconciliation passed on synthetic data. |
| Speed | Single hosted 390-pixel browser sample of 553 ms to the load event and 177,640 encoded subresource bytes at sampling. Not a real-user benchmark or performance guarantee. |

Local logs live under `.local/phase1/` in verify.log, cloud-files.log, cloud-browser.log and cloud-speed.log. Keys, HTML shortcuts and logs must stay out of version control. Use `node --test tests/commerce.mjs` for engine changes. Rebuild before `node tests/practice.mjs`. For release milestones run `node tools/verify.mjs` and `node tools/audit.mjs`.

## What would make payments ready

Follow [the launch guide](V3-LAUNCH.md) and the [single checklist](REMAINING_TASKS.md). The readiness checks below are still outstanding.

- In the Stripe sandbox, configure the Preview-only key and a signed snapshot endpoint for `https://v3.nevared.pages.dev/api/webhook`. Choose test mode in the V3 manager only after the endpoint is ready. Validate actual hosted redirects, authentication, decline, abandonment, delayed and duplicated delivery, settlement, full refund and processor balances against D1. Include an external refund. Manual or partial refunds must hold fulfillment for review. No Stripe account or API key was available for these checks.
- Configure a verified transactional sender in an isolated test environment with one authorized inbox. Keep old synthetic messages out of that database. The sender and notification queue are implemented. Actual acceptance, inbox delivery, authentication, bounce handling and retry after a real provider failure are unverified. Never paste credentials into chat or the repository.
- Keep freight and tax under manual review with a recorded basis per destination. No carrier or automatic tax integration is assumed. Free shipping remains unapproved.
- Verify the protected scheduled Worker, failures and backlog alerts, restore drill on separate D1, production key custody and access, rate limits, retention, and reviews on physical phones. Resolve the commercial gates before requesting any authorization to charge.
- The price and calculator changes in this branch follow the latest brief. Only Stripe processing and 10% software service are deducted in the customer calculator. Venue costs are listed as exclusions. This does not change the public calculator until release.
