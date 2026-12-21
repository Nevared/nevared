import { studioAssets } from "./store/studio.mjs";
import { deepStrictEqual } from "node:assert";
import fs from "node:fs";
import { pages, sheets, stations, listedAsset } from "./store/pages.mjs";
import config from "./pricing.json" with { type: "json" };
const out = "dist/";
fs.mkdirSync(out, { recursive: true });
// Remove only previously generated files for products taken off sale.
for (const { slots, listed } of config.stations)
  if (listed === false) {
    for (const path of [
      `stations/${slots}/index.html`,
      `stations/${slots}/nevared-${slots}.txt`,
      `downloads/nevared-${slots}.pdf`,
    ])
      fs.rmSync(out + path, { force: true });
  }
const copy = (a, b) => fs.copyFileSync(a, out + b);
for (const path in pages) {
  fs.mkdirSync(out + path, { recursive: true });
  fs.writeFileSync(out + (path ? path + "/" : "") + "index.html", pages[path]);
}
for (const [id, body] of Object.entries(sheets))
  fs.writeFileSync(out + "stations/" + id + "/nevared-" + id + ".txt", body);
fs.mkdirSync(out + "downloads", { recursive: true });
for (const file of [
  ...stations.map((s) => "nevared-" + s.slots + ".pdf"),
  "venue-guide.pdf",
  ...["venue", "service", "equipment"].map((key) => "" + key + "-schedule.pdf"),
])
  copy("store/downloads/" + file, "downloads/" + file);
fs.mkdirSync(out + "media", { recursive: true });
for (const name of fs.readdirSync("store/media")) {
  if (
    !/^(?:[0-9]+|bank)-(?:card|[012])\.webp$|^(rent|charge|return|protect|flagship|detail)\.webp$|^mark\.png$/.test(
      name,
    )
  )
    throw Error(name);
  if (!listedAsset(name)) {
    fs.rmSync(out + "media/" + name, { force: true });
    continue;
  }
  copy("store/media/" + name, "media/" + name);
}
fs.mkdirSync(out + "studio", { recursive: true });
deepStrictEqual(
  fs.readdirSync("store/studio").sort(),
  [...studioAssets].sort(),
);
for (const name of studioAssets) {
  if (
    !/^[a-z0-9-]+\.(?:glb\.gz|mp4|avif|webp|svg)$/.test(name) ||
    !fs.lstatSync("store/studio/" + name).isFile()
  )
    throw Error(name);
  if (!listedAsset(name)) {
    fs.rmSync(out + "studio/" + name, { force: true });
    continue;
  }
  copy("store/studio/" + name, "studio/" + name);
}
for (const file of [
  "app.js",
  "viewer.js",
  "viewer.css",
  "catalog.js",
  "demo.js",
  "orders.js",
  "manage.js",
])
  copy("store/" + file, file);
// Remove indentation from the exported stylesheet without rewriting selectors or values.
fs.writeFileSync(
  out + "style.css",
  fs.readFileSync("store/style.css", "utf8").replace(/^[ \t]+/gm, ""),
);
for (const file of ["404.html", "_headers"]) copy("public/" + file, file);
copy(
  "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  "type.woff2",
);
copy("node_modules/@fontsource-variable/manrope/LICENSE", "type-license.txt");
const {
  softwarePercent,
  initialBatch: { month },
} = config;
fs.writeFileSync(
  out + "prices.js",
  "export default " +
    JSON.stringify({
      plans: config.plans,
      shipping: {
        freeApproved: config.shipping.freeApproved,
        manualTaxStates: config.shipping.manualTaxStates,
      },
      upgrade: config.upgrade,
      stations: stations.map(({ future, ...item }) => item),
      softwarePercent,
      readerPercent: config.readerPercent,
      readerCents: config.readerCents,
      month,
    }),
);
fs.writeFileSync(out + "robots.txt", "User-agent: *\nDisallow: /\n");
fs.writeFileSync(
  out + "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.keys(pages)
      .filter(
        (k) =>
          ![
            "manage",
            "tracking",
            "checkout",
            "cart",
            "marketplace",
            "preorder",
          ].includes(k),
      )
      .map(
        (k) =>
          "<url><loc>https://nevared.com/" +
          (k ? k + "/" : "") +
          "</loc></url>",
      )
      .join("") +
    "</urlset>",
);
console.log(Object.keys(pages).length, "pages built");
