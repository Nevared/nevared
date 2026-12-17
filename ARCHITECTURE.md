# NevaRed architecture • Phase 1

[Roadmap and release gates](REMAINING_TASKS.md) · [Run and test](PHASE-1.md) · [Live operations](V3-LAUNCH.md)

## Boundaries

| Responsibility | Entry point | Data or authority |
| --- | --- | --- |
| Storefront | store/pages.mjs → export-public.mjs → dist | Build-time catalog and local assets. Browser cart holds SKUs and quantities. pricing.json is authoritative. |
| Guest sales | store/orders.js → /api/request, /api/customer, /api/checkout | Private order capability, no customer login. Only the server can set prices, approve a quote or reserve inventory. |
| Business administration | store/manage.js → /api/manage | Single merchant operator. Server verifies the manager key for every call. This credential must never authorize station operators or other businesses. |
| Perimeter | functions/_middleware.js → commerce/http.js | Host, stage, review cookie, body limit, origin, authentication, route selection, throttling and response controls. |
| Transactions | commerce/engine.js, storage.js | D1 tables for settings, records, guard, events, outbox and limits. Local SQLite provides a compatible test adapter. |
| Payments and fulfillment | commerce/payments.js, shipping.js, providers.js | Eligibility and signed processor callbacks, approved shipping lanes, Stripe Checkout and Resend sender with Zoho replies. The 10% fee belongs to rental income only. |
| Delivery and reconciliation | commerce/delivery.js, ops/maintenance.js | Atomic outbox, due-time claim, retry and supervised reconciliation. Scheduler is prepared and inactive. |
| Simulation | tools/practice.mjs and practice-provider.mjs | Loopback-only process, private cookie, synthetic payment transport, signed test events, in-memory SQLite and captured mail. No provider credentials. No simulation endpoint in Pages. |
| Future projects | store/demo.js, commerce/rental.js, preserved marketplace pages | UI examples and transition tests only. No station commands or multi-tenant access. |

The original Node server and store.mjs remain isolated historical fixtures. New work targets the Pages application. Avoid adding a second order model or another catalog.

## Purchase lifecycle

1. Guest submits an equipment request. A 192-bit random nonce survives retries in session storage. Identical payloads with the same nonce receive one record and one access key. Changed content with a reused nonce conflicts. The database indexes a hash of the tracking key. Treat browser fragments, mail bodies and backups as sensitive. Tracking removes the fragment and keeps access in the tab session.
2. An authenticated reviewer confirms package, compatibility, destination, freight and tax. Quote totals are integer USD cents. Delivery rates default to manual review. An approved exact lane and the explicit shipping switch are both required for a zero-cost production quote. There is no blanket free shipping. Only the compact models and explicitly enabled accessory prices qualify. Review and reissue outstanding quotes when changing a batch, kit or terms.
3. A buyer confirms the reviewed total. A D1 batch guards both order and settings revisions before writing the reservation, audit history and checkout state. A conflicting writer rolls back the entire batch. Batch revision changes invalidate prior unpaid quotes independently of inventory changes. The accepted quote snapshot retains dates, quantities, charges, processor mode and policy version when later support messages or delays change current state.
4. Stripe creates the hosted session with a deterministic idempotency key. The session lasts up to one hour and cannot run past cutoff. A 31-minute start buffer covers the provider’s [minimum session lifetime](https://docs.stripe.com/api/checkout/sessions/create). The browser receives an allowed hosted URL and can resume an open session. No raw payment data is collected. A return navigation alone has no payment authority.
5. Check the raw signature, timestamp, event mode, reference, session, total and currency. A verified settlement or authenticated provider lookup confirms payment. Store the event ID with the resulting transition. An early completion can link a matching checkout still in creation. Duplicate transitions are harmless. Expiry and confirmed failure restore capacity. Unknown processor outcomes retain the hold for reconciliation. See [Stripe fulfillment](https://docs.stripe.com/checkout/fulfillment) and [webhook delivery](https://docs.stripe.com/webhooks).
6. A shipment can be recorded only on a paid order inside the approved window. Check live refund activity before dispatch. A delay proposal has a response deadline and an explicit consent action. Defaults are full refunds on cancellation before shipping, missed dispatch or elapsed consent deadlines. The last two require scheduled or manual reconciliation. No message or timer can guarantee delivery on its own.
7. Refunds use a stable key per full order. Validate the [refund object](https://docs.stripe.com/api/refunds/object) against the stored payment intent, amount, currency and ID. Its mode is established by the authenticated key and signed envelope. After 23 hours with an uncertain result, search existing refunds before any further action. Never retry a new charge or refund blindly after [idempotency retention](https://docs.stripe.com/api/idempotent_requests). Partial, failed, conflicting and post-shipment refunds require manual review. They do not automatically restore inventory.

## Operational constraints

- Fulfillment and payments require separate explicit authorization. Keep production independent of all preview databases and credentials. Preview branches share a test binding on the current Pages project. Only the V3 origin may initiate hosted test checkout. Never place production data or live keys in Preview.
- [Transactional delivery](TRANSACTIONAL-EMAIL.md) uses a D1 outbox, conditional claims, scoped credentials and a stable Resend idempotency key. Acknowledged messages leave the queue. Expired sends are blocked.
- One sweep checks two orders and one flush can attempt five messages. This conservatively limits multi-step work against [D1 limits](https://developers.cloudflare.com/d1/platform/limits/). Measure backlog and alert on failures or approaching deadlines. Do not accept volume the supervised process cannot handle. Never infer a failed charge from a timeout.
- Current schema changes are additive, including a unique payment intent index, an active-work index and a schema marker in the same initialization batch. Test existing records for conflicting intents before migrating production. Preserve D1 recovery points and encrypted off-account backups. A passing SQLite recovery test does not verify cloud restore.
- The present application is single-merchant. Before Phase 3, establish a separate tenant model and authenticated roles. Every business query and job must enforce business ownership server-side. Provider webhooks must resolve their business from a verified account mapping. Keep merchant order data, future rental records and marketplace data separate. Do not reuse manager or guest capabilities for tenant access.
- Define the hardware adapter only after the documented transport, identifiers, command guarantees and event semantics are available. The existing rental model provides domain vocabulary. Keep simulation independent of physical hardware and test all vendor adapters against the same behavior contract.
