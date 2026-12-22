import { groundStates } from "./catalog.js";
import {
  cardImage,
  flagship,
  gallery,
  heroPreload,
  walkthrough,
} from "./studio.mjs";
import config from "../pricing.json" with { type: "json" };
import {
  details,
  extras,
  dollars as money,
  contact,
  socials,
} from "./catalog.js";
import { groups, policies, shippingNotice } from "./policies.mjs";
const { initialBatch } = config;
export const stations = config.stations.filter((s) => s.listed !== false);
const unlisted = config.stations
  .filter((s) => s.listed === false)
  .map((s) => String(s.slots));
export function listedAsset(name) {
  return !unlisted.some(
    (id) => name.startsWith(id + "-") || name.startsWith("nevared-" + id + "."),
  );
}
const batch = new Date(initialBatch.month + "-01T12:00Z").toLocaleDateString(
  "en-US",
  { month: "long", year: "numeric", timeZone: "UTC" },
);
const links = {
  Shop: {
    stations: "All stations",
    pricing: "Pricing",
    upgrade: "Upgrade a station",
    accessories: "Accessories",
    "accessories/power-bank": "Power banks",
    bulk: "Bulk orders",
    cart: "Cart",
  },
  Company: {
    about: "About NevaRed",
    entrepreneurs: "For entrepreneurs",
    "for-venues": "For venues",
    software: "Operator software",
    demo: "Try the demo",
    venues: "Venue agreement",
    calculator: "Revenue calculator",
    contact: "Contact",
  },
  Support: {
    support: "Get support",
    tracking: "Track an order",
    setup: "Installation",
    faq: "FAQs",
    warranty: "Warranty",
    rentals: "Rental agreement",
    security: "Security",
    retention: "Data retention",
  },
  Legal: {
    policies: "All policies",
    terms: "Terms and conditions",
    privacy: "Privacy",
    shipping: "Shipping",
    preorders: "Purchase agreement",
    refunds: "Refunds and cancellations",
    agreement: "Software agreement",
    earnings: "Earnings disclosure",
  },
};
const icon = (d) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const arrow = icon("M4 12h16m-7-7 7 7-7 7"),
  bag = icon("M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3");
const logo = `<a class="logo" href="/" aria-label="NevaRed home"><span></span>NevaRed</a>`;
const direct = `${contact.email ? `<a href="mailto:${contact.email}">${contact.email}</a>` : ""}${contact.phone ? `<a href="tel:${contact.phone.replace(/[^\d+]/g, "")}">${contact.phone}</a>` : ""}${socials.length ? `<div class="socialLinks">${socials.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name}</a>`).join("")}</div>` : ""}`;
const btn = (url, text, secondary = false) =>
  `<a class="btn ${secondary ? "ghost" : ""}" href="${url}">${text} ${arrow}</a>`;
const faq = (items) =>
  items
    .map(
      ([q, a]) => `<details><summary>${q}</summary><div>${a}</div></details>`,
    )
    .join("");
const head = (label, title, copy = "") =>
  `<div class="intro"><div class="kicker">${label}</div><h1>${title}</h1>${copy ? `<p>${copy}</p>` : ""}</div>`;
const year = new Date().getUTCFullYear();
const footer = `<footer><div class="wrap"><div class="links"><div>${logo}<p>Power bank rental stations<br>for US venues and operators.</p>${direct}</div>${Object.entries(
  links,
)
  .map(
    ([title, group]) =>
      `<div><strong>${title}</strong>${Object.entries(group)
        .map(([k, v]) => `<a href="/${k}/">${v}</a>`)
        .join("")}</div>`,
  )
  .join(
    "",
  )}</div><div class="line low"><small>© ${year} NevaRed</small><a href="#top">Back to top ↑</a></div></div></footer>`;
const header = `<a class="skip" href="#main">Skip to content</a><header id="top"><div class="wrap bar">${logo}<nav id="navigation"><a href="/stations/">Stations</a><a href="/pricing/">Pricing</a><a href="/accessories/">Accessories</a><a href="/software/">Software</a><a href="/calculator/">Calculator</a><a href="/support/">Support</a></nav><div class="tools"><a href="/cart/" class="cartlink">${bag} Cart <span id="basket">0</span></a><button aria-label="Open navigation" aria-controls="navigation" aria-expanded="false" id="menu">${icon("M2 6h20M2 12h20M2 18h20")}</button></div></div></header>`;
export const pages = {};
export const discoverable = (path) =>
  ![
    "manage",
    "tracking",
    "checkout",
    "quote",
    "cart",
    "marketplace",
    "preorder",
    "demo",
  ].includes(path);
const escAttr = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function page(path, title, desc, body, product, extraSchema) {
  const descriptions = {
    agreement:
      "Review rental software activation, plan fees, merchant approval, support and data responsibilities for your NevaRed station.",
    shipping:
      "Review shipping eligibility, dispatch windows, transit time and delivery requirements for NevaRed equipment orders.",
    bulk: "Request a quote for multiple stations, including model selection, configuration and shipping to your ZIP code.",
    support:
      "Contact NevaRed for station setup, replacement parts, warranty claims and existing order support.",
    upgrade: `Request a Starter to Standard upgrade for selected NevaRed 8 stations at ${money(config.upgrade)} each. Future rentals change after confirmation.`,
    venues:
      "Review equipment placement, site access, revenue sharing and termination terms for venues and independent operators.",
  };
  desc = descriptions[path] || desc;
  const url = "https://nevared.com/" + (path ? path + "/" : "");
  const isProduct = Boolean(product);
  const photoPath = product
    ? product.slots >= 32
      ? "media/" + product.slots + "-0.webp"
      : "studio/" + (product.slots || "bank") + "-main-1280.webp"
    : "media/og.png";
  const photo = "https://nevared.com/" + photoPath;
  const [photoW, photoH] = !isProduct
    ? [1200, 630]
    : product.slots >= 32
      ? [1440, 1440]
      : [1280, 1280];
  const offers =
    product?.slots === 8
      ? Object.entries(config.plans).flatMap(([id, plan]) =>
          Object.entries(plan.totals).map(([qty, total]) => ({
            "@type": "Offer",
            name:
              plan.name + " · " + qty + " station" + (qty === "1" ? "" : "s"),
            price: total,
            priceCurrency: "USD",
            url:
              "https://nevared.com/pricing/?qty=" +
              qty +
              "&plan=" +
              id +
              "#" +
              id,
            availability: "https://schema.org/OnlineOnly",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: "NevaRed" },
            hasMerchantReturnPolicy: {
              "@type": "MerchantReturnPolicy",
              applicableCountry: "US",
              returnPolicyCategory:
                "https://schema.org/MerchantReturnNotPermitted",
              merchantReturnLink: "https://nevared.com/refunds/",
              description:
                "Full refund on cancellation anytime before shipment; no change-of-mind returns after shipment except as required by law.",
            },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: {
                "@type": "MonetaryAmount",
                value: 0,
                currency: "USD",
              },
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "US",
                addressRegion: groundStates,
              },
              deliveryTime: {
                "@type": "ShippingDeliveryTime",
                handlingTime: {
                  "@type": "QuantitativeValue",
                  minValue: 0,
                  maxValue: 60,
                  unitCode: "DAY",
                },
              },
            },

            description:
              plan.commission +
              "% of gross rental revenue. Processing is separate. Free standard shipping on eligible NevaRed 8 orders.",
            eligibleQuantity: {
              "@type": "QuantitativeValue",
              value: Number(qty),
              unitCode: "C62",
            },
          })),
        )
      : [];
  const schema = product
    ? {
        "@type": "Product",
        name: product.name,
        description: desc,
        url,
        image: photo,
        brand: { "@type": "Brand", name: "NevaRed" },
        ...(product.slots
          ? {
              model: product.name,
              additionalProperty: {
                "@type": "PropertyValue",
                name: "Docking bays",
                value: product.slots,
              },
            }
          : {}),
        ...(offers.length ? { offers } : {}),
      }
    : path
      ? { "@type": "WebPage", name: title, description: desc, url }
      : {
          "@type": "Organization",
          name: "NevaRed",
          url,
          logo: "https://nevared.com/media/mark.png",
          email: contact.email,
          telephone: contact.phone,
          sameAs: socials.map((s) => s.url),
        };
  const crumbs =
    path && discoverable(path)
      ? {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: "https://nevared.com/",
            },
            ...(path.startsWith("stations/")
              ? [
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: "Stations",
                    item: "https://nevared.com/stations/",
                  },
                  {
                    "@type": "ListItem",
                    position: 3,
                    name: title,
                    item: url,
                  },
                ]
              : path === "accessories/power-bank"
                ? [
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: "Accessories",
                      item: "https://nevared.com/accessories/",
                    },
                    {
                      "@type": "ListItem",
                      position: 3,
                      name: title,
                      item: url,
                    },
                  ]
                : [
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: title,
                      item: url,
                    },
                  ]),
          ],
        }
      : null;
  const extraSchemas = [
    ...(Array.isArray(extraSchema)
      ? extraSchema
      : extraSchema
        ? [extraSchema]
        : []),
    ...(crumbs ? [crumbs] : []),
  ];
  const meta =
    `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...schema })}</script>` +
    extraSchemas
      .map(
        (s) =>
          `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...s })}</script>`,
      )
      .join("");
  const safeTitle = escAttr(title);
  const safeDesc = escAttr(desc);
  pages[path] =
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${!path ? '<meta name="google-site-verification" content="nmrzJZGOeDDnmR8vRZ-0CSHOzw6IY6UY2AvqL1cLCsQ">' : ""}<meta name="viewport" content="width=device-width, initial-scale=1"><title>${safeTitle} | NevaRed</title><meta name="description" content="${safeDesc}"><meta name="robots" content="${discoverable(path) ? "index,follow,max-image-preview:large" : "noindex,nofollow"}"><link rel="canonical" href="${url}"><meta name="theme-color" content="#090b0c"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png"><link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">${!path ? heroPreload : ""}<link rel="preload" href="/type.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css"><meta property="og:site_name" content="NevaRed"><meta property="og:title" content="${safeTitle} | NevaRed"><meta property="og:description" content="${safeDesc}"><meta property="og:image" content="${photo}"><meta property="og:image:width" content="${photoW}"><meta property="og:image:height" content="${photoH}"><meta property="og:image:alt" content="${safeTitle}"><meta property="og:url" content="${url}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${safeTitle} | NevaRed"><meta name="twitter:description" content="${safeDesc}"><meta name="twitter:image" content="${photo}">${meta}<script type="module" src="/app.js"></script></head><body>${header}<main id="main">${body}</main>${footer}<div role="status" id="toast"></div></body></html>`;
}
const stationLink = (s) => "/stations/" + s + "/";
const cards = (list, cols = 3) =>
  `<div class="cards c${cols}">${list.map(({ slots: s, preorder }) => `<a class="item" href="${stationLink(s)}"><div class="studio">${cardImage(s, "NevaRed " + s + " station with " + s + " bays", cols)}<small>${s} slots</small></div><div class="line"><h3>NevaRed ${s}</h3>${arrow}</div><p>${details[s][0]} · ${s > 8 ? "Est. " : s === 8 ? "From " : ""}${money(preorder)}</p></a>`).join("")}</div>`;
const topic = (label, h, copy = "", action = "") =>
  `<div class="sectionHead"><div><div class="kicker">${label}</div><h2>${h}</h2>${copy ? `<p>${copy}</p>` : ""}</div>${action}</div>`;
const block = (content, cl = "") =>
  `<section class="wrap section ${cl}">${content}</section>`;
const choices = (plan = "starter") =>
  stations
    .map(
      (p) =>
        `<option value="${p.slots}">NevaRed ${p.slots} · ${p.slots === 8 ? money(config.plans[plan].totals[1]) : "est. " + money(p.preorder)}</option>`,
    )
    .join("");
const field = (key, label, value, min, max, step = 1, slider = false) =>
  `<div class="numeric"><label>${label}<input type="number" name="${key}" value="${value}" min="${min}" max="${max}" step="${step}" required></label>${slider ? `<input type="range" aria-label="${label} slider" data-pair="${key}" value="${value}" min="${min}" max="${key === "count" ? 100 : max}" step="${step}">` : ""}</div>`;
const { plans, upgrade } = config;
const planSelect = (selected = "starter") =>
  `<label class="planSelect">NevaRed 8 plan<select name="plan">${Object.entries(
    plans,
  )
    .map(
      ([id, p]) =>
        `<option value="${id}"${selected === id ? " selected" : ""}>${p.name} · ${p.commission}% commission</option>`,
    )
    .join("")}</select></label>`;
const fee = `NevaRed 8 commission is ${plans.starter.commission}% of gross rental revenue on Starter and ${plans.standard.commission}% on Standard. Other models carry a ${config.softwarePercent}% service fee. Payment processing is separate.`;
const quantities = Object.keys(plans.starter.totals);
const comparison = `<div class="comparePlans" id="plans">
<div class="pickQty"><b>Stations</b>${[...quantities, "20"].map((n) => `<button type="button" data-quantity="${n}" aria-pressed="${n === "1"}">${n === "20" ? "20+" : n}</button>`).join("")}
<label>Other quantity<input type="number" min="1" max="999" id="bundleQty" value="1" required></label></div>
<div class="planGrid" aria-live="polite">${Object.entries(plans)
  .map(
    ([id, p]) => `
<article class="planCard" id="${id}" data-plan="${id}"><div class="line"><h3>${p.name}</h3><span class="tag">${p.commission}% commission</span></div>
<p>${id === "starter" ? "Start with less upfront investment." : "Keep more from each rental."}</p>
<small data-count>Total for 1 station</small><strong data-price>${money(p.totals[1])}</strong>
<div class="line"><span>Per station</span><b data-unit>${money(p.totals[1])}</b></div>
<div class="line"><span>Bundle savings</span><b data-saving>$0</b></div>
${btn("/quote/?plan=" + id + "&qty=1", "Buy Now", id === "standard")}</article>`,
  )
  .join("")}</div>
<p class="note">Free standard shipping on 1, 3, 5 or 10 NevaRed 8 stations in the contiguous US. Florida sales tax is calculated at checkout. Savings compare the bundle with individual purchases on the same plan. Commission applies to gross rental revenue. Payment processing is separate. <a href="/agreement/">Service terms</a></p></div>`;
const bundles = `<div class="bundleRows"><div><b>Stations</b><b>Starter</b><b>Standard</b></div>${quantities
  .map(
    (n) =>
      `<div><span>${n}</span>${Object.entries(plans)
        .map(
          ([id, p]) =>
            `<a href="/quote/?plan=${id}&qty=${n}">${money(p.totals[n])}<small>${money(p.totals[n] / n)} each</small></a>`,
        )
        .join("")}</div>`,
  )
  .join(
    "",
  )}<div><span>20+</span><a href="/quote/?qty=20">Custom pricing →</a></div></div>`;
const customOptions = block(
  `<div class="split"><div class="flow"><h3>Need a custom price? We can tailor a quote to your order.</h3><a class="btn" data-custom-quote href="/quote/">Contact Us for Custom Pricing ${arrow}</a></div><div class="flow"><h3>Financing</h3><p>We’re working on financing options to make starting your business more accessible. Financing isn’t available yet.</p>${btn("/financing/", "Ask about financing", true)}</div></div>`,
);
const upgradeInfo = `<div class="split"><div>${topic("Existing customers", "Upgrade one station at a time.")}</div><div class="flow"><p>Move selected Starter stations to Standard for a one-time payment of ${money(upgrade)} per station. Commission changes from ${plans.starter.commission}% to ${plans.standard.commission}% on future rentals once confirmed.</p>${btn("/upgrade/", "Request an upgrade", true)}</div></div>`;
page(
  "pricing",
  "NevaRed 8 pricing and bundles",
  "Compare NevaRed 8 Starter and Standard prices, rental commissions, bundle savings and individual station upgrades.",
  block(
    head(
      "NevaRed 8 · Pricing",
      "Choose your plan.",
      "Both plans include eight power banks, a reader, a US adapter, activated software and a one-year limited hardware warranty.",
    ) +
      '<h2 class="srOnly">Compare rental plans</h2>' +
      comparison,
  ) +
    customOptions +
    block(upgradeInfo) +
    block(`<p>${shippingNotice}</p>`),
);
const calc = `<div class="split panel calc" id="calculator"><form id="estimate"><div class="kicker">Hypothetical scenarios</div><div class="scenarios">${["Conservative", "Moderate", "High Traffic"].map((name, i) => `<button type="button" data-traffic="${[1, 3, 6][i]}">${name}</button>`).join("")}</div><label>Station model<select name="model">${choices("standard")}</select></label>${planSelect("standard")}
${field("count", "Stations (up to 999)", 1, 1, 999, 1, true)}${field("daily", "Daily rentals per station", 3, 0, 100, 1, true)}${field("charge", "Average rental charge ($)", 6, 0, 50, 0.01, true)}
${field("days", "Operating days per month", 30, 1, 31)}${field("venue", "Venue share of gross (%)", 0, 0, 100, 0.01)}
<p class="note readerFee"><b>Stripe · In-person reader</b><br>${config.readerPercent}% + ${money(config.readerCents / 100)} per rental</p></form>
<div class="numbers"><small>Monthly revenue after fees</small><p class="note">Hypothetical example. You could lose money. <a href="/earnings/">Earnings disclosure</a></p><output id="monthly" aria-live="polite"></output><div class="subnums">${[
  ["daily", "Daily"],
  ["annual", "Annualized"],
  ["cost", "Equipment"],
  ["payback", "Payback"],
]
  .map(([k, l]) => `<div>${l}<strong id="n-${k}"></strong></div>`)
  .join("")}</div><div class="fees">${[
  ["gross", "Monthly gross"],
  ["software", '<span id="commissionLabel">NevaRed commission</span>'],
  ["venue", "Venue commission"],
  ["processing", "Processing"],
]
  .map(([k, l]) => `<div class="line">${l}<span id="n-${k}"></span></div>`)
  .join(
    "",
  )}</div><div id="comparison" class="flow"></div><button class="btn" id="choose">Add to cart ${arrow}</button></div></div>
<p class="note">Illustrative scenario only. Daily means per operating day. Annualized revenue uses 12 identical months. Payback divides hardware cost by monthly revenue after the fees shown. Venue share is calculated on gross. Excludes tax, freight, installation, connectivity, lost batteries, downtime and other costs. No non-return income assumed. Actual demand and processing rates vary.</p>`;
const questions = [
  [
    "Which NevaRed 8 plan should I choose?",
    `Starter lowers your upfront investment. Standard reduces commission from ${plans.starter.commission}% to ${plans.standard.commission}%. <a href="/calculator/">Compare costs using your own assumptions</a> or <a href="/upgrade/">request an upgrade</a> at ${money(upgrade)} per station.`,
  ],
  [
    "Do I need to pay to request a quote?",
    'No. Use your ZIP code to <a href="/quote/?qty=20">request a custom quote</a>. Eligible NevaRed 8 orders can go straight to checkout. Florida sales tax is calculated at checkout. Financing is not available yet.',
  ],
  [
    "What do I own?",
    'You buy the physical station and the equipment listed in your confirmed order. You choose the venue and negotiate any placement fees with its owner. We don’t provide locations or guarantee rentals. <a href="/venues/">Venue partnership agreement</a>.',
  ],
  [
    "When will my station ship?",
    `${shippingNotice} We prepare NevaRed 8 orders on demand. Eligible NevaRed 8 bundles ship free by standard ground in the contiguous US. A quote request does not reserve stock.`,
  ],
  [
    "Can I set my own rental prices?",
    'That’s the goal of NevaRed Operator. Try location-specific rates and non-return settings in the <a href="/demo/">interactive preview</a>. It uses simulated data.',
  ],
  [
    "What are the ongoing costs?",
    fee +
      " No mandatory monthly software subscription is planned. Your venue, data plan and maintenance costs may vary.",
  ],
  [
    "How does warranty support work?",
    'NevaRed repairs or replaces covered hardware for one year from delivery. You pay warranty shipping. See the <a href="/warranty/">coverage and exclusions</a>. For help, send the order number and issue through <a href="/support/">support</a>.',
  ],
  [
    "Will any power bank fit?",
    "Check the dock, connector and firmware revision with us first. We verify replacements against your station before quoting.",
  ],
  [
    "Can a guest return at another location?",
    "Cross-location returns would require a participating station with a compatible open bay. Check the return locations shown at rental time.",
  ],
];
const operator = `<div class="split operator"><div><div class="kicker">NevaRed Operator · Interactive preview</div><h2>Set the rate for each venue.</h2><p>Try a price change and see what a guest would pay. This example uses simulated rentals.</p><div id="sample-rate">${field("halfHour", "Rate per 30 minutes ($)", 3, 0, 50, 0.25, true)}</div>${btn("/demo/", "Explore NevaRed Operator", true)}</div><div class="terminal"><div class="line">${logo}<small>DEMO</small></div><p>Harbor Café · 8 slots</p><strong id="sample-display">$3.00 / 30 min</strong><div class="line"><span>One-hour rental</span><b id="sample-total">$6.00</b></div><div class="batteryRow"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><small>6 batteries available · Simulated</small></div></div>`;
const closing = block(
  `<div class="cta"><div><div class="kicker">Find your fit</div><h2>Ready for your first station?</h2></div>${btn("/pricing/", "Choose your plan")}</div>`,
);
const support =
  'Your hardware is covered for one year from delivery for faults from normal use, including ordinary wear. You pay warranty shipping. <a href="/warranty/">See warranty information</a>.';
const hero = `<section class="hero"><div class="wrap heroGrid"><div class="pitch"><div class="kicker"><i></i> NevaRed 8 · Power bank rentals</div><h1>Your station.<br><em>Your business.</em></h1><p>Give guests power on the go with an eight-slot rental station you own.</p>
<div class="heroPrice"><strong>From ${money(plans.starter.totals[1])}</strong></div>
<div class="actions">${btn("/pricing/", "Buy Now")}<a class="plain" href="#rental-demo">${icon("M8 5v14l11-7z")} Watch Demo</a></div>
</div>
${flagship}</div></section>`;
const trio = (rows) =>
  `<div class="venues">${rows.map(([name, text], i) => `<article><div class="kicker">0${i + 1}</div><h3>${name}</h3><p>${text}</p></article>`).join("")}</div>`;
page(
  "",
  "Power bank rental stations for your venue",
  "Buy portable power bank rental stations for US venues. Compare plans, estimate rental revenue and explore the NevaRed 8 with eight power banks and a reader.",
  hero +
    block(
      walkthrough.replace(
        'class="walkthrough"',
        'class="walkthrough" id="rental-demo"',
      ),
      "rental",
    ) +
    block(topic("Revenue calculator", "Run your numbers.") + calc) +
    block(topic("NevaRed 8 pricing", "Choose your plan.") + comparison) +
    block(
      `<div class="split feature"><div>${topic("What’s included", "Inside the NevaRed 8.")}<div class="flow"><p>One countertop station with eight docks and a 10.1″ touchscreen. Your kit includes eight power banks, a payment reader and a US power adapter.</p><p>Rental software comes activated. A <a href="/warranty/">one-year limited warranty</a> covers normal use. You pay shipping on warranty claims.</p>${btn("/stations/8/", "See specifications", true)}</div></div><div class="studio">${cardImage("bank", "NevaRed power bank with integrated charging cables", 2)}</div></div>`,
    ) +
    block(
      topic("How it works", "From counter to first rental.") +
        trio([
          [
            "Find a venue",
            "Agree on a visible spot, access to power and a place for guests to return batteries.",
          ],
          [
            "Confirm the kit",
            "Check the equipment, connectivity and payment setup for your location.",
          ],
          [
            "Prepare to rent",
            "Set your rental rates and test pickup, charging and returns before opening to guests.",
          ],
        ]),
    ) +
    block(operator) +
    block(
      topic("Why NevaRed", "Equipment you can plan around.") +
        trio([
          [
            "Equipment ownership",
            "Choose your own venues and negotiate your placement terms.",
          ],
          [
            "Flexible commission",
            "Start with a lower equipment price or reduce commission on individual stations later.",
          ],
          [
            "Clear pricing",
            "Review your exact kit, freight, tax and coverage before paying.",
          ],
        ]),
    ) +
    block(
      `<div class="split"><article class="flow"><h2>For entrepreneurs</h2><p>Compare investment, model rental demand and approach your first venue.</p>${btn("/entrepreneurs/", "Plan your business", true)}</article><article class="flow"><h2>For venues</h2><p>Help guests charge while they dine, work out or enjoy an event.</p>${btn("/for-venues/", "Explore hosting", true)}</article></div>`,
    ) +
    block(
      topic(
        "Product lineup",
        "Find the right footprint.",
        "",
        btn("/stations/", "All stations", true),
      ) + cards(stations.slice(0, 2), 2),
    ) +
    block(
      topic(
        "Warranty and support",
        "Know what’s covered.",
        support,
        btn("/support/", "Get support", true),
      ),
    ) +
    block(
      topic("Frequently asked questions", "Before you order.") +
        faq(questions.slice(0, 5)),
      "narrow",
    ) +
    closing,
);
page(
  "stations",
  "Shop rental stations",
  "Compare screened power bank stations by price, footprint and capacity.",
  block(
    head(
      "Station store",
      "Choose your capacity.",
      "Compare 8 to 48 slots. Buy the NevaRed 8 online. Larger stations require a configuration quote. " +
        shippingNotice,
    ) +
      `<div class="lineup"><h2>Countertop stations</h2>${cards(
        stations.filter((s) => s.slots < 32),
        2,
      )}<h2>Floor kiosks</h2>${cards(
        stations.filter((s) => s.slots >= 32),
        2,
      )}</div>` +
      `<h2>Compare stations</h2><table class="specTable"><thead><tr><th>Model</th><th>Format</th><th>Price</th></tr></thead><tbody>${stations.map(({ slots: s, preorder }) => `<tr><th scope="row"><a href="/stations/${s}/">${s} slots</a></th><td>${details[s][0]}<small>${s >= 32 ? "43″ portrait" : "10.1″ touchscreen"}</small></td><td>${s === 8 ? "From " : ""}${money(preorder)}<small>${s > 8 ? "Estimate · Quote required" : "Buy Now"}</small></td></tr>`).join("")}</tbody></table><div class="actions">${btn("/pricing/", "Compare NevaRed 8 plans")}</div>`,
  ),
);

const quantity = (id, text) =>
  `<form class="add" data-id="${id}">${id === 8 ? planSelect() : ""}<label>Quantity<input type="number" min="1" max="999" required value="1" name="qty"></label><button class="btn">${text} ${arrow}</button></form>`;
const shipping =
  "Standard ground shipping is free on eligible NevaRed 8 orders in the contiguous US. Larger stations, separate batteries and other destinations require a freight quote.";
export const sheets = {};
for (let { slots: s, preorder } of stations) {
  const [category, copy, size, power, pack] = details[s],
    name = "NevaRed " + s,
    screen =
      s >= 32 ? "43″ portrait · 1080 × 1920" : "10.1″ touchscreen · 1280 × 800",
    main = s <= 8;
  const specs = [
    ["Docking slots", s],
    ["Display", screen],
    ["Dimensions and weight", size],
    ["Power input", power],
    ["Network", "4G or Wi-Fi, subject to local compatibility"],
    [
      "Listed USB output",
      "5 V / 2 A max. Confirm per-port performance with the selected pack.",
    ],
  ];
  sheets[s] = [
    "NEVARED   /   " + name + "   /   Reference specifications",
    category,
    "",
    copy,
    "",
    ...specs.map(([k, v]) => k + "   •   " + v),
    "",
    pack || s + " power banks included.",
    s === 8
      ? fee
      : config.softwarePercent +
        "% of gross rental revenue. Payment processing is separate.",
    "Payment reader, US power adapter and activated rental software included. One-year limited hardware warranty from delivery. Customer pays warranty shipping.",
    "Orders ship in up to 2 months from payment, plus transit.",
    "Verify local connectivity, clearance and power before installation. Merchant approval is separate.",
    "",
    "Warranty and exclusions at https://nevared.com/warranty/",
    "https://nevared.com/stations/" + s + "/",
    contact.email + "   •   " + contact.phone,
  ].join("\r\n");
  page(
    "stations/" + s,
    name + " · " + s + "-slot power bank station",
    copy,
    block(`<a class="crumb" href="/stations/">← All stations</a><div class="split product">${gallery(s, name, s === 8 ? ["Angled view with card examples", "Front view", "Reader without cards"] : s >= 32 ? ["Kiosk angle", "Kiosk alternate angle"] : ["Angled view", "Front view", "Alternate configuration"])}<div><div class="kicker">${category} · ${s} slots</div><h1>${name}</h1><p class="productIntro">${copy}</p><div class="price">${s === 8 ? "<span id=selectedCost>" + money(preorder) + "</span>" : money(preorder)} <small>${main ? "Made to order" : "Preliminary · Quote required"}</small></div><div class="pair"><span>${s} docks</span><span>${screen.split(" ·")[0]}</span></div>
${s === 8 ? '<a href="/pricing/">Compare plans and bundles →</a>' : ""}${quantity(s, main ? "Add to cart" : "Request a quote")}${s === 8 ? '<a class="btn" id="productBuy" href="/quote/?plan=starter&qty=1">Buy Now</a>' : ""}<p class="note">${main ? "Free standard shipping on eligible bundles in the contiguous US." : "Select a quantity for a configuration and freight review."} ${shippingNotice}</p>
</div></div>`) +
      block(`<div class="split"><div>${topic("Your station", "What’s included")}<p>One ${name} station. ${pack || s + " power banks included."} Every station comes with a payment reader, a US power adapter and activated rental software.</p><dl class="specList">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><div class="actions">${btn("/downloads/nevared-" + s + ".pdf", "Specification sheet (PDF)", true)}<a href="/stations/${s}/nevared-${s}.txt" download>Text version ↓</a></div></div>
<div class="flow"><h3>Options and replacements</h3><p>Ask about a stand or extra power banks for your location. <a href="/accessories/">Replacement packs</a> are quoted separately by dock and cable revision. Confirm availability before ordering.</p>
<h3>Payments and software</h3><p>${s === 8 ? `Starter · ${plans.starter.commission}% or Standard · ${plans.standard.commission}% of gross rental revenue.` : `${config.softwarePercent}% of gross rental revenue.`} Processing is separate. Reader model may vary. Merchant approval and a compatible network are required. <a href="/software/">Preview the software</a>.</p>
<h3>Setup and shipping</h3><p>${s >= 32 ? "Review floor loading, anchoring and access with an installer." : "Allow space to reach the screen and remove packs."} <a href="/setup/">Review setup</a> or <a href="/support/">ask for assistance</a>. ${shipping} ${shippingNotice}</p>
<h3>Warranty and support</h3><p>${support}</p>${btn("/quote/?model=" + s, s === 8 ? "Buy Now" : "Get a free quote")}</div></div>`) +
      block(
        topic("Compare", "Explore other stations.") +
          cards(stations.filter((x) => x.slots !== s).slice(0, 3)),
      ),
    { name, slots: s },
  );
}
const packText =
  "For the quoted eight-slot configuration. Match the dock and battery revision before replacing a pack.";
page(
  "accessories",
  "Station accessories",
  "Request matching batteries, stands, payment hardware and power supplies.",
  block(
    head(
      "Accessories",
      "Find compatible parts.",
      "Each station includes a payment reader and one power bank per dock. Stands and spare packs are available separately. Choose a pack size or send your station model for a compatibility check. We quote accessories individually. " +
        shippingNotice,
    ) +
      `<div class="cards c3">${Object.entries(extras)
        .slice(0, -1)
        .map(
          ([k, v], i) =>
            `<article class="panel accessory">${i < 3 ? `<a class="studio" href="/accessories/power-bank/">${cardImage("bank", "Reference replacement battery", 3)}<small>× ${[1, 5, 10][i]}</small></a>` : ""}<h2>${v}</h2><p>${[packText, "Request a small replenishment kit for a single venue.", "Compare bulk replacements for matching docks.", "Match input, polarity, connector and US plug to your station label.", "Confirm base dimensions, mounting and stability before ordering.", "Check reader certification, processor and mounting location for your region."][i]}</p>${quantity(k, "Add for quote")}</article>`,
        )
        .join("")}</div>`,
  ),
);
page(
  "accessories/power-bank",
  "Replacement power bank",
  "Review the reference battery, connector types and replacement options.",
  block(
    `<div class="split product">${gallery("bank", "Power bank", ["Black cable side", "Green cable side example", "Green front example"])}<div>${head("Accessories", "Replacement power bank", packText)}<p>6,000 mAh reference pack · 141 × 68 × 17 mm · USB-C, Micro-USB and Lightning. Confirm cable output and color before ordering. Green is a finish example.</p>${quantity("bank", "Add for quote")}<p>Replacement pricing is separate from any non-return charge to a renter. Shipping eligibility depends on lithium battery restrictions. ${shippingNotice}</p>${btn("/accessories/", "Five and ten packs", true)}</div></div>`,
  ),
  { name: "Replacement power bank" },
);
page(
  "calculator",
  "Rental revenue calculator",
  "Compare hypothetical rental revenue, venue share, processing fees, plan commissions, bundle costs and estimated equipment payback.",
  block(head("Calculator", "Estimate your rental revenue.") + calc),
);
page(
  "software",
  "Operator software",
  "Explore the planned pricing, fleet and rental tools for operators.",
  block(operator.replace("<h2>", "<h1>").replace("</h2>", "</h1>")) +
    block(
      topic("Planned tools", "From one counter to multiple locations.") +
        faq([
          [
            "Pricing controls",
            "Set an hourly rate, a daily price, a billing interval, a free period, an unlock fee and a maximum charge for each location or station.",
          ],
          [
            "Operations",
            "Review available batteries, low inventory alerts, connectivity, rental history, refund requests, revenue and payouts. The demo does not communicate with hardware.",
          ],
          [
            "NevaRed Protection",
            "Choose a deadline and replacement charge. The guest must agree before the rental starts. A card authorization may expire or fail. This proposed feature does not guarantee payment or provide insurance.",
          ],
          [
            "Platform and service fees",
            fee + ' <a href="/agreement/">Software service agreement</a>',
          ],
          [
            "Guest returns and billing",
            'See the <a href="/rentals/">rental customer agreement</a> for the proposed rental process.',
          ],
        ]),
    ),
);
page(
  "demo",
  "Operator demo",
  "Change sample rental rates and explore a simulated station dashboard.",
  block(
    `<div class="line"><div class="kicker">Interactive preview · Simulated data</div><button class="plain" id="reset">Reset demo</button></div><h1 class="demoTitle">NevaRed Operator</h1><div class="panel demo"><div class="tabs">${["Overview", "Rentals", "Stations", "Pricing", "Locations"].map((t) => `<button>${t}</button>`).join("")}</div><div class="line"><label>Location<select id="location"></select></label><label>Station<select id="device"></select></label></div><div id="demoBody"></div></div><p class="note">All figures are fictional. <a href="/earnings/">Earnings disclosure</a></p>`,
  ),
);
const input = (name, label, type = "text", max = 120, extra = "") =>
  `<label>${label}<input name="${name}" type="${type}" required maxlength="${max}" ${extra}></label>`;
const guest =
  input("name", "Full name", "text", 90, 'autocomplete="name"') +
  input("email", "Email", "email", 190, 'autocomplete="email"');
const form = (id, fields, cta) =>
  `<form class="panel stack" method="post" id="${id}">${fields}<button class="btn" disabled>${cta} ${arrow}</button><div role="status"></div></form>`;
const terms = `<label class="consent"><input type="checkbox" required name="agree"> <span>I’ve read the <a href="/terms/">terms and conditions</a>, <a href="/warranty/">limited warranty</a>, <a href="/preorders/">purchase agreement</a>, <a href="/refunds/">cancellation policy</a>, <a href="/privacy/">privacy notice</a> and <a href="/agreement/">software fees</a>. <span data-action-copy>Check your total before continuing.</span></span></label>`;
page(
  "entrepreneurs",
  "For entrepreneurs · Starting a rental business",
  "Plan station ownership, venue agreements, equipment costs, rental commissions and daily operations.",
  block(
    head(
      "For entrepreneurs",
      "Own your first station.",
      "Buy the equipment listed in your quote. You choose the location, arrange service and manage the day-to-day rental business.",
    ) +
      `<div class="actions">${btn("/pricing/", "Compare packages")}${btn("/calculator/", "Model rental revenue", true)}</div>`,
  ) +
    block(
      topic("Placement", "Start with a location.") +
        trio([
          [
            "Visit at busy times",
            "Look for guests with time to spend and limited access to outlets. Check counter space, power and network coverage.",
          ],
          [
            "Agree on responsibilities",
            "Put access hours, removal, liability, support and any share of revenue in writing. You arrange your own placement.",
          ],
          [
            "Prepare for daily use",
            "Confirm processor approval and service activation. Test prices and returns, check pack levels, handle issues and reconcile payouts.",
          ],
        ]),
    ) +
    block(
      topic("Equipment investment", "NevaRed 8 packages", fee) +
        bundles +
        `<p class="note">Rental demand may be zero. Allow for venue costs, downtime, freight and replacements. <a href="/earnings/">Earnings disclosure</a> · <a href="/venues/">Venue agreement</a></p>`,
    ) +
    closing,
);
page(
  "for-venues",
  "For venues · Host a power bank station",
  "Explore hosting options for restaurants, bars, hotels, gyms and entertainment venues. Request a site discussion.",
  block(
    head(
      "For venues",
      "Give guests a way to charge.",
      "Guests can keep their phones with them while they dine, work out or enjoy an event. Review the space and service requirements before arranging a placement.",
    ) +
      `<div class="split"><div class="flow"><h2>What the site needs</h2><p>Choose a visible, accessible area with power, reliable compatible Wi-Fi or cellular service, and room for pickup and return. The NevaRed 8 reference footprint is 238 × 220 mm. Verify clearance and power with the exact kit.</p><h2>Choose an arrangement</h2><p>Buy and operate your own equipment or discuss hosting with an independent operator. Agree on fixed rent, revenue sharing or another arrangement in writing. No placement or income is guaranteed.</p><a href="/venues/">Review the separate venue agreement →</a>${btn("/downloads/venue-guide.pdf", "Venue brochure (PDF)", true)}</div>
${form("message", guest + `<label>Venue type<select name="venueType">${["Restaurant", "Bar", "Hotel", "Gym", "Entertainment venue", "Other venue"].map((t) => `<option>${t}</option>`).join("")}</select></label><label>Venue name and city<input required name="place" maxlength="120"></label><label>Tell us about the space<textarea name="message" maxlength="1200" required></textarea></label><small>See our <a href="/privacy/">privacy notice</a>.</small>`, "Discuss hosting")}</div>`,
  ),
);
const zip = input(
  "zip",
  "ZIP or postal code",
  "text",
  15,
  'autocomplete="postal-code"',
);
const batchField = `<label>Shipping schedule<select name="batch"><option value="${initialBatch.month}">${batch} · Target</option></select></label>`;
const notes = `<label>Message (optional)<textarea maxlength="1500" name="message"></textarea></label>`;
page(
  "quote",
  "Order your station",
  "Buy a NevaRed 8 with free standard shipping in the contiguous US or request a custom equipment quote.",
  block(`<div class="split buyLayout"><div>${head("NevaRed", "Your order", "Checking your selection…")}<img class="checkoutPhoto" src="/studio/8-hero-480.webp" width="480" height="480" alt="NevaRed 8 charging station"><div class="flow"><h2 id="quoteEstimate" aria-live="polite"></h2><p id="quoteFee">${fee}</p><small>${shippingNotice}</small></div></div>
${form("order", `<div class="orderPick"><label>Station model<select name="model">${choices()}</select></label>` + planSelect() + field("qty", "Quantity", 1, 1, 999) + "</div>" + guest + zip + notes + `<div hidden>${batchField}</div>` + terms, "Continue")}</div>`),
);
const cart = `<div id="cart"></div><div id="cartActions" class="actions">${btn("/checkout/", "Checkout")}${btn("/stations/", "Keep shopping", true)}<button class="plain" id="share">Copy cart link</button></div>`;
page(
  "cart",
  "Your cart",
  "Review equipment, quantities and quote requests.",
  block(head("Shop", "Your cart", shippingNotice) + cart, "narrow"),
);
page(
  "preorder",
  "Station selection",
  "Save or share a station selection and review your hardware estimate.",
  block(
    head("Station selection", "Choose your equipment.", shippingNotice) +
      `<form class="panel stack" id="plan"><label>Station<select name="model">${choices()}<option value="custom">Custom configuration</option></select></label>${planSelect()}${field("units", "Quantity", 1, 1, 999)}<div class="line">Hardware subtotal<output id="total"></output></div><div class="actions"><button class="btn">Add to cart</button><button id="copy" type="button" class="plain">Copy plan link</button></div></form>`,
    "narrow",
  ),
);
page(
  "checkout",
  "Guest checkout",
  "Check your shipping address and order total, then pay by card or request a quote.",
  block(
    head(
      "Your selection",
      "Your order",
      "Checking your selection… " + shippingNotice,
    ) +
      `<div class="split buyLayout"><div><div id="cart"></div><p id="cartFee">${fee}</p><div id="mode"></div></div>${form("order", guest + zip + notes + `<div data-dispatch hidden>${batchField}</div>` + terms, "Continue")}</div>`,
  ),
);
for (const [route, h, desc] of [
  [
    "financing",
    "Financing inquiries",
    "Financing isn’t available yet. Tell us which station and quantity you’re considering. This is not a credit application. Please omit financial details.",
  ],
  [
    "upgrade",
    "Upgrade to Standard",
    `Request an upgrade for one or more Starter stations at ${money(upgrade)} each. Enter the station IDs or locations below. The lower commission applies to future rentals only after confirmation. No payment is collected here.`,
  ],
  [
    "contact",
    "Contact NevaRed",
    "Ask about a station, a venue or an existing request. For an equipment estimate, use the free quote form.",
  ],
  [
    "support",
    "Get support",
    "For setup, parts or a warranty claim, describe what happened and when. Include your order number and model if available. Never send card details or tracking keys.",
  ],
  [
    "bulk",
    "Bulk orders",
    "Include quantities, venue types, target dates and destination ZIP codes. We’ll review equipment and freight together. " +
      shippingNotice,
  ],
]) {
  page(
    route,
    h,
    desc,
    block(
      `<div class="split"><div>${head("NevaRed", h, desc)}<div class="direct">${direct}</div><p><a href="/quote/">Free equipment quote</a> · <a href="/upgrade/">Upgrade a station</a></p><p><a href="/tracking/">Track an existing request</a></p><p><a href="/faq/">Frequently asked questions</a></p></div>${form("message", guest + `<label>${route === "upgrade" ? "Station IDs or locations" : "Message"}<textarea name="message" maxlength="1500" required></textarea></label><small>See our <a href="/privacy/">privacy notice</a>.</small>`, "Submit request")}</div>`,
    ),
  );
}
page(
  "tracking",
  "Order tracking",
  "Review your private order, quote, shipment updates and cancellation options.",
  block(
    head("Order tracking", "Track your request.") +
      form(
        "track",
        input(
          "key",
          "Private tracking key",
          "password",
          80,
          'autocomplete="off"',
        ),
        "View status",
      ) +
      '<div id="record"></div>',
    "narrow",
  ),
);
page(
  "manage",
  "Order management",
  "Authorized NevaRed staff only.",
  block(
    head("Restricted access", "Order management") +
      form(
        "login",
        input(
          "secret",
          "Administrator key",
          "password",
          160,
          'autocomplete="current-password"',
        ),
        "Sign in",
      ) +
      '<div id="dashboard"></div>',
  ),
);
page(
  "faq",
  "Frequently asked questions",
  "Read answers about equipment, fees, dispatch and returns.",
  block(
    head("Support", "Frequently asked questions") + faq(questions),
    "narrow",
  ),
  undefined,
  {
    "@type": "FAQPage",
    mainEntity: questions.map(([name, answer]) => ({
      "@type": "Question",
      name,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer.replace(/<[^>]+>/g, ""),
      },
    })),
  },
);
const articles = {
  about: [
    "About us",
    "Power bank rentals for independent operators and US venues",
    "Choose a station by available space, peak demand and return capacity. You arrange the location and own the hardware you purchase. We help review kit compatibility, shipping and support options.",
    "How we work",
    'We review your location requirements, equipment and delivery details before payment. A quote covers the items listed in writing. <a href="/entrepreneurs/">Explore ownership</a> or <a href="/for-venues/">learn about hosting</a>.',
  ],
  setup: [
    "Installation guide",
    "Before choosing a site",
    "Measure the space and leave room to remove packs, read the display and reach the reader. Check the exact power label, outlet and network coverage. Confirm floor loading, stability, accessibility and mounting with the venue and a qualified installer.",
    "Before service",
    "Use the instructions supplied with your exact kit. Confirm the processor, test rental and return, and verify the displayed rate, deadline, support contact and refund path. Keep damaged packs out of service.",
  ],
  marketplace: [
    "Marketplace",
    "Future network listings",
    'We’re exploring a marketplace for rental networks with verified operating information. Listings and transactions are unavailable. Browse <a href="/stations/">individual stations</a>.',
  ],
};
for (let [route, [title, ...sections]] of Object.entries(articles))
  page(
    route,
    title,
    sections[1].replace(/<[^>]+>/g, "").slice(0, 156),
    block(
      head("NevaRed", title) +
        sections
          .map((s, i) => (i % 2 ? `<p>${s}</p>` : `<h2>${s}</h2>`))
          .join("") +
        btn("/contact/", "Contact us", true),
      "narrow article",
    ),
  );

const policyList = (routes, current) =>
  routes
    .map(
      (route) =>
        `<a href="/${route}/"${route === current ? ' aria-current="page"' : ""}>${policies[route][0]}${arrow}</a>`,
    )
    .join("");
page(
  "policies",
  "Policies and agreements",
  "Review equipment orders, shipping, operator agreements and how NevaRed handles your data.",
  block(
    head("NevaRed", "Policies and agreements", shippingNotice) +
      `<div class="policyGroups">${Object.entries(groups)
        .map(
          ([group, routes]) =>
            `<section class="policyList"><h2>${group}</h2>${policyList(routes)}</section>`,
        )
        .join("")}</div>`,
  ),
);
for (const [group, routes] of Object.entries(groups)) {
  for (const route of routes) {
    const [title, summary, ...sections] = policies[route];
    page(
      route,
      title,
      summary,
      block(
        `<a class="crumb" href="/policies/">← All policies and agreements</a>
        <div class="policyLayout">
          <article class="article">
            ${head(["terms", "warranty", "agreement", "refunds", "shipping", "preorders", "privacy"].includes(route) ? "NevaRed · Updated December 20, 2026" : "NevaRed · Updated December 19, 2026", title, summary)}
            ${sections.map(([heading, detail]) => `<h2>${heading}</h2><p>${detail}</p>`).join("")}
            <h2>Contact NevaRed</h2><div class="direct">${direct}</div><p><a href="/quote/">Free equipment quote</a> · <a href="/upgrade/">Upgrade a station</a></p>
          </article>
          <aside class="policyList" aria-label="Related policies"><h2>${group}</h2>${policyList(routes, route)}</aside>
        </div>`,
        "policyPage",
      ),
    );
  }
}
