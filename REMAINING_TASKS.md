# Consolidated NevaRed development checklist

Updated December 20, 2026. This is the single working backlog. Prior handoffs remain as historical evidence. [Phase 1 walkthrough and tests](PHASE-1.md) · [Architecture](ARCHITECTURE.md) · [Activation and recovery](V3-LAUNCH.md)

## December 20 • Buy Now and operations

- [x] Release e9a0b25 includes e69b73d in the isolated v3-buy-now worktree, merged into main. The editable v3 workspace includes older checkout files and separate uncommitted work. Merge the current main changes into that development work before any subsequent promotion.
- [x] Correct purchase labels, write confirmed equipment and warranty terms, generate six model sheets and prepare public search indexing. Add the manager Activity report, idle sign-out, private owner alerts, four extra Stripe events and an isolated recovery drill.
- [x] Calculate direct Florida order tax immediately from published rates. Check state bulletins and the master address list each update. Refresh for 2028 before Jan 1, 2028. Support handles exemptions and unusual destinations.
- [x] Verified Search Console ownership for the HTTPS site. Google processed the sitemap successfully and discovered all 36 public pages. Keep the homepage verification tag.
- [ ] Monitor indexing, field performance, and physical phones after real traffic.
- [ ] Check the first genuine sale, signed notification, receipt, owner alert, dispatch and payout. Verify each physical kit, battery transport approval, ship-by capacity and rental lifecycle. Obtain counsel review. Exercise production recovery on an isolated copy without active integrations.

## December 20 • Direct checkout

- [x] Add Buy Now and cart checkout with free standard ground shipping for eligible NevaRed 8 bundles. Preserve freight review for other configurations.
- [x] Earlier release, superseded by automatic tax in e69b73d. Require positive reviewed tax on Florida made-to-order approvals. Use direct Stripe checkout for eligible non-Florida addresses. Stripe Tax is off.
- [x] Verify simulated direct plan and cart purchases, tax review, zero shipping, consent, replay protection and rejection of stale prices or ineligible carts.
- [ ] Confirm the first real payment, signed event, email, settlement and payout. Monitor tax obligations before expanding to additional states.

## December 20 • Equipment checkout

- [x] Deploy restricted Stripe credential support and made-to-order NevaRed 8 quotes with dispatch up to two months from payment.
- [x] Confirm the quote option and hardware estimate on the live site. Verify individual dispatch deadlines locally.
- [x] Complete Stripe email verification, store the approved restricted key in encrypted production storage and enable Stripe’s live webhook.
- [ ] Verify a signed live delivery with the first genuine payment. No live charge has been attempted.
- [x] Deploy the production maintenance Worker with a dedicated secret, matching Pages verifier and five-minute schedule.
- [x] Check Worker monitoring for 12 successful scheduled runs and zero errors in one hour. Confirm the production mail configuration against [delivery evidence](TRANSACTIONAL-EMAIL.md).
- [x] Confirm the default USD bank and active account capabilities. Open approved-quote checkout in production. Verify the public and manager modes and the mobile and desktop cart flows.
- [ ] Review failed-job alerts, recovery, the first actual payout and [follow-up checks](STRIPE-SETUP.md).

## December 20 • Rental demo published to NevaRed.com

- [x] Render one 18-second shot at 60 fps. Follow the same NevaRed 8 power bank from the reader tap through charging and return. Hold the $6 one-hour receipt on the station display. Match the opening poster and keep all three films within their size limits.
- [x] Passed the full verifier including 48 automated tests, the tracked-file audit and WebKit playback checks. Verified chapter selection, replay, offscreen pause, reduced motion and the pricing link. Full-length playback ran without stalls in local Chrome and WebKit. Private results are in `.local/ready/film-*.log`.
- [x] Published the approved film at `4c739218fd18ce1a1bf2e447c27fd7c9366a80ba` from v3 film change `de8aab4`. The public film played in Chrome and WebKit, with no stalls. Payments were closed at that release. See [release notes](PROGRESS.md).
- [x] Locally checked Stripe Checkout fields and full refund amounts for both plans in every published bundle. The test uses a simulated processor. The hosted payment rehearsal remains open.
- [ ] Check playback on a physical phone.

## December 19 • Published to NevaRed.com

- [x] Published the approved quote-only site at [NevaRed.com](https://nevared.com/) from main and production revision `a614eec1b926569cec3715ee599a4e2662d0747c`. Previous production revision `a0c9ce3da6c16cdd50f20016833ef17f301f124f` is the rollback reference. Review new plan quotes before restoring older order handling.
- [x] Passed 47 local tests. Verified the protected main preview and live public files, 44 routes, redirects, DNSSEC, protected DNS baseline and closed payment mode. The live customer flow showed a $6 receipt and $4,995 for five Standard stations at 390 and 1440 pixels. Confirmed 404 responses for unlisted NevaRed 4 links, including previously retained assets. No live orders, payments or test emails were submitted.

- [x] Retain the existing site, logo, animation, keyboard controls and motion preferences. Show the hero, rental demo, calculator, plan selector and product details in that order. Keep the starting price in the hero and explain commission and shipping later. Review public copy, policies, forms, notifications and metadata.
- [x] Keep bundles inside the interactive plan selector on the homepage and pricing page. Add [pricing](https://nevared.com/pricing/) for Starter and Standard. Use the approved 1, 3, 5 and 10 station totals. Unlisted quantities, including 20+, require a written quote. The server determines unit prices and snapshots the chosen commission.
- [x] Carry selections into quotes, carts, administrator review, tracking, email and controlled checkout validation. Keep the full shipping address in the second step. Preserve cancellation and refund flows.
- [x] Add custom quotes, financing inquiries and individual upgrade requests. The $349 per station upgrade needs manual verification and confirmation. Requests alone cannot collect funds or change active rental fees.
- [x] Add the 18-second 3D rental preview with illustrative card, release, charging, return and Operator screens. Load the appropriate 600, 900 or 1320 pixel film only on request. Preserve static chapters. The sample rental is $3 per 30 minutes and the one-hour receipt totals $6.
- [x] Add hypothetical daily scenarios of 1, 3 and 6 rentals, venue share, in-person reader processing at 2.7% plus $0.05 per rental, bundle investment, plan and upgrade comparison. Start the calculator on Standard at 10% with a $1,099 station and an editable $6 average charge. Show the selected plan’s actual unit price for each bundle.
- [x] Add entrepreneur and venue pages, the hosting form, six downloadable specification sheets and a venue guide. Keep the venue agreement separate. Rebuild PDFs with `python3 tools/handouts.py` using ReportLab and Pillow after changing specifications.
- [x] Temporarily unlist NevaRed 4. Keep its source assets for later, omit it from public exports and reject new orders for it.
- [x] Validate 44 routes at four viewport widths, including 390-pixel automated accessibility checks. Verify local Stripe fixtures, simulated notices, phone and desktop transitions, all bundle prices, custom quote and tracking flows. Browser results are in the local review folder.
- [ ] Confirm actual pack counts, dimensions, loaded weights, power adapter, reader model, unattended approval, station connectivity, battery compatibility and written warranty for every offered configuration. Demonstrate payment, release, charging and return with physical equipment.
- [ ] Confirm exact freight, battery shipment eligibility, taxes, service availability and refund handling. Verify the final seller identity and review revised agreements, fees and upgrade confirmation workflow before release.
- [ ] Rehearse the new quote format on protected staging with the real test-mode integrations, including inbox delivery, before opening payments. The local simulator sends no mail and takes no payments. Review old unpaid quotes separately under the new policy version.
- [ ] Get separate approval before enabling search indexing or accepting payments. Keep robots, page and header restrictions until discovery is approved. For Search Console, verify the domain property and submit the reviewed sitemap only after the indexing decision.

## Historical Phase 1 • Equipment checkout integrated, live payments closed

### Reused and verified

- [x] Preserve the private repository, Cloudflare, live quote service, protected preview, pricing, product pages, cart, February 2027 target, tracking, manager, DNS and rollback point.
- [x] Preserve $849 for the eight-slot model, $699 for four slots, the existing larger-model quote prices and independent planned future prices. Keep 10% of gross rental revenue plus separate processing and no mandatory monthly software subscription.
- [x] Retain the production D1 database and its separate preview database. Keep guest keys, owner administration and simulated Operator screens independent.
- [x] Preserve shipment review, approved-lane rules, cutoff and stock controls, delays, consent and full pre-shipment refunds. Keep accessory approval and larger models quote-only until authorized.

### Built and tested in the protected branch

- [x] Add retriable order submissions, revision-controlled quotes, original purchase snapshots and consistent charge totals. Keep support messages separate from approved terms.
- [x] Recover interrupted checkout, handle early and duplicate settlement, check refund activity before live dispatch, stop uncertain refund retries and flag partial or post-shipment refunds.
- [x] Add notification failure visibility and verified retry controls, a printable order record that excludes the private key, and a local rehearsal with synthetic provider and inbox.
- [x] Limit the customer calculator to processing and software fees. Maintain existing branding and operator demo.
- [x] Test local backup recovery and migration, exercise browser workflows and verify the deployment in protected Cloudflare staging.

- [x] Verify [Stripe-hosted sandbox equipment checkout, signed webhooks, duplicate delivery, payment status, and a full refund](STRIPE-SETUP.md) against both dashboards.

- [x] Release the payment integration in quote-only mode and verify the public manager, tracking, blocked checkout, mobile forms and protected preview. See [release evidence](PROGRESS.md).

- [x] Add the policy directory, twelve linked policies and agreements, and the two-month preorder shipping limit.

### Open gates before any live payment

- [x] [Transactional email](TRANSACTIONAL-EMAIL.md) delivered nine preview notices and three production messages. Gmail verified SPF, DKIM and DMARC. Checkout remains closed.
- [ ] Confirm unattended retry scheduling and provider bounce monitoring. Complete Stripe activation and preorder review separately.
- [ ] Verify scheduler execution, failed-job monitoring, incident response, D1 recovery, encrypted backups, customer retention rules and owner access controls. Test peak concurrency, browser accessibility and physical devices.
- [ ] Inspect the sample and confirm kit contents, US reader and carrier compatibility, warranty, branding and resale rights, firmware, safety evidence, transport documentation, storage and return procedure. Preserve the private evidence packet.
- [ ] Confirm supplier capacity, import lanes, US receiving and inspection time, domestic rates and any free ground eligibility. Approve order cutoff and a defensible dispatch window. February is a target only.
- [ ] Confirm legal seller and address, applicable taxes and freight treatment, review of earnings claims, business opportunity disclosures, policies, refunds and the actual contracted operator service.
- [ ] The owner authorized card payments on eligible approved equipment quotes. Obtain separate authorization for a controlled purchase, promotion, indexing, paid services or DNS changes.

## Phase 2 • Branded product experience • Live for quotes

- [x] Keep the original photos, swipe gallery and zoom. Apply the NevaRed artwork in the page, including both floor kiosks and the green pack example.
- [x] Build and validate external reference models for the screened 4, 8, 12, 16 and 24 plus the power bank. Include user-controlled rotation, zoom, pickup and a separated tray view. Show the planned rental sequence with a nine-second, on-demand film and three stills.
- [x] Make the homepage and lead gallery images interactive in place. Tap the desired slot for pickup and tap again to return. Keep the static photograph zoom on the alternate views, normal page scrolling and the separate rental film.
- [x] Verify galleries, navigation, reduced motion, keyboard use, on-demand transfer, video pausing, static alternatives and context-loss handling in Chrome and WebKit. Keep 3D off purchase and account screens.
- [x] Publish the approved inline product experience at `aad37f8` and verify the public domain, 225 files, 156 layout checks, 128 slot selections, quote-only checkout and existing optional venue commission. See [release results](PROGRESS.md).
- [ ] Confirm the exact screen, terminal, back panel, finish, pack revision, artwork approval and overall dimensions on a physical sample before representing these renders as final manufacturing specifications. The seated and released positions are visual approximations. Leave the kiosks photographic until matching coverage is available.
- [x] Ship the higher-resolution 3D viewer and on-demand HD film. Verify rotation, battery release and return, and all three chapters in native Safari on macOS.
- [ ] Check the higher-resolution viewer on a physical phone. Review the protected calculator independently before changing live fee assumptions. Test a real payment and receipt display only after hardware and transaction approval.

## Phase 3 • Operator • Concept only

- [x] Retain the existing simulated rate, location, revenue and station walkthrough.
- [ ] Build separate business identity, tenant-scoped authorization, role audits, locations, machine state, rentals, reporting, analytics and payout views. Prove isolation across businesses.

## Phase 4 • Connect and Terminal • Missing

- [ ] Use Stripe test connected accounts, simulated readers and a reconciled ledger for gross rentals, per-station plan commissions, processor fees, refunds and payouts. Keep hardware sales out of this ledger.

## Phase 5 • Rentals and virtual equipment • Transition prototype only

- [x] Preserve the tested consent, authorization, unlock, return and non-return state model.
- [ ] Add a durable rental engine, virtual machine and repeatable fault cases. Design the adapter contract around documented capabilities. Verify expiration, failed dispensing, reconciliation, duplicate events and late returns.

## Phase 6 • Network marketplace • Informational page retained

- [ ] Define ownership verification, authorized listing data, network valuation evidence, transfer permissions, settlement, privacy and disputes. Keep trading inactive.

## Phase 7 • Physical integration • Waiting on hardware and API

- [ ] Inventory the actual unit and documentation, map supported operations, validate adapter behavior on a controlled bench and reconcile real returns, payments and outages before any field pilot. No assumed supplier commands.
