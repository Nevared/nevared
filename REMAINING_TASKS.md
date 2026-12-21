> **Historical snapshot — superseded by [docs/STATUS.md](docs/STATUS.md) and [docs/HANDOFF.md](docs/HANDOFF.md).** Claims that payments and mail remain off no longer reflect live production.

# NevaRed V3 • Commercial release checklist

See [the launch guide](V3-LAUNCH.md) and [progress](PROGRESS.md). V3 is live for manual quotes. Payments and automated mail remain off.

## Complete

- [x] Create a remote rollback tag and separate V3 preview branch, access gate and staging D1 binding.
- [x] Implement the storefront, all seven station price pairs, reference images, spec downloads, accessories, illustrative artwork, software demo, calculator and guest sales flow.
- [x] Implement admin, customer status, provisioning controls, Stripe and mail adapters, maintenance job source, functional tests, noindex and nonidentifying event hooks.
- [x] Review the private product evidence and competitor sites, check mobile layouts and provide the launch and rollback runbook.

- [x] Verify [Stripe sandbox Checkout and both refunds](STRIPE-SETUP.md), signed redelivery, cancellation, price enforcement and D1 reconciliation.

## Before opening sales

- [ ] Owner to accept visual treatment, contact mailbox, legal seller name and address, payment and return terms. Approve each final SKU, colors, capacities, packs, warranty scope, licenses, compatible readers, software access and fulfillment process in writing. No other models or accessories enabled by default.
- [ ] Verify US product safety and radio documentation for actual shipping revisions. Confirm battery test summaries, packaging, markings, training, domestic and import lanes, freight quotes and returns. Complete sample testing and inspect in the US.
- [ ] Confirm tax registrations and address-based amounts, business opportunity and earnings disclosures, draft policies, record retention and privacy obligations with qualified advisers. Assess whether software is ready for each promised service.
- [ ] Confirm February 2027 feasibility, carrier disruptions, US receiving time, firm cutoff, capacity, dispatch windows and exception handling. Avoid treating a target month as a shipping promise.
- [ ] Complete Stripe activation and preorder review, then verify Zoho sending, authorized inbox receipt, bounces and retries. Approve any paid account or email DNS request first.
- [ ] Review the dedicated production database and credentials, least privilege and MFA, supervised reconciliation schedule, failed-job alerts, encrypted exports, restore exercise, load and security review. Verify on physical mobile devices and with assistive technology.
- [x] Release V3 in manual quote mode and verify production tracking with payments closed.
- [ ] Separately approve any controlled transaction and subsequent activation for eligible reviewed quotes. Continue to require approval before marketing or indexing.

## Later

- [ ] Source accurate CAD or indexed photography for a true 360° view. Retain the real-photo gallery until then.
- [ ] Integrate and verify reader, remote dispense, return, rental accounting, timeouts and recovery on physical equipment. Do not charge replacement fees from a simulation.
- [ ] Decide on automated freight, tax, staff roles, multi-location software, analytics destination and Marketplace separately.

---

# Earlier independent hosting checklist • historical


# Development checklist

## Preserved and tested

- [x] Archive all original site files, retain local test application and create one-click preview.
- [x] Verify six pages at two pixel-comparison widths, four responsive widths, navigation, pricing, imagery, calculator, effects and planner.
- [x] Verify simulated shipping, consent, payment, notification, delay and refund workflows locally. No public contact form exists.
- [x] Verify protected DNS baseline and prepare an isolated HTTPS redirect rule without applying it.
- [x] Test a local clean clone, tagged archive recovery and nonpublishing release verification.
- [x] Publish separate independent Pages preview and check its HTTPS, headers and interactive flows.

## Migration gates

- [x] Verify remote source and tag history in the private GitHub repository.
- [x] Verify Git-linked Pages builds and separate staging and production branches.
- [x] Obtain approval for exact production domain and redirect changes before attaching either hostname.
- [x] Verify certificates, redirects, DNSSEC, protected email records and production parity after cutover.
- [x] Confirm the previous production version is selectable for rollback and verify its contents over HTTPS.
- [ ] Exercise a live rollback only during an authorized recovery or drill. Retain the original publication until authorized to retire it.

## Commercial launch gates

- [ ] Confirm actual kits, photos, hardware integration, safety evidence, batch schedule, US receiving address and compliant ground rates. Continue quote-only handling for unapproved machines.
- [ ] Approve business policies, tax treatment, cancellation process, privacy, retention and support. Keep the public planner informational.
- [ ] Configure a secure production backend and authenticated operator access. Test hosted Stripe sandbox, delivery of real transactional email, webhook recovery, order reconciliation and backups.
- [ ] Review indexing and marketing metadata separately. No live payment, advertising or paid upgrades without authorization.
