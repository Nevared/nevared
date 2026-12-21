# Direct checkout and free ground shipping • December 20, 2026

## 2026-12-20 • Buy Now published

The isolated v3-buy-now branch delivered e69b73d and e9a0b25 to main and production. Use main for the published storefront baseline. Reconcile older v3 files with main before further promotion. The approved owner offer includes a reader, one power bank per bay, US adapter, activated rental software and a one-year limited warranty with customer-paid shipping. Direct sales keep the original plans, eligible ground shipping and two-month dispatch limit. Florida checkout calculates tax before payment without a separate approval or paid tax service.

Local and production release checks passed. Chrome and WebKit checked single-county and shared Florida ZIPs. Live phone and desktop flows stopped before submission. The manager returned activity totals and a scheduled run with no errors. Google verified the website and found 36 sitemap pages. The Stripe destination showed 11 events. No actual purchase, bank payout, hardware test or live restore was attempted. See REMAINING_TASKS.md.


At 15:18 EST [NevaRed.com](https://nevared.com/pricing/) served `20d2e92034349de750a03a639e16ca0f0eef312e` on main and production. Prior version `32d2bb9ad3d2c5e34d82b3f1a0aa5eccd7adbcdf`. Pause new payments and reconcile current sessions before rollback. Preserve paid order totals and shipping promises. Review outstanding unpaid quotes after a terms revision.

The owner confirmed Florida as the only collection state and declined automatic tax fees. Eligible NevaRed 8 bundles receive free standard ground shipping. The server rejects shipping charges on qualifying orders, requires reviewed Florida tax and routes other eligible destinations directly to Stripe. [Manager steps](STRIPE-SETUP.md#handling-a-paid-order).

The reviewed release passed 57 automated tests, simulated payments through plan and cart, Florida approval, protected preview and public file, pricing, DNS, accessibility and layout checks. Production checks at 390 and 1440 pixels verified Buy Now, the cart, the $849 Starter order, Standard bundles, tax review, direct payment buttons and quote fallback without submitting a customer order. Manager and catalog both returned open. No transaction, signed live payment event or payout was initiated. Local evidence is under `.local/stripe-live/free-*.log`. The v3 development build passed 59 tests. Unrelated work stays separate.

# Approved-quote card payments opened • December 20, 2026

The owner linked the bank. Stripe showed a default USD destination, active payments and payouts, no active tasks and an active live webhook. Cartes Bancaires remained paused. The owner-authorized production release `32d2bb9` on deployment `19520573` passed 44 targeted tests locally. At 14:59 EST the production manager and catalog returned `open` with made-to-order selected. No existing requests or inventory records changed. No email was queued and no charge, refund or payout was initiated.

At 390 and 1440 pixels, the cart showed card payment after approval, the Standard three-station total of $3,147, and no immediate payment button. The single estimate was $1,099 and five stations were $4,995. Tracking required a private key. Public files, headers, navigation, calculator, demo, unlisted products and browser checks passed. Evidence is under `.local/stripe-live/open-*.log`. See [handling a paid order](STRIPE-SETUP.md#handling-a-paid-order) for manager instructions and first-payment checks.

# Made-to-order equipment checkout • December 20, 2026

At 15:52 UTC production checks passed for restricted Stripe server keys at `ca5216fe74825d7cadbf5ba7da8d01bb57b1fbdb` (51 tests, previous `4c739218fd18ce1a1bf2e447c27fd7c9366a80ba`). At 15:57 UTC the made-to-order release `32d2bb9ad3d2c5e34d82b3f1a0aa5eccd7adbcdf` passed production checks (53 tests, previous `ca5216f`). Main and production match. The release excludes unrelated v3 changes. Preview and production file checks, DNS, redirects, DNSSEC, shipping copy, cart, demo and accessibility checks passed. Evidence is in `.local/stripe-live/`. The v3 build passed 55 tests.

Enabled made-to-order quotes after deployment. Production at 390 and 1440 pixels selected the new option and showed a $4,995 hardware estimate for five Standard stations. Local testing covered quote review through simulated payment, end-of-month date clamping and delayed notification. Ship within two calendar months of payment. Transit is additional. Disable the option and reconcile outstanding orders before any rollback to a build without this feature. Checkout stayed closed until the subsequent [activation checks](STRIPE-SETUP.md). No live payment, refund or payout was made.

## Automated payment checks

Deployed `ops/maintenance.js` to the dedicated Cloudflare Worker `nevared-production-maintenance`. The public Worker and preview URLs are disabled. Production alone has the Worker secret `JOB_KEY` and origin https://nevared.com. Pages Production stores its encrypted verifier `JOB_DIGEST`. Rebuilt `32d2bb9` (deployment `82febbe1`) successfully. The Worker runs every five minutes UTC. Before scheduling, no live order qualified for reconciliation and there were no queued messages. The unauthenticated maintenance and webhook checks returned 401. The four isolated activation tests passed. The production rebuild passed the release checks, and all eight Starter and Standard quote estimates for 1, 3, 5 and 10 stations matched the catalog with made-to-order selected. No orders were submitted. The first invocation succeeded at 11:10 EST. A later check at 14:51 EST showed 12 successful invocations and no errors in the last hour. Monitor failures through Worker Observability. Automatic failure notifications remain unverified.

## Production Stripe connection

After the owner verified their email, the limited live key went directly into encrypted Pages Production storage. The rebuild at `5c87a40b` passed the live site checks. Stripe shows `nevared-live-checkout` as Active for the production webhook. The production mail settings match [the previously verified sender](TRANSACTIONAL-EMAIL.md). No live Stripe transaction, signed live event or payout has been tested. Initially the USD payout account was missing. The manager remained closed during setup. The final checks passed for DNS, headers, browser flow and pricing. Unauthorized maintenance and unsigned webhook requests returned 401. Manual reconciliation returned zero errors and changed no records. The order email queue was empty. Evidence is in `.local/stripe-live/activation-live-checks.log`.

# Continuous rental demo • December 20, 2026

The owner approved the continuous demo. At 05:19 UTC, [NevaRed.com](https://nevared.com/#rental-demo) served the [approved revision](https://github.com/Nevared/nevared/commit/4c739218fd18ce1a1bf2e447c27fd7c9366a80ba) on main and production. Rollback reference `a614eec1b926569cec3715ee599a4e2662d0747c`. Only the demo, player, posters and playback tests were promoted.

The isolated release passed 47 tests, local verification, the tracked file audit, protected preview and production file comparisons, browser checks, DNS baseline, redirects and DNSSEC. The measurement script used an untracked main-specific copy to unlock the main preview. All three production videos served byte ranges and played for 18 seconds. The emulated 320, 390 and 1440 pixel runs reported 1, 0 and 2 dropped frames out of 1,080 respectively, with no stalls. Phone checks used browser emulation. Production returned closed mode. No order, email or payment was submitted. Local release evidence is in `.local/film-release/`.

# Higher-resolution products • December 18, 2026 in Florida

The owner approved publishing the revised models and rental film. Protected v3 was `9d7c033087fcddb31bf4367c1121850568a21bba`. Only the product rendering, six model files, on-demand video selection, HD film and their checks were carried into the public branch. The live calculator, optional venue commission, catalog, DNS and checkout settings were preserved.

- GitHub main and production reached [`a0c9ce3`](https://github.com/Nevared/nevared/commit/a0c9ce3da6c16cdd50f20016833ef17f301f124f). The public files were confirmed twice by 2026-12-19 04:21:06 UTC. The preceding production revision was `aad37f87425db41de21c721368b28a6137009172`.
- All six revised models passed glTF validation with zero errors and warnings. On the 390 CSS pixel mobile WebKit profile at 3× density the homepage buffer increased from 664 × 664 to 1,213 × 1,213. The 1,320 × 1,056 film is 1,486,194 bytes and starts on demand. Retain the 600 and 900 versions for lower data use.
- 41 local tests, the release audit, hosted file comparison, nine video range checks on each host, all 156 public layout checks and 128 battery selections passed. Native macOS Safari played the three chapters and rotated, released and returned a battery locally. Mobile testing used emulation. Checkout showed the eight-slot station at $849, quote requests only. No lead, order or payment was submitted to production.
- Public homepage Lighthouse medians over three runs per profile held at 99 mobile and 100 desktop. Mobile LCP went from 1,614 to 1,624 ms and desktop from 500 to 495 ms. Mobile transfer increased by 114 bytes. CLS and blocking time stayed at zero. The pre-existing Cloudflare analytics script restriction remains unchanged. No field or conversion change is claimed.

# Interactive product launch • December 18, 2026

The owner approved the inline product experience from protected preview `3258ddb153de0eb36dee4e8d70d0d97f90a6c067`. The production release keeps the public calculator with its optional venue commission, prices, quote-only checkout, policies and indexing settings. The protected calculator remains separate.

- Published [NevaRed](https://nevared.com/) from [`aad37f8`](https://github.com/Nevared/nevared/commit/aad37f87425db41de21c721368b28a6137009172) at 18:13:42 UTC. Confirmed the new homepage and both film sizes on the public domain by 18:14:24 UTC. Both `main` and `production` point to `aad37f87425db41de21c721368b28a6137009172`. The prior public revision and rollback target is `93c67d133d9c27e735f36462d5508b9042273ff4`. Follow the documented recovery procedure and verify the public files again if reverting.
- Local release checks passed 40 tests, four layout widths, the tracked-file audit, Chrome and WebKit. All 225 authored public files matched on protected main and the public domain after Cloudflare propagation. Both hosts passed the pricing, calculator, gallery, cart, reduced-motion, video seeking and navigation checks.
- Production passed 156 layout checks across 39 pages, two widths and two engines. All 64 selectable positions on the five countertop station pages responded correctly in each engine. Public checkout showed $849 for an eight-slot unit and confirmed quote requests only. No customer request, payment or email was submitted during these checks. Redirects, certificate challenge exclusions, DNSSEC and the seven protected DNS record sets passed.
- Three mobile Lighthouse runs before and after launch showed median homepage transfer falling from 262.0 to 132.4 kB and LCP from 1.920 to 1.616 seconds. Performance remained 99/100. Check the private release report for other pages. Field performance, conversion lift, physical hardware and native Safari testing remain open. The existing content security policy blocks a Cloudflare analytics script.

# Product studio • December 18, 2026

The protected `v3` build now includes a NevaRed 8 hero, six on-demand product models, a nine-second rental demonstration, a capacity-based lineup and layered NevaRed graphics on 22 photo views. The desktop and mobile galleries retain swipe, arrow keys and zoom. Product renders illustrate a reference configuration. No internal electronics, operational reader integration or live rental is implied.

- On the homepage and first gallery image, visitors can drag the product directly. Tapping the station moves the selected bank, and a second tap returns it. There is no model dialog or separate release control. The layers icon, keyboard rotation, zoom, reduced motion and gallery photos remain available. The standalone bank flips on tap. The first gesture is buffered while the model loads. Mouse intent can warm up the scene, and vertical touch gestures scroll normally.
- The first-tap test checks all eight homepage dock positions. Chrome and WebKit also passed a check of each of the 64 countertop positions across the five individual product pages, including the top and bottom rows. A delayed download, offscreen pause, blocked model and loss of WebGL context are covered by the browser suite.
- Source lives in `store/studio.mjs`, `store/viewer.js`, `store/viewer.css` and `store/studio/`. The narrow WebGL 2 renderer consumes the prepared, self-contained, quantized GLBs. Preserve the node names, tier indices and units when replacing them. The viewer and model load on pointer or keyboard intent. The video plays on request and stops offscreen. Stills remain available without WebGL.
- The build checks file names, compressed geometry, self-contained model resources, movie headers, local links, visual landing-page sections and price disclosures. Run `node tools/verify.mjs` for the full Chrome suite. With the WebKit binary installed, also run `node tests/studio.mjs --webkit`. Studio tests use an isolated local server.
- Local results include 40 passing application tests, 39 routes at 320, 390, 768 and 1440 pixels, no reported layout or automated WCAG failures, and on-demand, fallback and reduced-motion checks in both browser engines. The model files are under 275 kB compressed. The two video sizes are 530 and 861 kB. Detailed benchmark records and working art files stay outside the repository.
- The protected build of `391c7b4` matched the served file inventory. The static host initially ignored video range requests, which could restart playback in Chrome after selecting a chapter. The approved static handler now provides single-range responses only for the two bounded MP4s if the host supplies a full response. The same byte selection runs in the local preview, behind the existing review gate on Pages. No commerce API route changed.
- This entry describes the protected build before promotion. The visual release above preserved the existing public calculator. Review any future calculator change separately. See the [outstanding checks](REMAINING_TASKS.md).

# Stripe website release • December 16, 2026

[NevaRed](https://nevared.com/) now runs the reviewed equipment checkout and refund integration from `73b7c94` on production and main. The previous release was `9a2c719`. The release keeps the public calculator, catalog, prices, approved contact details and quote-only sales process. No live credential, Stripe activation, automatic mail, scheduled job or DNS configuration change was made. The private V3 branch retains its separate calculator work.

- The [Stripe sandbox record](STRIPE-SETUP.md) covers three hosted successes, two full refunds, a decline, cancellation, a duplicate delivery, and ten successful webhook deliveries. No live transaction occurred.
- Local checks passed with 34 tests, four layout widths, browser practice, a file audit and the release verifier. The protected release preview and public site matched all 88 served files. The deployed browser checks passed at 390 and 1440 pixels, including a separate mobile quote check. No physical phone was used.
- After deployment, the public API and manager both reported closed. February remained disabled without dispatch dates. The existing QA record remained accessible and unpaid, the mail queue was empty, checkout was blocked, and unsigned webhook and unauthorized maintenance requests were rejected. Both preview gates returned 401. An old parking redirect resolved after refreshing the Mac's resolver cache. Public redirects, certificate challenge exceptions, DNSSEC and protected DNS checks passed.
- Live setup still requires the owner's email and business verification, underwriting review, confirmed operating terms, production credentials and webhook, operational checks, and explicit approval. Follow [the release checklist](REMAINING_TASKS.md).

# Phase 1 • December 15, 2026

Protected V3 now contains the equipment payment and notification hardening work. [Walkthrough and test evidence](PHASE-1.md) · [Architecture](ARCHITECTURE.md) · [Consolidated development checklist](REMAINING_TASKS.md).

The application change is abee724. A full local regression including 30 Node tests, synthetic browser payments, backup recovery and manager workflows passed. The protected Cloudflare preview passed its file and browser checks. Production stayed on 9a2c719. Stripe sandbox, verified inbox, production recovery and business approvals remain outstanding. No later phase was implemented in this review.

## Earlier work

---

# NevaRed V3 • December 15, 2026

[Protected storefront](https://v3.nevared.pages.dev/) · [Launch and recovery](V3-LAUNCH.md) · [Approval checklist](REMAINING_TASKS.md)

## Public quote release • December 15, 2026

[NevaRed V3](https://nevared.com/) is live for manual quotes at commit 9a2c719. Public payments, automatic mail, marketing and indexing remain disabled. Requests go to a dedicated production database. Check [Manager → Requests](https://nevared.com/manage/) regularly and use Customer update to post replies. Buyers use Order tracking with their private key. Formal batch quotes still require confirmed dates. Never enable a batch or paid sales without approval.

The production manager key is kept on the owner's Mac in the ignored .local/v3/production-manager.txt file. The staging key is separate. The cancelled NevaRed Launch QA record verifies intake, a manual reply, tracking and cancellation. No mail was queued or payment taken.

20 tests passed. Verified all 88 served files including expected Cloudflare email markup, mobile contact links and quote forms, noindex headers, production manager authentication, protected previews, redirects, challenge path handling, DNSSEC and the protected DNS baseline. The tag pre-v3-live still identifies the prior site.

## Earlier staging work

- Preserved the independent website, original export, pricing.json, local order prototype, Git history, production branch, DNS and mail configuration. Remote tag pre-v3-live points to production 124f94d.
- Rebuilt the black and green storefront with responsive typography, photo galleries, touch and keyboard navigation, zoom, accessible menus, reduced motion, product transitions, and four labeled concept illustrations. Marketplace stays out of primary navigation. The legacy planner remains available.
- Implemented 33 routes with navigation and footer, local media, seven station pages, reference spec downloads, accessory and battery listings, installation, FAQ, contact, support, bulk, tracking, cart, checkout, manager and draft legal pages. Used approved prices and separate future pricing. Larger stations remain quote-only.
- Added the simulated Operator walkthrough and a calculator with daily rentals, operating days, optional venue commission, processing, software, payback and cart handoff. Fees appear before commitment. No rental system or machine is connected.
- Implemented mixed carts, quantities, removal and sharing, guest requests, persistent D1 records and outbox, private tracking, configuration review, quoted shipping and tax, approval-controlled batches, stock reservation, checkout, webhook verification, cancellation, delay consent, reconciliation, tracking and refund states. Added a separate future rental workflow with test fixtures.
- Added a manager with a separate credential, order/customer views, replies, CSV export, configurable stock, rates for approved accessories, sales modes and emergency pause. Prepared a separate scheduled Worker and Zoho sender. Neither is activated.
- Added canonical URLs, metadata, Product JSON-LD, sitemap, robots exclusions, noindex, a strict content policy, request size and origin checks, throttling and event hooks. No third-party analytics destinations are enabled.
- Kept originals, sourcing evidence, quotes, comparison notes, access keys and screenshots outside the repository. The business Mac holds the private verification packet. No new fees or subscriptions were enabled.

## Verification and limits

The full local run passed 18 Node tests and a four-width Chrome sweep (320, 390, 768 and 1440). Automated axe checks at 390 reported zero violations for the selected WCAG 2.0/2.1 A and AA rules on initial page states. The separate legacy simulated order and refund flow passed. The protected Cloudflare build accepted fictional contact, support, bulk and checkout requests, tracking, guest cancellation, manager login and reconciliation. Mobile and desktop screenshots are in the local review packet.

The initial build needed a JSON compatibility fix for the Pages bundler. Temporary edge misses cleared on retest. Production homepage SHA-256 matched the saved original. Redirect, DNSSEC and protected-record checks passed on repeat. Performance samples are browser observations, not field metrics. External Stripe, real inbox, physical equipment, production restore and legal or product compliance testing remain open.

---

# Historical migration log


# Migration progress

## December 15, 2026

- Confirmed the existing Sites publication is public. Exported v1 commit c9fc3b32eaeaf2bc545ec9a9ce13c4b1e2dc50ef and preserved its static manifest in archive/. The tag original-sites-v1 preserves that export. All 13 application files were reproduced byte for byte. The original host injects a Cloudflare challenge script in served HTML. It is infrastructure-specific and absent from application source.
- The independent build adds a 404 page and Cloudflare header rules. No redesign, order data or external dependencies were introduced into the browser. Local test administration and order processing remain separate. No public contact form or video existed to migrate.
- Full-page Chrome screenshot hashes matched across all six original and rebuilt pages at widths 390 and 1440. Browser tests also checked 320 and 768 pixels. Navigation, reduced motion, the gallery, zero rentals, fees, plan subtotals and clipboard sharing passed. Local measurements are not a field performance score.
- Six Node tests passed, covering disabled checkout, lane eligibility, quotas, signed Stripe fixtures, refund and delay handling, and loopback SMTP. A separate Chrome test completed a simulated two-unit order through refund. No real payment or outbound email. Hosted Stripe and reader integration remain unverified.
- Recovered original files from their tag, cloned the local history to a separate directory, installed from the frozen lockfile and reproduced the independent build. Local release dry run passed. A live Cloudflare rollback has not been exercised.
- Inspected all 11 Cloudflare DNS records read-only. The apex and wildcard are parking records. No dedicated www record exists. Stored local comparison hashes for seven protected DNS record sets and confirmed a repeat match. No domain changes.
- The owner confirmed the Nevared business account in Chrome. Created private Nevared/nevared. A dedicated SSH key authenticates only this repository from the Mac.
- Uploaded 15 reviewed public files to https://nevared-preview.pages.dev with no custom domain. Anonymous HTTPS, the homepage hash, security headers, photo selection, calculator, plan sharing and mobile navigation were verified. Fixed a timing issue in the browser test by waiting for the planner to initialize before typing.
- Verified both branches and tags on GitHub. Cloned from the private remote into a separate folder, installed locked dependencies, built the public files and passed the six Node tests. Cloudflare Workers and Pages was authorized for Nevared/nevared only.
- First production build 96842ab at https://72a7cff2.nevared.pages.dev on the production branch. Verified all 14 served files against the local build at https://nevared.pages.dev, including the error page, plus response headers, browser flows, animation and image loading. A single Chrome sample took 1.01 seconds and transferred approximately 611 KB of resources. Keep this build as the initial rollback target.

## Domain cutover on December 15, 2026

- Verified preview build 15842bb8 on main at https://main.nevared.pages.dev while production remained 96842ab. After local and hosted verification, promoted 124f94d through the release helper. Cloudflare production build 195a3c0d serves identical public files. The workflow changes affected documentation and test tools only.
- With the owner's approval, saved the previous DNS zone locally, replaced the apex parking target and added www. Both are proxied to nevared.pages.dev. Preserved wildcard parking and existing security settings. Seven protected DNS checks matched before and after. A validating resolver returned authenticated answers for both hostnames. No test email sent.
- The apex briefly returned 522 while Pages activated. At 4:09 p.m. Eastern, https://nevared.com returned 200 and matched all 14 served files and expected headers. Chrome passed all six routes at four widths, the product gallery, calculator and planner. One homepage sample took 941 ms. The three alternate origins gave 301 redirects retaining the planner path and query. Excluded the certificate challenge path from the redirect after it also redirected a test challenge.
- Cloudflare offered rollback to 96842ab. Checked the retained production build 72a7cff2 directly and verified the same public bytes. No live rollback performed. The original site remains available. No ads, real checkout, shipping offer or indexing enabled.
