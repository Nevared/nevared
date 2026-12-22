import assert from "node:assert/strict";
import { studioAssets } from "../store/studio.mjs";
import { gunzipSync } from "node:zlib";
import fs from "node:fs";
import config from "../pricing.json" with { type: "json" };
import { pages, stations, listedAsset } from "../store/pages.mjs";
import { socials } from "../store/catalog.js";
const socialUrls = new Set(socials.map((s) => s.url));
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((p) => !fs.statSync("dist/" + p).isDirectory());
const expected = [
  ...stations.map((p) => "downloads/nevared-" + p.slots + ".pdf"),
  "downloads/venue-guide.pdf",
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
  "tax.js",
  "fl-zips.js",
  "manage.js",
  "prices.js",
  "type.woff2",
  "type-license.txt",
  "style.css",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "favicon-96x96.png",
  "favicon.svg",
  "apple-touch-icon.png",
  "manifest.webmanifest",
  "llms.txt",
  "404.html",
  "_headers",
  ...(process.env.CF_PAGES_BRANCH === "production" ? ["_routes.json"] : []),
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
  if (k === "favicon.ico") {
    const ico = fs.readFileSync("dist/" + k);
    assert.equal(ico.readUInt32LE(0), 65536);
    assert.equal(ico.readUInt16LE(4), 3);
    assert.deepEqual([ico[6], ico[22], ico[38]], [16, 32, 48]);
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
  if (k === "_routes.json") {
    const routes = JSON.parse(txt);
    assert(
      routes.exclude.length < 100 &&
        !routes.exclude.some((r) => /rental-|\/4-|\/nevared-4\./.test(r)),
      k,
    );
    continue;
  }
  if (!k.endsWith("html")) continue;
  for (const name of [
    "favicon.ico",
    "favicon-96x96.png",
    "favicon.svg",
    "apple-touch-icon.png",
  ]) {
    const rel = name.startsWith("apple") ? "apple-touch-icon" : "icon";
    assert(
      txt
        .split("</head>")[0]
        .split('<link rel="' + rel + '"')
        .slice(1)
        .some((tag) => tag.split(">")[0].includes('href="/' + name + '"')),
      k + " " + name,
    );
  }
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
      txt.includes("noindex") ===
        /^(404\.html|(?:manage|tracking|checkout|quote|cart|marketplace|preorder|demo)\/)/.test(
          k,
        ) &&
      !/pre[- ]?order/i.test(
        txt.replace(/<script[^>]*>.*?<\/script>/gs, "").replace(/<[^>]+>/g, ""),
      ) &&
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
    if (/^(mailto:|tel:)/.test(ref) || socialUrls.has(ref)) continue;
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
assert.match(
  read("index.html"),
  /<meta name="google-site-verification" content="[a-zA-Z0-9_-]+">/,
);
assert(!read("stations/8/index.html").includes("Get a free quote"));
assert.equal(config.softwarePercent, 10);
assert.equal(stations[0].preorder, config.plans.starter.totals[1]);
assert.equal(config.softwarePercent, config.plans.standard.commission);
assert.equal(
  read("robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: https://nevared.com/sitemap.xml\n",
);
const metaTitles = new Set(),
  metaDescriptions = new Set();
for (const doc of Object.values(pages)) {
  const title = doc.match(/<title>(.*?)<\/title>/)[1],
    desc = doc.match(/name="description" content="([^"]+)"/)[1];
  assert(!/[<>]/.test(desc) && desc.length <= 160, title);
  assert(!metaTitles.has(title) && !metaDescriptions.has(desc), title);
  metaTitles.add(title);
  metaDescriptions.add(desc);
  assert(JSON.parse(doc.match(/ld\+json">(.*?)<\/script>/)[1]).url);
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
