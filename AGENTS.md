# Phase-based work

Start with REMAINING_TASKS.md, then consult ARCHITECTURE.md and only the relevant implementation and tests. Work on one requested phase at a time. Phase 1 is in protected development. Use the v3 branch. Keep the quote-only production branch and DNS unchanged unless the owner explicitly approves release. A prior release approval is not permission to launch payments, enroll customers, send messages or incur costs.

Reuse the commerce modules, schema, manager and simulator. Test targeted changes with node --test tests/commerce.mjs and build before browser tests. Run the full verifier and tracked-file audit at milestones. Record actual results and remaining gates, keep one checklist and use private logs. Never ship local lab routes, practice credentials or internal supplier records in dist. Do not infer hardware protocols.

The current customer calculator deducts Stripe processing and software fees only. Existing quoted prices, fee policy and brand remain in force. Production uses manual replies with automatic mail off. The operational walkthrough is PHASE-1.md.

---

# V3 working instructions

Read V3-LAUNCH.md first. V3 supersedes the static v1 source, preview and operations descriptions below. Use the v3 branch, store/ for public UI, commerce/ for the server, functions/ for Pages and pricing.json for prices. Preserve the separate local sandbox, original export and review gate. Use the protected v3 preview and simulated data only. The official review port is 4533. Local screenshots and private evidence stay outside Git. Run tools/verify.mjs and tools/audit.mjs before review. No production promotion, activation, marketing, credentials, purchases or changes to DNS without explicit scope.

---

# Prior project conventions

# Working on NevaRed

## Start here

Read README.md, PROGRESS.md, REMAINING_TASKS.md and DEPLOYMENT_GUIDE.md, then inspect git status and the actual source. Keep the owner's uncommitted work. This Desktop checkout is the editable source for the independent site. The original ChatGPT Sites publication must stay online until the migration is verified and the owner directs otherwise. No deployment is implied by an edit request.

## Business, copy and visual direction

NevaRed sells portable power bank rental stations to US venues and entrepreneurs building rental networks. Preserve the black background, green primary actions, existing logo, responsive design, accessible navigation, real authorized product photography and reduced-motion support. Keep the flagship first. Avoid invented locations, stock counts, deadlines, discounts, revenue promises, customer stories and certifications. Screens and payment hardware in sample photos are illustrative. Use genuine branded media when approved.

The authoritative prices are in pricing.json. Keep this table synchronized when the owner changes pricing.

| Slots | Preorder USD | Planned future USD |
| --- | ---: | ---: |
| 8 | 849 | 999 |
| 4 | 699 | 849 |
| 12 | 1149 | 1399 |
| 16 | 1499 | 1799 |
| 24 | 2399 | 2799 |
| 32 | 2999 | 3499 |
| 48 | 4099 | 4799 |

The 4-slot is secondary. Prices from 12 slots up are preliminary and require quotes. Larger and specialized models require quotes. Future prices are plans and must never be used as historical prices. February 2027 is the first target, with no approved cutoff, capacity or dispatch promise. Allow for the February 6 holiday and freight interruptions. Keep checkout disabled until explicit approval, hardware, business, supplier, US receiving and schedule checks. Consolidate orders, inspect and configure in the US before domestic dispatch. Free contiguous-US standard ground is only proposed for approved compact units and confirmed lanes. Verify lithium documentation, packaging, carrier eligibility and rates. Other destinations and larger stations require confirmation.

## Calculations

Use cents. Gross = rental count × average rental in cents. Round Stripe processing per rental to the nearest cent, then multiply by count. The editable example starts at 2.9% plus 30 cents. Software = round(10% × gross) once for the period. Net = gross less those two deductions only. For 100 rentals at $5, example fees are $45 and $50, leaving $405 before other costs. No mandatory monthly subscription is planned. Do not charge software fees on hardware sales.

## Source and operations

Production is https://nevared.com, with www redirected to the HTTPS apex. Private source is Nevared/nevared. Cloudflare Pages builds main at https://main.nevared.pages.dev and production at https://nevared.pages.dev. Preserve the certificate challenge exclusion. Run the domain and live checks in DEPLOYMENT_GUIDE.md after an approved release.

- views.mjs and public/ own templates, media, scripts and styles. export-public.mjs combines these into dist/ for the six public routes, static assets, error page and headers. Never hand-edit dist/. The public planner can copy a URL with size and quantity. It cannot take payments or submit contact data. Marketplace is informational.
- pricing.json supplies catalog data and the approved public target. The local dashboard manages simulated batches in SQLite. Use LOCAL_BATCH_PREVIEW=1 only for local preview with explicit month arguments. Keep builds reproducible by confirming approved public changes in source. No production build reads the test database.
- server.mjs and store.mjs run a separate loopback-only Node sandbox. They contain test Stripe support, review, notifications, approval, cancellation, delays and refund flows. They are not a production Worker. Never publish the project root, .local, archive, admin endpoints, secrets, local orders or mail.
- archive/ is the original, immutable export. Its hosting manifest documents provenance only. No Sites API, identity, database, object store or paid runtime is required. tools/ owns checks, serving and release. ops/ holds proposed configuration and cannot change DNS by itself.
- Use Node 24 and pnpm. Run pnpm install --frozen-lockfile --ignore-scripts when needed. Run node export-public.mjs and node tools/serve.mjs for the preview. Run node tools/verify.mjs and node tools/audit.mjs before delivery. Use node tools/parity.mjs for migrations where pixel equality is expected. Inspect intentional differences manually. Check phone and desktop, photos, links, animations, pricing, SEO, calculator, plan sharing, privacy, performance and any flow changed. Keep documentation and test fixtures current.
- Show a working local preview before approval. Only commit reviewed changes, push main for staging, and promote the precise approved commit following DEPLOYMENT_GUIDE.md. Confirm actual branch mapping first. Never auto-publish unfinished changes, enable live Stripe, start ads, buy anything, modify production DNS or add account integrations without authorization. Preserve Zoho and DNSSEC. Never change registrar or nameservers.
- Keep all supplier identities, costs, quotes, research, bank details, credentials, secret API keys and personal records outside Git and hosted output. Review staged files individually. Never commit screenshots containing customer or account data.

## Future systems

Plan secure customer identity, durable orders and inventory, payment reconciliation, monitored delay deadlines, real transactional email, dashboards and machine management. Confirm the actual station protocol before selecting a gateway. Use a reviewed payment architecture for automated rental fees. Marketplace trading needs verified performance, permissions and dispute handling. Keep all future features clearly separate from available functions.
