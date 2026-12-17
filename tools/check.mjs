import assert from "node:assert/strict";
import fs from "node:fs";
import config from "../pricing.json" with { type: "json" };
import { pages } from "../store/pages.mjs";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((p) => !fs.statSync("dist/" + p).isDirectory());
const expected = [
  ...config.stations.map(
    ({ slots }) => "stations/" + slots + "/nevared-" + slots + ".txt",
  ),
  ...Object.keys(pages).map((k) => (k ? k + "/" : "") + "index.html"),
  ...fs.readdirSync("store/media").map((f) => "media/" + f),
  "app.js",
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
  assert(s.isFile() && s.size > 0 && s.size < 1024 * 1024, k);
  if (/\.(png|webp|woff2)$/.test(k)) continue;
  const txt = read(k);
  assert(
    !/sk_(test|live)_|whsec_|\.local\/|\/admin|localhost|supplier|wholesale|BEGIN .*PRIVATE KEY|free shipping|in stock|ZBJ-|powerbankbj|alibaba\.com|Bajie|\.invalid/i.test(
      txt,
    ),
    k,
  );
  if (!k.endsWith("html")) continue;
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
assert.equal(config.stations[0].slots, 8);
assert.equal(config.softwarePercent, 10);
assert.equal(config.initialBatch.enabled, false);
for (const p of config.stations) {
  const price = (n) => "$" + n.toLocaleString("en-US");
  assert(read("stations/index.html").includes(price(p.future)));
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
  ...config.stations.map(({ slots }) => "stations/" + slots + "/"),
]) {
  assert(
    read(route + "index.html").includes("up to 2 months from payment"),
    route,
  );
}
