import { config, money, month, modes, compact, terms } from "./store.mjs";
const { stations, softwarePercent, processingPercent, processingCents } =
  config;
export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const price = (p) => money(p.preorder * 100);
const arrow = '<span aria-hidden="true">↗</span>';
const link = (url, label, cls = "") =>
  `<a class="btn ${cls}" href="${url}">${label} ${arrow}</a>`;
const fees = `NevaRed charges ${softwarePercent}% of gross rental revenue. Stripe processing fees are separate. No mandatory monthly software subscription is planned.`;
const nav = `<a href="/#stations">Stations</a><a href="/#how">How it works</a><a href="/#calculator">Revenue calculator</a><a href="/marketplace">Marketplace</a>`;
const brand =
  '<a href="/" class="brand" aria-label="NevaRed home"><i></i>NevaRed</a>';
const calendar =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6M17 2v6M3 11h18M7 15h3"/></svg>';
const batchesFor = (bs, n) => bs.filter((b) => Object.hasOwn(b.products, n));
const featured = (bs, n) =>
  batchesFor(bs, n).find(
    (b) => b.enabled && b.cutoff >= new Date().toISOString().slice(0, 10),
  ) || batchesFor(bs, n)[0];
export function page(title, body, bs = [], n = 8, description = fees) {
  const b = featured(bs, n);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | NevaRed</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#080a09"><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head>
 <body><a class="skip" href="#main">Skip to content</a>
 ${b ? `<a class="banner" href="/preorder?slots=${n}">${calendar}<strong>${month(b.month)} Preorder Batch</strong><span>Private preview · Dispatch subject to confirmation</span> →</a>` : ""}
 <header><div class="wrap line">${brand}<nav id="nav">${nav}</nav>${link("/preorder?slots=" + n, "Preorder", "small")}<button type="button" id="menu" aria-controls="nav" aria-expanded="false" aria-label="Navigation">☰</button></div></header>
 <main id="main">${body}</main><footer><div class="wrap">${brand}<p>${fees}</p><a href="/terms">Preorder terms & privacy</a>　<a href="/quote">Request a quote</a><p>© NevaRed · Private preview only. Live orders are closed.</p></div></footer></body></html>`;
}
const comparison = `<div class="compare"><h3>Compare station prices</h3><p>Future prices are plans. Prices for 12 slots and above are preliminary and require a quote.</p>
 <table><thead><tr><th>Slots</th><th>Preorder</th><th>Planned future</th><th>Details</th></tr></thead><tbody>
 ${stations.map((p) => `<tr><th>${p.slots}</th><td>${price(p)}</td><td>${money(100 * p.future)}</td><td><a href="${p.photo ? "/stations/" + p.slots : "/quote?slots=" + p.slots}">${p.photo ? "View" : "Quote"} ↗</a></td></tr>`).join("")}</tbody></table>
 <p>Need a larger or specialized station? <a href="/quote">Request a quote ↗</a></p></div>`;
const stationCopy = (n) =>
  n === 8
    ? "Give guests eight places to pick up or return a power bank at a busy counter."
    : "Start with four slots at a café, reception desk or smaller venue.";
const calculator = `<section id="calculator" class="wrap split"><div><small>Revenue calculator</small><h2>What could you keep?</h2><p>${fees}</p><p>Try your own numbers. This example only deducts the two fees shown. It excludes other expenses and taxes.</p></div>
 <form class="panel calc" data-fee="${softwarePercent}"><div class="pair"><label>Monthly rentals<input name="rentals" type="number" min="0" max="1000000" value="100" required></label><label>Average rental ($)<input name="amount" type="number" step=".01" min=".01" max="1000" value="5" required></label>
 <label>Stripe rate (%)<input name="rate" type="number" step=".01" min="0" max="100" value="${processingPercent}" required></label><label>Fixed fee per rental ($)<input name="fixed" type="number" min="0" max="100" step=".01" value="${processingCents / 100}" required></label></div>
 <p>Sample processing rate. Use your Stripe agreement.</p>
 <div aria-live="polite">${["Gross revenue", "Stripe processing", "NevaRed software (" + softwarePercent + "%)", "After fees / month"].map((t) => `<div class="line">${t}<output>—</output></div>`).join("")}</div></form></section>`;
export function home(bs) {
  const p = stations[0],
    b = featured(bs, 8);
  return page(
    "Portable Power Bank Rental Stations",
    `
 <div class="stage"><div class="wrap hero">
 <div class="pitch"><small><b></b> Power bank rental stations</small><h1>Build your own<br>power bank<br><em>rental network.</em></h1>
 <p>Offer portable charging at your venue. Start with one station and expand as demand grows.</p>
 <div class="actions">${link("/preorder?slots=8", "Preorder 8-slot · " + price(p))}<a class="btn ghost" href="#stations">Compare stations ↓</a></div>
 <div class="fine">Private preview · No live payments</div></div>
 <div class="showcase"><div class="orbit"></div><div class="machine"><img fetchpriority="high" width="600" height="600" src="/eight.webp" alt="Black eight-slot touchscreen power bank rental station"></div>
 <a class="caption" href="/stations/8"><strong>NevaRed 8</strong> <span>8-slot station</span> ${arrow}</a></div>
 </div></div>
 <div class="strip"><div class="wrap points">${[
   [softwarePercent + "%", "Software fee on gross rentals"],
   ["Stripe processing", "Billed separately"],
   ["Monthly subscription", "No mandatory plan proposed"],
 ]
   .map(([h, t]) => `<div><strong>${h}</strong><span>${t}</span></div>`)
   .join("")}</div></div>
 <section id="stations" class="wrap"><small>Station lineup</small><h2>Choose your starting point.</h2><div class="pair">${stations
   .slice(0, 2)
   .map(
     (p) =>
       `<article><a class="photo" href="/stations/${p.slots}"><img loading="lazy" src="/${p.photo}.webp" alt="${p.slots}-slot station"></a><div class="pad"><small>${p.slots === 8 ? "Flagship" : "Compact"}</small><h3>${p.slots}-slot station</h3><p>${stationCopy(p.slots)}</p>${link("/stations/" + p.slots, "View station · " + price(p), "ghost")}</div></article>`,
   )
   .join("")}</div>
 <p class="fine">Preview photos show example screens and payment hardware. Final configurations may vary.</p>${comparison}</section>
 <div class="strip"><section class="wrap" id="how"><small>How it works</small><h2>From checkout to return.</h2>
 <div class="steps">${[
   [
     "Choose a rental",
     "Guests review the rate and authorize payment at the station.",
   ],
   [
     "Power up",
     "They take a portable power bank and charge while they’re on the move.",
   ],
   [
     "Dock to finish",
     "Guests return the power bank to an available slot at a participating station.",
   ],
 ]
   .map(
     ([h, t], i) =>
       `<div><small>0${i + 1}</small><h3>${h}</h3><p>${t}</p></div>`,
   )
   .join(
     "",
   )}</div><p class="fine">Planned rental experience. Payment and return options are under review.</p></section></div>
 ${calculator}<div class="strip"><section class="wrap"><small>Preorder your NevaRed station</small><h2>${b ? "Reserve your place in our " + month(b.month).split(" ")[0] + " batch." : "Plan your first station."}</h2><p>We group preorders, then inspect and configure each station in the US before dispatch. Timing and shipping costs require confirmation.</p>${link("/preorder", "Preview preorder")}</section></div>`,
    bs,
    8,
    `Compare NevaRed portable power bank rental stations. Explore the flagship 8-slot model at ${price(p)}, review fees and estimate rental revenue.`,
  );
}
export function product(p, bs) {
  const n = p.slots,
    b = featured(bs, n);
  return page(
    n + "-slot power bank rental station",
    `<section class="wrap split"><div><div class="photo"><img src="/${p.photo}.webp" alt="${n}-slot station"></div>${n === 8 ? '<div class="actions"><button class="ghost" data-image="eight">Station</button><button class="ghost" data-image="detail">Reader example</button></div>' : ""}<p class="fine">Illustrative screen and reader. Final payment hardware and included power banks are subject to confirmation.</p></div><div><small>${n === 8 ? "Flagship" : "Compact"} / NevaRed ${n}</small><h1>${n}-slot rental station</h1><p>${stationCopy(n)}</p><p>Planned configuration includes a 10.1-inch touchscreen and a black enclosure.</p><h3>${price(p)} preorder</h3><p>Planned future price ${money(100 * p.future)}</p><p>${fees}</p>${link("/preorder?slots=" + n, "Preorder your station")}<p class="fine">${b ? month(b.month) + " target batch. " : ""}Dispatch and shipping require confirmation.</p></div></section><div class="wrap">${comparison}</div>`,
    bs,
    n,
    stationCopy(n) + " " + fees,
  );
}
export const box = (title, content) =>
  `<section class="wrap narrow"><small>Private preview</small><h1>${title}</h1>${content}</section>`;
export const policy = `<h3>Preorder terms</h3><p>This private test simulates full payment up front, including reviewed shipping. No real order or shipment will be created. The batch month is a target. The dispatch window covers shipment from the US, not arrival.</p><p>Cancel before dispatch for a full refund to the original payment method. If dispatch slips, we will request consent to a new window. Declining or missing the response deadline triggers cancellation and a full refund.</p><p>${fees}</p><h3>Preview privacy</h3><p>Use fictitious details only. The local preview stores your contact details, address, order history and email previews. Stripe test checkout receives the test email, order reference and purchase details when connected. Keep the order link private.</p>`;
export const field = (key, label, type = "text", attr = "required") =>
  `<label>${label}<input name="${key}" type="${type}" ${attr}></label>`;
export const hidden = (k, v) =>
  `<input type="hidden" name="${k}" value="${esc(v)}">`;
export function preorder(bs, n, quote) {
  const selected = stations.find((p) => p.slots === n);
  const choices = quote
    ? [...stations, { slots: "custom" }]
    : stations.slice(0, 2);
  return page(
    quote ? "Request a quote" : "Preorder your station",
    box(
      quote ? "Request a quote" : "Preorder your NevaRed station",
      `
 <p>Use sample details only. This private preview saves a local request. It does not reserve inventory or take real payments.</p>
 <form method="post" class="panel" id="request" action="/request">
 <div class="choice"><img id="thumbnail" hidden width="96" height="96" alt=""><label>Station<select name="slots">${choices.map((p) => `<option value="${p.slots}" data-photo="${p.photo || ""}" data-price="${p.preorder || 0}" ${(selected?.slots || "custom") === p.slots ? "selected" : ""}>${p.preorder ? p.slots + "-slot station · " + price(p) : "Larger or specialized station"}</option>`).join("")}</select></label></div>
 <div class="pair">${field("qty", "Quantity", "number", 'value="1" min="1" max="999" required')}<label>Network setup<select name="setup">${modes.map((m) => `<option>${m}</option>`).join("")}</select></label></div>
 <label>Target batch<select name="batch">${bs.map((b) => `<option value="${b.id}" data-models="${Object.keys(b.products)}" data-active="${b.enabled && b.cutoff >= new Date().toISOString().slice(0, 10)}">${month(b.month)} · ${b.enabled && b.cutoff >= new Date().toISOString().slice(0, 10) ? "Dispatch " + b.start + " to " + b.end + " · Cutoff " + b.cutoff + " UTC" : "Schedule under review"}</option>`).join("")}<option value="">Separate quote</option></select></label>
 <p id="timing" aria-live="polite"></p>
 ${quote ? field("notes", "Configuration or venue requirements (optional)", "text", 'maxlength="300"') : ""}
 <h3>Shipping details</h3><div class="pair">${field("name", "Full name") + field("email", "Email", "email")}</div>${field("street", "Street and suite")}<div class="pair">${field("city", "City") + field("state", "State code or region") + field("zip", "ZIP or postal code") + field("country", "Country code", "text", 'value="US" maxlength="2" minlength="2" required')}</div>
 <p>Alaska, Hawaii, US territories, international destinations and larger machines require separate quotes. Compact ground service depends on destination approval.</p>
 <div class="line">Station subtotal <output></output></div><p>${fees}</p>
 <button>Review shipping and price →</button></form>`,
    ),
    bs,
    selected?.slots || 8,
  );
}

const form = (url, html, button) =>
  `<form method="post" action="${url}">${html}<button>${button}</button></form>`;
const summary = (
  o,
) => `<small>${o.number} / ${o.status}</small><h3>${o.qty} × ${o.slots ? o.slots + "-slot" : "Specialized"} station</h3>
${o.notes ? "<p>Requested configuration — " + esc(o.notes) + "</p>" : ""}
<p>${o.setup} · ${o.batch ? month(o.batch.month) : "Separate quote"}<br>${esc(o.name)} · ${esc(o.email)}<br>${esc([o.street, o.city, o.state, o.zip, o.country].join(", "))}</p>
<div class="line">Hardware<strong>${o.unit ? money(o.unit * o.qty) : "Quote required"}</strong></div>
${o.commitment ? `<div class="line">${o.commitment.service}<strong>${money(o.shipping)}</strong></div><div class="line">Total (USD)<strong>${money(o.total)}</strong></div><p>Expected dispatch from ${o.commitment.start} to ${o.commitment.end} UTC.</p>` : "<p>Shipping and dispatch need separate confirmation. No payment is due.</p>"}`;
export function orderView(o) {
  const url = "/order/" + o.id + "/",
    post = (action, btn, html = "") => form(url + action, html, btn);
  let content = "";
  if (o.status === "review")
    content =
      policy +
      post(
        "checkout",
        o.provider === "stripe"
          ? "Pay in Stripe test mode"
          : "Simulate full payment",
        `<label><input type="checkbox" required name="terms" value="${terms}"> I accept the preorder terms, shipping charge and dispatch window.</label>`,
      );
  if (o.status === "quote")
    content =
      "<p>Request saved locally. Save this private link to check for an updated quote.</p>";
  if (["quote", "review"].includes(o.status))
    content += post("cancel", "Cancel request");
  if (o.status === "pending")
    content =
      '<p>Awaiting confirmation from Stripe. Refresh to check status.</p><a href="/order/' +
      o.id +
      '">Refresh order status</a>' +
      post("expire", "Cancel unpaid checkout");
  if (o.status === "delay")
    content =
      `<p>${esc(o.proposal.reason)}<br>New dispatch proposal: ${o.proposal.start} to ${o.proposal.end}. Accept by ${o.proposal.reply} UTC or we will cancel and refund in full.</p>` +
      post("accept", "Accept revised dispatch", hidden("end", o.proposal.end));
  if (["paid", "delay"].includes(o.status))
    content += post("refund", "Cancel and refund " + money(o.total));
  if (o.status === "refund failed")
    content =
      "The test refund failed. The operator must reconcile this payment in Stripe.";
  if (o.status === "dispatched")
    content = "Tracking reference " + esc(o.tracking);
  const title =
    {
      paid: "Preorder confirmed",
      refunded: "Refund confirmed",
      cancelled: "Request cancelled",
      quote: "Shipping review requested",
      delay: "Review your new window",
    }[o.status] || "Order review";
  return page(
    title,
    box(
      title,
      `<div class="panel">${summary(o)}${content}</div><p>Test environment only. Confirmation emails stay in the local outbox.</p>`,
    ),
  );
}
function editor(b) {
  return `<details><summary>${b.month ? month(b.month) + " / " + (b.enabled ? "Enabled for testing" : "Disabled") : "Create a batch"}</summary>${form(
    "/admin/batch",
    hidden("id", b.id) +
      hidden("revision", b.revision) +
      [
        ["month", "Batch month"],
        ["cutoff", "Order cutoff (UTC)"],
        ["start", "Dispatch from"],
        ["end", "Dispatch through"],
      ]
        .map(([k, l]) =>
          field(
            k,
            l,
            k === "month" ? "month" : "date",
            `value="${b[k] || ""}"`,
          ),
        )
        .join("") +
      "<p>Choose products and enter total units. Larger models stay quote-only.</p>" +
      stations
        .map(
          ({ slots: n }) =>
            `<div class="pair"><label><input type="checkbox" name="p${n}" ${Object.hasOwn(b.products, n) ? "checked" : ""}>${n} slots</label><input type="number" name="qty${n}" min="1" aria-label="${n}-slot capacity" value="${b.products[n] ?? ""}"></div>`,
        )
        .join("") +
      `<label><input type="checkbox" name="enabled" ${b.enabled ? "checked" : ""}> Enable test checkout</label>`,
    "Save batch",
  )}</details>`;
}
export function admin(store, provider) {
  const cards = store
    .orders()
    .map((o) => {
      const post = (action, btn, html = "") =>
        form("/admin/" + action, hidden("id", o.id) + html, btn);
      let controls = "";
      if (
        o.status === "quote" &&
        compact(o.slots) &&
        store
          .batches()
          .some(
            (b) =>
              b.id === o.batch?.id &&
              b.enabled &&
              Object.hasOwn(b.products, o.slots),
          )
      )
        controls = post(
          "approve",
          "Approve test shipping",
          field(
            "rate",
            "Ground charge per machine ($)",
            "number",
            'min="0" step=".01" required',
          ) +
            '<label><input type="checkbox" name="confirm" required> Confirm this street address, eligible ground service and rate for this test.</label>',
        );
      if (o.status === "paid")
        controls =
          post(
            "delay",
            "Propose delay",
            field("reason", "Reason") +
              field("start", "New start", "date") +
              field("end", "New end", "date") +
              field("reply", "Respond by", "date"),
          ) +
          post(
            "dispatch",
            "Mark dispatched",
            field("tracking", "Tracking reference"),
          );
      if (["delay", "paid", "refunding"].includes(o.status))
        controls += post("refund", "Issue full test refund");
      return `<details><summary>${o.number} / ${o.status}</summary>${summary(o)}<a href="/order/${o.id}">Open customer view ↗</a>${controls}</details>`;
    })
    .join("");
  return page(
    "Administration",
    box(
      "Batch dashboard",
      `<p>Local test mode · ${provider}. No live charges. Editing a batch invalidates unpaid review links. Paid orders keep their original commitments.</p>
 <h3>Fulfillment batches</h3>${store.batches().map(editor).join("")}${editor({ products: {} })}
 <h3>Preorders and quotes</h3>${cards || "<p>No test orders.</p>"}
 <h3>Email outbox</h3>${
   store.db
     .prepare("SELECT * FROM mail ORDER BY id DESC")
     .all()
     .map(
       (m) =>
         `<details><summary>${esc(m.subject)}</summary><p>${esc(m.recipient)}</p><pre>${esc(m.body)}</pre></details>`,
     )
     .join("") || "<p>No messages yet.</p>"
 }${form("/admin/logout", "", "Sign out")}`,
    ),
  );
}
