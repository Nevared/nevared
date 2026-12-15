import assert from "node:assert/strict";
import fs from "node:fs";
import config from "../pricing.json" with { type: "json" };
const out = "dist/";
const files = fs
  .readdirSync(out, { recursive: true })
  .filter((p) => !fs.lstatSync(out + p).isDirectory());
const expected = [
  "index.html",
  "marketplace/index.html",
  "terms/index.html",
  "stations/8/index.html",
  "stations/4/index.html",
  "preorder/index.html",
  "robots.txt",
  "brand.png",
  "style.css",
  "eight.webp",
  "four.webp",
  "detail.webp",
  "app.js",
  "404.html",
  "_headers",
];
assert.deepEqual(files.sort(), expected.sort());
const read = (p) => fs.readFileSync(out + p, "utf8");
for (const k of files) {
  assert(!fs.lstatSync(out + k).isSymbolicLink());
  const size = fs.statSync(out + k).size;
  assert(size > 0 && size < 1024 * 1024, k);
  if (/\.(webp|png)$/.test(k)) continue;
  const text = read(k);
  assert(
    !/sk_(test|live)_|whsec_|[.]local\/|\/admin|\/request|localhost|supplier|wholesale|BEGIN .*PRIVATE KEY|<form[^>]*method=|free shipping|in stock|@nevared.com/i.test(
      text,
    ),
    k,
  );
  if (!k.endsWith("html")) continue;
  assert(
    text.includes('name="viewport"') &&
      text.includes("noindex") &&
      text.includes("<title>"),
  );
  if (k !== "404.html")
    assert(text.includes('name="description"') && text.includes("<h1>"));
  for (const [, ref] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = new URL(ref, "https://nevared.com/" + k);
    assert.equal(url.origin, "https://nevared.com");
    const key =
      url.pathname.slice(1) + (url.pathname.endsWith("/") ? "index.html" : "");
    assert(files.includes(key), ref);
    if (url.hash)
      assert(read(key).includes('id="' + url.hash.slice(1) + '"'), ref);
  }
}
assert.equal(config.stations[0].slots, 8);
assert.equal(config.softwarePercent, 10);
assert.equal(config.shipping.freeApproved, false);
assert.equal(config.initialBatch.enabled, false);
for (const p of config.stations) {
  for (const v of [p.preorder, p.future])
    assert(read("index.html").includes("$" + v.toLocaleString("en-US")));
  assert(
    read("preorder/index.html").includes('data-price="' + p.preorder + '"'),
  );
}
assert(read("_headers").includes("frame-ancestors 'none'"));
console.log("Static file boundaries, links, prices and metadata checked");
