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
