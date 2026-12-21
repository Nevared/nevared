import assert from "node:assert/strict";
import { studioAssets } from "../store/studio.mjs";
import { gunzipSync } from "node:zlib";
import fs from "node:fs";
import config from "../pricing.json" with { type: "json" };
import { pages, stations, listedAsset } from "../store/pages.mjs";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((p) => !fs.statSync("dist/" + p).isDirectory());
const expected = [
  ...stations.map((p) => "downloads/nevared-" + p.slots + ".pdf"),
  "downloads/venue-guide.pdf",
  ...["venue", "service", "equipment"].map(
    (key) => "downloads/" + key + "-schedule.pdf",
  ),
  ...stations.map(
    ({ slots }) => "stations/" + slots + "/nevared-" + slots + ".txt",
  ),
  ...Object.keys(pages).map((k) => (k ? k + "/" : "") + "index.html"),
  ...fs
    .readdirSync("store/media")
    .filter(listedAsset)
    .map((f) => "media/" + f),
  ...studioAssets.filter(listedAsset).map((f) => "studio/" + f),
  "app.js",
  "viewer.js",
  "viewer.css",
  "catalog.js",
  "demo.js",
  "orders.js",
  "manage.js",
  "prices.js",
  "type.woff2",
  "type-license.txt",
  "style.css",
  "robots.txt",
  "sitemap.xml",
  "404.html",
  "_headers",
];
assert.deepEqual(files.sort(), expected.sort());
const read = (k) => fs.readFileSync("dist/" + k, "utf8");
for (const k of files) {
  const s = fs.lstatSync("dist/" + k);
  // Only the user-initiated high-density film can use the larger budget.
  const limit = k === "studio/rental-1320.mp4" ? 1536 * 1024 : 1024 * 1024;
  assert(s.isFile() && s.size > 0 && s.size < limit, k);
  if (k.endsWith(".glb.gz")) {
    const body = gunzipSync(fs.readFileSync("dist/" + k), {
      maxOutputLength: 1024 * 1024,
    });
    assert.equal(body.toString("ascii", 0, 4), "glTF", k);
    assert.equal(body.readUInt32LE(4), 2, k);
    assert.equal(body.readUInt32LE(8), body.length, k);
    const gltf = JSON.parse(
      body.toString("utf8", 20, 20 + body.readUInt32LE(12)),
    );
    assert(![...gltf.buffers, ...gltf.images].some((entry) => entry.uri), k);
    assert(gltf.extensionsRequired.includes("KHR_mesh_quantization"), k);
    assert(s.size < 300000, k);
    continue;
  }
  if (k.endsWith(".mp4")) {
    const body = fs.readFileSync("dist/" + k);
    assert.equal(body.toString("ascii", 4, 8), "ftyp", k);
    assert(
      body.indexOf("moov") > 0 && body.indexOf("moov") < body.indexOf("mdat"),
      k,
    );
    continue;
  }
  if (k.endsWith(".pdf")) {
    assert.equal(
      fs
        .readFileSync("dist/" + k)
        .subarray(0, 5)
        .toString(),
      "%PDF-",
    );
    continue;
  }
  if (/\.(png|webp|avif|woff2)$/.test(k)) continue;
  const txt = read(k);
  assert(
    !/sk_(test|live)_|whsec_|\.local\/|\/admin|localhost|supplier|wholesale|BEGIN .*PRIVATE KEY|free shipping|in stock|ZBJ-|powerbankbj|alibaba\.com|Bajie|\.invalid/i.test(
      txt,
    ),
    k,
  );
  if (k.endsWith(".svg"))
    assert(
      !/<script|<foreignObject|\bon\w+\s*=|(?:xlink:)?href="(?!#)/i.test(txt),
      k,
    );
  if (!k.endsWith("html")) continue;
  assert(
    !/(?:href|src)="[^"]*\.(?:glb\.gz|mp4)|src="[^"]*viewer\.js/i.test(txt),
    k,
  );
  for (const [, set] of txt.matchAll(/srcset="([^"]+)"/g))
    for (const item of set.split(","))
      assert(files.includes(item.trim().split(" ")[0].slice(1)), item);
  for (const [, item] of txt.matchAll(/data-(?:photo|zoom)="([^"]+)"/g))
    assert(files.includes(item.slice(1)), item);
  assert(
    txt.includes('name="viewport"') &&
      txt.includes("noindex") &&
      txt.includes("<title>") &&
      txt.includes("<h1"),
    k,
  );
  if (k !== "404.html")
    assert(
      txt.includes('name="description"') &&
        txt.includes('rel="canonical"') &&
        txt.includes('property="og:image"'),
      k,
    );
  for (const [, ref] of txt.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(mailto:|tel:)/.test(ref)) continue;
    const u = new URL(ref, "https://nevared.com/" + k);
    assert.equal(u.origin, "https://nevared.com");
    const key =
      u.pathname.slice(1) + (u.pathname.endsWith("/") ? "index.html" : "");
    assert(files.includes(key), ref);
    if (u.hash) assert(read(key).includes('id="' + u.hash.slice(1) + '"'), ref);
  }
}
for (const landmark of [
  'id="estimate"',
  'id="sample-rate"',
  'class="venues"',
  "<summary",
  'class="cta"',
  'class="walkthrough"',
]) {
  assert(read("index.html").includes(landmark), landmark);
}
assert.equal(stations[0].slots, 8);
assert.equal(config.softwarePercent, 10);
assert.equal(stations[0].preorder, config.plans.starter.totals[1]);
assert.equal(config.softwarePercent, config.plans.standard.commission);
assert.equal(read("robots.txt"), "User-agent: *\nDisallow: /\n");
const metaTitles = new Set(),
  metaDescriptions = new Set();
for (const doc of Object.values(pages)) {
  const title = doc.match(/<title>(.*?)<\/title>/)[1],
    desc = doc.match(/name="description" content="([^"]+)"/)[1];
  assert(!/[<>]/.test(desc) && desc.length <= 160, title);
  assert(!metaTitles.has(title) && !metaDescriptions.has(desc), title);
  metaTitles.add(title);
  metaDescriptions.add(desc);
  const [primary, secondary] = Array.from(
    doc.matchAll(/ld\+json">(.*?)<\/script>/g),
    (m) => JSON.parse(m[1]),
  );
  assert.equal(primary.url, doc.match(/rel="canonical" href="([^"]+)"/)[1]);
  if (primary.url === "https://nevared.com/")
    assert.equal(secondary["@type"], "WebSite");
  else assert.equal(secondary.itemListElement.at(-1).item, primary.url);
  assert(
    doc.includes('property="og:site_name"') &&
      doc.includes('name="twitter:card"'),
  );
  assert(
    files.includes(
      new URL(
        doc.match(/property="og:image" content="([^"]+)"/)[1],
      ).pathname.slice(1),
    ),
    title,
  );
  assert(
    !/use fictional details|beta concept|interactive concept|on staging|planned future pric/i.test(
      doc,
    ),
  );
}
assert.equal(config.initialBatch.enabled, false);
for (const p of stations) {
  const price = (n) => "$" + n.toLocaleString("en-US");
  assert(read("stations/index.html").includes(price(p.preorder)));
  assert(
    read("stations/" + p.slots + "/index.html").includes(price(p.preorder)),
  );
  assert(read("preorder/index.html").includes(price(p.preorder)));
}
assert(read("_headers").includes("frame-ancestors 'none'"));
console.log(
  "Checked",
  files.length,
  "public files, links, pricing and metadata",
);
for (const route of [
  "terms",
  "shipping",
  "preorders",
  "refunds",
  "warranty",
  "privacy",
  "agreement",
  "earnings",
  "venues",
  "rentals",
  "retention",
  "security",
]) {
  assert(
    read("policies/index.html")
      .split("</main>")[0]
      .includes(`href="/${route}/"`),
    route,
  );
  assert(read(route + "/index.html").includes('href="/policies/"'), route);
}
for (const route of [
  "",
  "checkout/",
  "cart/",
  "preorder/",
  "shipping/",
  "preorders/",
  ...stations.map(({ slots }) => "stations/" + slots + "/"),
]) {
  assert(
    read(route + "index.html").includes("up to 2 months from payment"),
    route,
  );
}
