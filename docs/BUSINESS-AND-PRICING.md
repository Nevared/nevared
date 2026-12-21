# NevaRed Business Logic, Pricing & Copy Rules

## Authoritative Data Sources

- **Prices, plans, bundles, upgrade fee, shipping flags, calculator defaults:** Always read [`pricing.json`](../pricing.json). Do **not** copy mutable price tables into `AGENTS.md`, `GEMINI.md`, or prompts.
- **Florida sales tax rates & ZIP-to-county lookup:** Always read [`store/tax.js`](../store/tax.js) and [`store/fl-zips.js`](../store/fl-zips.js).
- **Policy text & version tag:** [`store/policies.mjs`](../store/policies.mjs) and `policies` constant in [`store/catalog.js`](../store/catalog.js).
- **Shared lookup & calculations:** [`store/catalog.js`](../store/catalog.js) (`equipment`, `bundle`, `deliveryRoute`, `estimate`) runs identically in browser, Pages Functions, and export checks.

## Product & Plan Rules

- **NevaRed 8 (Flagship, Direct Buy Now):** Sold in quantities `1`, `3`, `5`, and `10` under `Starter` and `Standard` plans (prices & commissions in `pricing.json`). Unlisted quantities (including 20+), mixed carts, and separate accessories require a manual written quote.
- **Starter → Standard upgrade:** One-time fee per station from `pricing.json` (`upgrade`). Applies to *future* rentals only after manual confirmation; submitting the upgrade form does not collect payment or change commission rates.
- **NevaRed 12, 16, 24, 32, 48:** Preliminary estimates, quote-only, 10% software fee (from `pricing.json` `softwarePercent`).
- **NevaRed 4:** Temporarily unlisted (`listed: false`). Source assets remain in repo for future use, omitted from `dist/`, and enforced HTTP 404 by `retiredPath()` in `commerce/http.js`.
- **Rental commission scope:** Commission applies strictly to **gross rental revenue**, never to hardware sales. Payment processing is always separate. No mandatory monthly software subscription is planned.
- **Included hardware kit:** 1 station, 1 power bank per bay, payment reader, US power adapter, activated rental software, 1-year limited hardware warranty.

## Shipping, Dispatch & Tax Rules

- **Fulfillment mode:** `made-to-order` — dispatch within **2 calendar months of payment**, plus carrier transit time. Legacy monthly batch (`2027-02`) stays disabled unless explicitly activated by the owner.
- **Free ground shipping:** Eligible NevaRed 8 single-plan bundles (`1`, `3`, `5`, `10`) to contiguous US + DC street addresses only (excludes PO boxes, APO/FPO/DPO, AK/HI, PR/territories, mixed carts, larger models).
- **Florida sales tax:** Local calculation via `store/tax.js` using Florida DOR DR-15DSS rates (6% state + county discretionary surtax, capped at $5,000 per single item of tangible personal property). Confirmed 2027 updates: Broward 1.25%, Gadsden 2.0%, Gilchrist 2.0%, Gulf 1.5%.
  - **ACTION REQUIRED BEFORE JAN 1, 2028:** `store/tax.js` intentionally returns `null` for years outside `2026`/`2027`. Refresh rates and `store/fl-zips.js` from Florida DOR bulletins before December 2027.
- **Other states:** Currently $0 tax collected under owner's single-state nexus determination. Monitor economic nexus thresholds before expanding collection; Stripe Tax is OFF.
- **Warranty & refunds:** 1-year limited hardware warranty from delivery; customer pays warranty shipping both ways. Full refund cancellation allowed anytime before shipment; no change-of-mind returns after shipment except as required by law.

## Calculator Rules (`store/catalog.js` `estimate()`)

- Uses integer cents internally.
- Current live calculator uses `readerPercent` / `readerCents` from `pricing.json` (Stripe Terminal in-person example rate).
- Gross = `count × daily × days × round(charge × 100)`.
- Processing rounds **per rental** to nearest cent, then multiplies by rental count.
- NevaRed commission and optional venue share are computed against period gross.
- Excludes tax, freight, installation, connectivity/SIM, lost batteries, downtime, and other operating costs. Must clearly label outputs as hypothetical examples.

## Copy, Brand & Legal Guardrails

- Visual identity: dark/black background, green primary CTAs, existing NevaRed N logo, responsive layout, accessible keyboard navigation, `prefers-reduced-motion` support.
- Never invent physical locations, stock counts, deadlines, discounts, revenue guarantees, customer stories, testimonials, or safety certifications (UL/FCC) without verified owner documentation.
- Do not use visible `"preorder"` / `"pre-order"` wording in public HTML (enforced by `tools/check.mjs`).
- Keep `google-site-verification` meta tag on `index.html`.
- Legal gaps still awaiting owner input & counsel review: legal entity name (LLC/Inc), physical business mailing address, governing law (Florida), limitation of liability, indemnification, and force majeure clauses.
