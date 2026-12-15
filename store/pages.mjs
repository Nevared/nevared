import config from "../pricing.json" with { type: "json" };
import { details, extras, dollars as money, contact } from "./catalog.js";
const { stations, initialBatch } = config;
const batch = new Date(initialBatch.month + "-01T12:00Z").toLocaleDateString(
  "en-US",
  { month: "long", year: "numeric", timeZone: "UTC" },
);
const links = {
  Shop: {
    stations: "All stations",
    accessories: "Accessories",
    "accessories/power-bank": "Power banks",
    bulk: "Bulk orders",
    cart: "Cart",
  },
  Company: {
    about: "About NevaRed",
    software: "Operator software",
    demo: "Try the demo",
    calculator: "Revenue calculator",
    contact: "Contact",
  },
  Support: {
    support: "Get support",
    tracking: "Track an order",
    setup: "Installation",
    faq: "FAQs",
    warranty: "Warranty",
  },
  Legal: {
    terms: "Terms of service",
    privacy: "Privacy",
    shipping: "Shipping",
    preorders: "Preorder & cancellation",
    refunds: "Refunds",
    agreement: "Software agreement",
  },
};
const icon = (d) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const arrow = icon("M4 12h16m-7-7 7 7-7 7"),
  bag = icon("M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3");
const logo = `<a class="logo" href="/" aria-label="NevaRed home"><span></span>NevaRed</a>`;
const direct = `${contact.email ? `<a href="mailto:${contact.email}">${contact.email}</a>` : ""}${contact.phone ? `<a href="tel:${contact.phone.replace(/[^\d+]/g, "")}">${contact.phone}</a>` : ""}`;
const btn = (url, text, secondary = false) =>
  `<a class="btn ${secondary ? "ghost" : ""}" href="${url}">${text} ${arrow}</a>`;
const img = (id, alt, eager = false) =>
  `<img width="600" height="600" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} src="/media/${id}.webp" alt="${alt}">`;
const faq = (items) =>
  items
    .map(
      ([q, a]) => `<details><summary>${q}</summary><div>${a}</div></details>`,
    )
    .join("");
const head = (label, title, copy = "") =>
  `<div class="intro"><div class="kicker">${label}</div><h1>${title}</h1>${copy ? `<p>${copy}</p>` : ""}</div>`;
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
  )}</div><div class="line low"><small>© 2026 NevaRed</small><a href="#top">Back to top ↑</a></div></div></footer>`;
const header = `<a class="skip" href="#main">Skip to content</a><header id="top"><div class="wrap bar">${logo}<nav id="navigation"><a href="/stations/">Stations</a><a href="/accessories/">Accessories</a><a href="/software/">Software</a><a href="/calculator/">Calculator</a><a href="/support/">Support</a></nav><div class="tools"><a href="/cart/" class="cartlink">${bag} Cart <span id="basket">0</span></a><button aria-label="Open navigation" aria-controls="navigation" aria-expanded="false" id="menu">${icon("M2 6h20M2 12h20M2 18h20")}</button></div></div></header>`;
export const pages = {};
function page(path, title, desc, body, product) {
  const url = "https://nevared.com/" + (path ? path + "/" : "");
  const photo =
    "https://nevared.com/media/" + (product?.photo || "flagship") + ".webp";
  const meta = product
    ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: product.name, description: desc, url, image: photo, brand: { "@type": "Brand", name: "NevaRed" }, ...(product.slots ? { additionalProperty: { "@type": "PropertyValue", name: "Docking bays", value: product.slots } } : {}) })}</script>`
    : "";
  pages[path] =
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | NevaRed</title><meta name="description" content="${desc}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${url}"><meta name="theme-color" content="#090b0c"><link rel="icon" href="/media/mark.png"><link rel="preload" href="/type.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css"><meta property="og:title" content="${title} | NevaRed"><meta property="og:description" content="${desc}"><meta property="og:image" content="${photo}"><meta property="og:url" content="${url}"><meta property="og:type" content="website">${meta}<script type="module" src="/app.js"></script></head><body>${header}<main id="main">${body}</main>${footer}<div role="status" id="toast"></div></body></html>`;
}
const stationLink = (s) => "/stations/" + s + "/";
const cards = (list, cols = 3) =>
  `<div class="cards c${cols}">${list.map(({ slots: s, preorder }) => `<a class="item" href="${stationLink(s)}"><div class="studio">${img(s + "-card", "NevaRed " + s + " station with " + s + " bays")}<small>${s} slots</small></div><div class="line"><h3>NevaRed ${s}</h3>${arrow}</div><p>${details[s][0]} · ${s > 8 ? "Est. " : ""}${money(preorder)}</p></a>`).join("")}</div>`;
const topic = (label, h, copy = "", action = "") =>
  `<div class="sectionHead"><div><div class="kicker">${label}</div><h2>${h}</h2>${copy ? `<p>${copy}</p>` : ""}</div>${action}</div>`;
const block = (content, cl = "") =>
  `<section class="wrap section ${cl}">${content}</section>`;
const choices = stations
  .map(
    (p) =>
      `<option value="${p.slots}">NevaRed ${p.slots} · ${money(p.preorder)}</option>`,
  )
  .join("");
const field = (key, label, value, min, max, step = 1, slider = false) =>
  `<div class="numeric"><label>${label}<input type="number" name="${key}" value="${value}" min="${min}" max="${max}" step="${step}" required></label>${slider ? `<input type="range" aria-label="${label} slider" data-pair="${key}" value="${value}" min="${min}" max="${max}" step="${step}">` : ""}</div>`;
const fee = `The software and service fee is ${config.softwarePercent}% of gross rental revenue. It supports platform access, updates, station management, ongoing development and technical support. Payment processing is separate.`;
const calc = `<div class="split panel calc" id="calculator"><form id="estimate"><label>Station model<select name="model">${choices}</select></label>
${field("count", "Stations", 1, 1, 100, 1, true)}${field("daily", "Daily rentals per station", 4, 0, 100, 1, true)}${field("charge", "Average charge ($)", 5, 0, 50, 0.01, true)}
<details><summary>Advanced assumptions</summary>${field("days", "Operating days per month", 30, 1, 31)}${field("percent", "Processing (%)", config.processingPercent, 0, 100, 0.01)}${field("fixed", "Per rental ($)", config.processingCents / 100, 0, 10, 0.01)}${field("venue", "Venue commission (%)", 0, 0, 100, 0.01)}</details></form>
<div class="numbers"><small>Monthly revenue after fees</small><output id="monthly" aria-live="polite"></output><div class="subnums">${[
  ["daily", "Daily"],
  ["annual", "Annualized"],
  ["cost", "Equipment"],
  ["payback", "Payback"],
]
  .map(([k, l]) => `<div>${l}<strong id="n-${k}"></strong></div>`)
  .join("")}</div><div class="fees">${[
  ["gross", "Monthly gross"],
  ["software", "Software · 10%"],
  ["processing", "Processing"],
  ["commission", "Venue commission"],
]
  .map(([k, l]) => `<div class="line">${l}<span id="n-${k}"></span></div>`)
  .join(
    "",
  )}</div><button class="btn" id="choose">Add to cart ${arrow}</button></div></div>
<p class="note">Illustrative scenario only. Daily means per operating day. Annualized revenue uses 12 identical months. Payback divides hardware cost by monthly revenue after the fees shown. Excludes tax, freight, installation, connectivity, lost batteries, downtime and other costs. No non-return income assumed. Actual demand and processing rates vary.</p>`;
const questions = [
  [
    "What do I own?",
    "You buy the physical station and the equipment listed in your confirmed order. You choose the venue and negotiate any placement fees with its owner. We don’t provide locations or guarantee rentals.",
  ],
  [
    "When will my station ship?",
    `${batch} is our target batch. We’ll confirm the dispatch window, shipping cost and exact kit before payment. A quote request does not reserve stock.`,
  ],
  [
    "Can I set my own rental prices?",
    'That’s the goal of NevaRed Operator. Try location-specific rates and non-return settings in the <a href="/demo/">interactive concept</a>. It uses simulated data.',
  ],
  [
    "What are the ongoing costs?",
    fee +
      " No mandatory monthly software subscription is planned. Your venue, data plan and maintenance costs may vary.",
  ],
  [
    "How does warranty support work?",
    'Ask for the written coverage for your station, power banks and reader before ordering. For help, send the order number and issue through <a href="/support/">support</a>.',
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
const operator = `<div class="split operator"><div><div class="kicker">NevaRed Operator · Beta concept</div><h2>Set the rate for each venue.</h2><p>Try a price change and see what a guest would pay. This example uses simulated rentals.</p><div id="sample-rate">${field("hour", "Hourly rate ($)", 3, 0, 50, 0.25, true)}</div>${btn("/demo/", "Explore the demo", true)}</div><div class="terminal"><div class="line">${logo}<small>DEMO</small></div><p>Harbor Café · 8 slots</p><strong id="sample-display">$3.00 / hour</strong><div class="line"><span>Two-hour rental</span><b id="sample-total">$6.00</b></div><div class="batteryRow"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><small>6 batteries available · Simulated</small></div></div>`;
const closing = block(
  `<div class="cta"><div><div class="kicker">Find your fit</div><h2>Ready for your first station?</h2></div>${btn("/stations/", "Shop stations")}</div>`,
);
const hero = `<section class="hero"><div class="wrap heroGrid"><div class="pitch"><div class="kicker"><i></i> Power bank rental stations</div><h1>Your stations.<br>Your prices.<br><em>Your business.</em></h1><p>Give guests power on the move. Own the equipment, choose your locations and build a rental network at your pace.</p><div class="actions">${btn("/stations/8/", "NevaRed 8 · $" + stations[0].preorder)}<a class="plain" href="/stations/">Shop stations ${arrow}</a></div><small>Preorder price · ${batch} target batch</small></div>
<div class="showcase"><div class="orbit"></div><div class="machine">${img("flagship", "Black eight-slot tabletop station with green docks and tilted touchscreen", true)}</div><div class="caption"><b>NevaRed 8</b><span>08 docks &nbsp; / &nbsp; 10.1″ display</span></div></div></div></section>`;
const steps = [
  ["rent", "Rent", "Guests review the rate and authorize payment."],
  [
    "charge",
    "Charge",
    "A portable power bank keeps their phone charging as they move.",
  ],
  [
    "return",
    "Return",
    "Guests dock the pack at an eligible station and confirm the rental has ended.",
  ],
  [
    "protect",
    "NevaRed Protection",
    "Operators set a return deadline and a disclosed replacement charge. Collection requires consent and may fail.",
  ],
];
page(
  "",
  "Power bank rental stations for your venue",
  "Compare power bank rental stations for cafés, hotels and venues. Explore pricing, estimate revenue and request a US shipping quote.",
  hero +
    block(
      topic(
        "The lineup",
        "Start with the right footprint.",
        "",
        btn("/stations/", "All seven stations", true),
      ) + cards(stations.slice(0, 2), 2),
    ) +
    block(
      topic(
        "The rental experience",
        "Power on the move.",
        "Planned rental flow · Concept illustrations",
      ) +
        `<div class="steps">${steps.map(([id, h, t], i) => `<article>${img(id, h + " illustration")}<small>0${i + 1}</small><h3>${h}</h3><p>${t}</p></article>`).join("")}</div>`,
    ) +
    block(topic("Revenue calculator", "Run your numbers.") + calc) +
    block(operator) +
    block(
      topic("Where it fits", "Meet guests where they stay.") +
        `<div class="venues">${[
          ["Bars & restaurants", "Offer a pickup point near the host stand."],
          [
            "Hotels & gyms",
            "Help visitors stay charged through a workout or a late check-in.",
          ],
          [
            "Events & entertainment",
            "Plan extra return space before doors open.",
          ],
        ]
          .map(([h, t]) => `<article><h3>${h}</h3><p>${t}</p></article>`)
          .join("")}</div>`,
    ) +
    block(
      topic("Common questions", "Before you order.") +
        faq(questions.slice(0, 5)),
      "narrow",
    ) +
    closing,
);
page(
  "stations",
  "Shop rental stations",
  "Compare seven screened power bank stations by price, footprint and capacity.",
  block(
    head(
      "Station store",
      "Choose your capacity.",
      "Compare four to 48 slots. The 4 and 8 have preorder pricing. Larger stations require a configuration quote.",
    ) +
      cards(stations) +
      faq([
        [
          "Preorder and future pricing",
          `<p>Future prices are estimates and may change. Larger model prices are preliminary.</p>${stations.map((x) => `<div class="line"><b>NevaRed ${x.slots}</b><span>${money(x.preorder)} now listed · ${money(x.future)} planned</span></div>`).join("")}`,
        ],
      ]),
  ),
);

const gallery = (id, name, labels) =>
  `<div class="gallery"><button class="studio photo" aria-label="Zoom product image">${img(id + "-0", name + " · " + labels[0], true)}<span>+ Zoom</span></button><div class="thumbs">${labels.map((l, i) => `<button data-image="${id}-${i}" aria-pressed="${!i}">${img(id === 8 && i === 2 ? "flagship" : id + "-" + i, name + " · " + l)}</button>`).join("")}</div><dialog aria-label="Zoomed product view"><button aria-label="Close zoom">Close ×</button><div>${img(id + "-0", name)}</div></dialog><small>Reference images. Screen graphics, finish and reader may vary by configuration.</small></div>`;
const quantity = (id, text) =>
  `<form class="add" data-id="${id}"><label>Quantity<input type="number" min="1" max="999" required value="1" name="qty"></label><button class="btn">${text} ${arrow}</button></form>`;
const shipping =
  "We review delivery eligibility by kit and address. Compact units may qualify for standard ground in the contiguous US. Freight, battery shipments and other destinations require individual review.";
const support =
  'Written terms depend on the confirmed kit. Ask about parts, freight, battery and reader coverage before purchase. <a href="/warranty/">See warranty information</a>.';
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
    pack || "Pack count and capacity depend on the confirmed kit.",
    "Reader, connectors, power supply, service and warranty are confirmed in writing per configuration.",
    "Verify local connectivity, clearance and power before installation. Operator software is in development.",
    "",
    "Reference only. Request a written configuration and freight review before ordering.",
    "https://nevared.com/stations/" + s + "/",
    contact.email + "   •   " + contact.phone,
  ].join("\r\n");
  page(
    "stations/" + s,
    name + " · " + s + "-slot power bank station",
    copy,
    block(`<a class="crumb" href="/stations/">← All stations</a><div class="split product">${gallery(s, name, s === 8 ? ["Angled view with card examples", "Front view", "Reader without cards"] : s >= 32 ? ["Kiosk angle", "Kiosk alternate angle"] : ["Angled view", "Front view", "Alternate configuration"])}<div><div class="kicker">${category} · ${s} slots</div><h1>${name}</h1><p>${copy}</p><div class="price">${money(preorder)} <small>${main ? "Preorder price" : "Preliminary · Quote required"}</small></div><div class="pair"><span>${s} docks</span><span>${screen.split(" ·")[0]}</span></div>
${quantity(s, main ? "Add to cart" : "Request a quote")}<p class="note">${main ? batch + " target batch. Review shipping and availability before payment." : "Select a quantity for a configuration and freight review."}</p>
${faq([
  [
    "Technical specifications",
    `<p>Reference configuration. Final specifications appear on your quote.</p><a href="/stations/${s}/nevared-${s}.txt" download>Download reference specifications (TXT) ↓</a>${specs.map(([k, v]) => `<div class="line"><b>${k}</b><span>${v}</span></div>`).join("")}`,
  ],
  [
    "Package and accessories",
    `One station. ${pack || "Included power bank quantity and capacity will be confirmed separately from the number of slots."} The reference 6,000 mAh pack uses USB-C, Lightning and Micro-USB. Check the dock revision before choosing <a href="/accessories/">replacement packs, a stand or a power supply</a>. Confirm the US plug and adapter on your quote.`,
  ],
  [
    "Payment and software",
    `Confirm the reader, unattended use, network and processor before purchase. ${s === 8 ? "A reader configuration is available for review. " : ""}On-station card acceptance is separate from online checkout. <a href="/software/">NevaRed Operator</a> is in development. Hardware integration is pending.`,
  ],
  [
    "Installation and shipping",
    `${s >= 32 ? "Plan a professional floor installation with access and anchoring review." : "Allow countertop clearance for the screen, batteries and cables."} Arrange power and network access. ${shipping} <a href="/setup/">Setup guide</a>.`,
  ],
  ["Warranty and support", support],
  ["Software fees", fee],
])}</div></div>`) +
      block(
        topic("Compare", "Explore other stations.") +
          cards(stations.filter((x) => x.slots !== s).slice(0, 3)),
      ),
    { name, photo: s + "-0", slots: s },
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
      "Keep your fleet running.",
      "Choose a pack size or send your station model for a compatibility check. We quote accessories individually.",
    ) +
      `<div class="cards c3">${Object.entries(extras)
        .slice(0, -1)
        .map(
          ([k, v], i) =>
            `<article class="panel accessory">${i < 3 ? `<a class="studio" href="/accessories/power-bank/">${img("bank-card", "Reference replacement battery")}<small>× ${[1, 5, 10][i]}</small></a>` : ""}<h2>${v}</h2><p>${[packText, "Request a small replenishment kit for a single venue.", "Compare bulk replacements for matching docks.", "Match input, polarity, connector and US plug to your station label.", "Confirm base dimensions, mounting and stability before ordering.", "Check reader certification, processor and mounting location for your region."][i]}</p>${quantity(k, "Add for quote")}</article>`,
        )
        .join("")}</div>`,
  ),
);
page(
  "accessories/power-bank",
  "Replacement power bank",
  "Review the reference battery, connector types and replacement options.",
  block(
    `<div class="split product">${gallery("bank", "Power bank", ["Black cable side", "Green cable side example", "Green front example"])}<div>${head("Accessories", "Replacement power bank", packText)}<p>6,000 mAh reference pack · 141 × 68 × 17 mm · USB-C, Micro-USB and Lightning. Confirm cable output and color before ordering. Green is a finish example.</p>${quantity("bank", "Add for quote")}<p>Replacement pricing is separate from any non-return charge to a renter. Shipping eligibility depends on lithium battery restrictions.</p>${btn("/accessories/", "Five and ten packs", true)}</div></div>`,
  ),
  { name: "Replacement power bank", photo: "bank-0" },
);
page(
  "calculator",
  "Rental revenue calculator",
  "Calculate illustrative rental revenue after payment, service and venue fees.",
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
            "Choose a deadline and replacement charge. The guest must agree before the rental starts. A card authorization may expire or fail. This feature is in development and does not guarantee payment or provide insurance.",
          ],
          ["Platform and service fees", fee],
        ]),
    ),
);
page(
  "demo",
  "Operator demo",
  "Change sample rental rates and explore a simulated station dashboard.",
  block(
    `<div class="line"><div class="kicker">Beta concept · Simulated data</div><button class="plain" id="reset">Reset demo</button></div><h1 class="demoTitle">NevaRed Operator</h1><div class="panel demo"><div class="tabs">${["Overview", "Rentals", "Stations", "Pricing", "Locations"].map((t) => `<button>${t}</button>`).join("")}</div><div class="line"><label>Location<select id="location"></select></label><label>Station<select id="device"></select></label></div><div id="demoBody"></div></div>`,
  ),
);
const input = (name, label, type = "text", max = 120, extra = "") =>
  `<label>${label}<input name="${name}" type="${type}" required maxlength="${max}" ${extra}></label>`;
const guest =
  input("name", "Full name", "text", 90, 'autocomplete="name"') +
  input("email", "Email", "email", 190, 'autocomplete="email"');
const address =
  input("street", "Street address") +
  input("city", "City") +
  `<div class="line">${input("state", "State / region", "text", 60)}${input("zip", "Postal code", "text", 15)}</div>` +
  input("country", "Country code", "text", 2, 'value="US"');
const form = (id, fields, cta) =>
  `<form class="panel stack" method="post" id="${id}">${fields}<button class="btn" disabled>${cta} ${arrow}</button><div role="status"></div></form>`;
const terms = `<label class="consent"><input type="checkbox" required name="agree"> <span>I’ve read the <a href="/preorders/">preorder terms</a>, <a href="/privacy/">privacy notice</a> and <a href="/agreement/">software fees</a>. This request is free.</span></label>`;
const cart = `<div id="cart"></div><div id="cartActions" class="actions">${btn("/checkout/", "Review checkout")}${btn("/stations/", "Keep shopping", true)}<button class="plain" id="share">Copy cart link</button></div>`;
page(
  "cart",
  "Your cart",
  "Review equipment, quantities and quote requests.",
  block(head("Shop", "Your cart") + cart, "narrow"),
);
page(
  "preorder",
  "Station selection",
  "Save or share a station selection and review your hardware estimate.",
  block(
    head("Station selection", "Choose your equipment.") +
      `<form class="panel stack" id="plan"><label>Station<select name="model">${choices}<option value="custom">Custom configuration</option></select></label>${field("units", "Quantity", 1, 1, 999)}<div class="line">Hardware subtotal<output id="total"></output></div><div class="actions"><button class="btn">Add to cart</button><button id="copy" type="button" class="plain">Copy plan link</button></div></form>`,
    "narrow",
  ),
);
page(
  "checkout",
  "Guest checkout",
  "Submit your equipment selection for batch availability, address, shipping and tax review.",
  block(
    head(
      "Guest checkout",
      "Shipping review",
      "Select a target batch. We’ll review availability, shipping and applicable tax before payment. A request does not reserve stock.",
    ) +
      `<div class="split"><div><div id="cart"></div><p>${fee}</p><div id="mode"></div></div>${form("order", guest + address + `<label>Target batch<select name="batch"><option value="${initialBatch.month}">${batch} · Target</option></select></label><label>Configuration or delivery notes<textarea maxlength="1500" name="message"></textarea></label>` + terms, "Request a quote")}</div>`,
  ),
);
for (const [route, h, desc] of [
  [
    "contact",
    "Contact NevaRed",
    "Tell us about your venue, station questions or purchase plans.",
  ],
  [
    "support",
    "Get support",
    "Include your order number and station model if available. Never send card details or tracking keys.",
  ],
  [
    "bulk",
    "Bulk orders",
    "Include quantities, venue types, target dates and destination ZIP codes. We’ll review equipment and freight together.",
  ],
]) {
  page(
    route,
    h,
    desc,
    block(
      `<div class="split"><div>${head("NevaRed", h, desc)}<div class="direct">${direct}</div><p><a href="/tracking/">Track an existing request</a></p><p><a href="/faq/">Frequently asked questions</a></p></div>${form("message", guest + `<label>Message<textarea name="message" maxlength="1500" required></textarea></label><small>See our <a href="/privacy/">privacy notice</a>. Use fictional details on staging.</small>`, "Submit request")}</div>`,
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
);
const articles = {
  about: [
    "About NevaRed",
    "We help US venue owners and independent operators plan power bank rentals.",
    "Choose a station by available space, peak demand and return capacity. You arrange the location and own the hardware you purchase. We help review kit compatibility, shipping and support options.",
    'Start with the <a href="/stations/">station comparison</a> or explore our planned <a href="/demo/">operator tools</a>.',
  ],
  setup: [
    "Installation guide",
    "Before choosing a site",
    "Measure the space and leave room to remove packs, read the display and reach the reader. Check the exact power label, outlet and network coverage. Confirm floor loading, stability, accessibility and mounting with the venue and a qualified installer.",
    "Before service",
    "Use the instructions supplied with your exact kit. Confirm the processor, test rental and return, and verify the displayed rate, deadline, support contact and refund path. Keep damaged packs out of service.",
  ],
  terms: [
    "Terms of service",
    "Website use",
    "Product pages show reference configurations. We confirm the kit, destination and terms before accepting a paid order. A request alone creates no purchase or stock reservation.",
    "Operating a station",
    'You arrange a suitable location and permissions. We provide no promise of placement, customer traffic, rental activity or earnings. Prices are in US dollars. Review the <a href="/agreement/">software agreement</a> and <a href="/preorders/">preorder policy</a> before purchase.',
  ],
  privacy: [
    "Privacy notice",
    "What we collect",
    "Cart items stay in your browser. A shared cart link contains only items and quantities. We store details you submit for quotes, shipping, support and orders. Keep your private order link secure.",
    "How we use it",
    'We use order records to respond, prevent abuse, fulfill requests and maintain required records. Cloudflare provides hosting. When enabled, Stripe handles card data and delivery providers receive necessary shipping or message details. No advertising trackers are enabled. Request access, correction or deletion through <a href="/contact/">contact</a>. Legal retention requirements may apply.',
  ],
  shipping: [
    "Shipping policy",
    "Delivery review",
    shipping,
    "Dispatch",
    "We plan to consolidate orders, inspect and configure equipment in the US, then ship domestically. Your approved quote specifies the dispatch window. Inspect the shipment on arrival and report damage through support. Contact us before returning any battery.",
  ],
  preorders: [
    "Preorders and cancellations",
    "Before payment",
    batch +
      " is a target. Check your final kit, total charges and dispatch dates before checkout. Payment covers the full approved preorder. Capacity is held during checkout.",
    "Changes to dispatch",
    'If we cannot ship on time, we’ll provide the revised date and a choice to accept the delay or cancel for a full refund. We require express consent to extend the deadline. Cancel an unshipped preorder from <a href="/tracking/">tracking</a> or contact support.',
  ],
  refunds: [
    "Refund policy",
    "Unshipped preorders",
    "A canceled paid preorder is refunded in full to the original payment method. Your order record distinguishes a pending refund from a completed one. Your bank controls posting time.",
    "After dispatch",
    "Report defects or delivery issues to support with the order number. We’ll review the written terms and applicable rights, then provide safe return instructions. Do not send lithium batteries without an approved return method.",
  ],
  warranty: [
    "Warranty and support",
    "Confirm the scope",
    support.replace(/ <a.*$/, "") +
      " Request the duration, exclusions, labor and return shipping terms for each component.",
    "Getting help",
    "Share your model, purchase reference and a description of the fault. Avoid using damaged or swollen packs. Contact us before returning a unit.",
  ],
  agreement: [
    "Operator software agreement",
    "Service terms for review",
    fee +
      " This fee applies to rentals, not station purchases. No mandatory monthly software subscription is planned.",
    "Operator responsibilities",
    "Pricing, station monitoring and protection settings are planned capabilities. Actual availability depends on hardware and payment approval. Display all charges, return rules and deadlines before authorization. Non-return charges require consent and may fail. The demonstration uses fictional data. Review final service terms before activation.",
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
