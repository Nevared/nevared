// Only this storefront export is hosted. Never publish the local server root.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { home, product, page, box } from "./views.mjs";
import { config, month } from "./store.mjs";
import { DatabaseSync } from "node:sqlite";
const here = fileURLToPath(new URL(".", import.meta.url));
const dist = here + "dist/";
const dbFile = here + ".local/preview.db";
let batchList = [config.initialBatch];
if (process.env.LOCAL_BATCH_PREVIEW === "1" && fs.existsSync(dbFile)) {
  const db = new DatabaseSync(dbFile, { readOnly: true });
  batchList = db
    .prepare("SELECT data FROM batches")
    .all()
    .map(({ data }) => JSON.parse(data))
    .sort((a, b) => a.month.localeCompare(b.month));
  db.close();
}
// Only explicitly selected batch months may be advertised. Never include test schedules or quantities.
const announced = process.argv.slice(2);
if (!announced.length) announced.push(config.initialBatch.month);
const batches = batchList
  .filter((b) => announced.includes(b.month))
  .map(({ month, products }) => ({
    month,
    products: Object.fromEntries(Object.keys(products).map((n) => [n, null])),
  }));
if (!batches.length) throw Error("Check approved batch months.");
const { stations, softwarePercent } = config;
const planner = page(
  "Station planner",
  box(
    "Plan your preorder",
    `
<p>Choose a station and quantity to estimate your hardware cost. Preorders are closed, and no payment is due.</p>
<div id="plan" class="panel">
<div class="choice"><img id="thumbnail" alt="" hidden width="90" height="90"><label>Station<select id="model">${stations
      .map(
        (p) =>
          `<option data-price="${p.preorder}" data-photo="${p.photo || ""}" value="${p.slots}" data-batch="${batches
            .filter((b) => Object.hasOwn(b.products, p.slots))
            .map((b) => month(b.month))
            .join(", ")}">${p.slots}-slot station</option>`,
      )
      .join(
        "",
      )}<option value="custom">Specialized station</option></select></label></div>
<label>Number of stations<input id="units" type="number" min="1" max="999" value="1" required inputmode="numeric"></label>
<div aria-live="polite"><div class="line">Price per station<output id="unit"></output></div><div class="line">Hardware subtotal<output id="total"></output></div><p id="window"></p></div>
<p>Shipping and taxes are excluded. All destinations require shipping confirmation. Larger machines and destinations outside the contiguous US require a separate quote.</p>
<button id="copy" type="button">Copy plan link</button><p role="status" id="notice"></p>
</div>
<h3>How the batch works</h3><p>We plan to group orders by batch, then inspect and configure stations in the US before shipping. We’ll confirm dispatch dates, hardware and shipping costs before accepting payments.</p>
<a class="btn ghost" href="/#calculator">Estimate monthly rentals</a>`,
  ),
  batches,
);
const marketplace = page(
  "Marketplace",
  box(
    "Marketplace",
    `
<h3>Coming later</h3><p>We’re planning a place to buy and sell established power bank rental networks. Buyers will be able to review verified business performance before making an offer.</p><p>Listings and transactions are currently closed.</p><a class="btn" href="/#stations">Explore stations</a>`,
  ),
  batches,
);
const info = page(
  "Preorder information",
  box(
    "Preorder information",
    `
<details open><summary>When will stations ship?</summary><p>The batch month is a planning target. Cutoff dates, dispatch windows and shipping charges still need confirmation. No orders or reservations are being accepted.</p></details>
<details><summary>What does the software cost?</summary><p>NevaRed charges ${softwarePercent}% of gross rental revenue. Stripe processing fees are separate. We don’t plan to require a monthly subscription.</p></details>
<details><summary>What does the hardware price cover?</summary><p>The planner shows a station subtotal before taxes and shipping. The photos illustrate possible screens and readers. Final reader and power bank configurations are under review.</p></details>
<details><summary>What happens to my estimates?</summary><p>The calculator runs in your browser. The link you copy from the planner includes the station size and quantity you selected. This preview does not collect addresses or payment details.</p></details>
<div class="actions"><a class="btn" href="/preorder/">Plan your preorder</a></div>`,
  ),
  batches,
);
const pages = {
  "": home(batches),
  preorder: planner,
  marketplace,
  terms: info,
};
for (const p of stations.filter((p) => p.photo))
  pages["stations/" + p.slots] = product(p, batches);
const files = new Map();
for (const [route, src] of Object.entries(pages)) {
  const value = src
    .replaceAll(
      "Private preview · Dispatch subject to confirmation",
      "Target batch · Dates pending",
    )
    .replaceAll(
      "Private preview only. Live orders are closed.",
      "Product preview. Orders are closed.",
    )
    .replaceAll(
      "Private preview · No live payments",
      "Planned preorder price. Orders are not yet open.",
    )
    .replaceAll("Private preview", "NevaRed preview")
    .replaceAll("Preorder terms & privacy", "Preorder information")
    .replaceAll("Request a quote", "Plan a custom order")
    .replaceAll("Preorder your station", "Plan your preorder")
    .replaceAll("Preorder 8-slot ·", "8-slot station ·")
    .replaceAll("Preview preorder", "Plan your preorder")
    .replaceAll("Reserve your place in our ", "Prepare for our ")
    .replaceAll(">Preorder <span", ">Plan preorder <span")
    .replaceAll("Future prices are plans.", "Future prices are estimates.")
    .replaceAll("Quote ↗", "Estimate")
    .replaceAll('href="/quote"', 'href="/preorder?slots=custom"')
    .replaceAll('href="/quote', 'href="/preorder')
    .replace(
      /href="\/(stations\/[48]|preorder|marketplace|terms)(?=["?])/g,
      'href="/$1/',
    )
    .replaceAll('<span aria-hidden="true">↗</span>', "")
    .replace(/[↓↗→]/g, "")
    .replaceAll('type="number"', 'type="number" inputmode="decimal"')
    .replace('inputmode="decimal" min="1"', 'min="1"')
    .replace(
      "<head>",
      '<head><link rel="icon" href="/brand.png"><meta property="og:site_name" content="NevaRed"><meta property="og:type" content="website">',
    );
  if (
    /\/admin|\/request|stripe\.com|private preview|\.local|supplier|wholesale|\b(?:post|email|password)\b|free shipping|in stock|[0-9]% off/i.test(
      value,
    )
  )
    throw Error("Inspect public page " + route);
  files.set((route ? route + "/" : "") + "index.html", value);
}
for (const name of ["brand.png", "eight.webp", "four.webp", "detail.webp"])
  files.set(name, fs.readFileSync(here + "public/" + name));
const read = (n) => fs.readFileSync(here + "public/" + n, "utf8");
files.set("style.css", read("style.css") + "\n" + read("preview.css"));
files.set(
  "app.js",
  read("app.js").split("const req =")[0] + "\n" + read("preview.js"),
);
files.set("robots.txt", "User-agent: *\nDisallow: /\n");
for (const file of ["_headers", "404.html"]) files.set(file, read(file));
for (const [key, v] of files) {
  const out = dist + key;
  fs.mkdirSync(out.slice(0, out.lastIndexOf("/")), { recursive: true });
  fs.writeFileSync(out, v);
}
const extras = fs
  .readdirSync(dist, { recursive: true })
  .filter((k) => fs.statSync(dist + k).isFile() && !files.has(k));
if (extras.length) throw Error("Unexpected public files " + extras);
console.log("Public file list", Array.from(files.keys()));
