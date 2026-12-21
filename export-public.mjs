import { studioAssets } from "./store/studio.mjs";
import { deepStrictEqual } from "node:assert";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import {
  discoverable,
  pages,
  sheets,
  stations,
  listedAsset,
} from "./store/pages.mjs";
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
])
  copy("store/downloads/" + file, "downloads/" + file);
fs.mkdirSync(out + "media", { recursive: true });
for (const name of fs.readdirSync("store/media")) {
  if (
    !/^(?:[0-9]+|bank)-(?:card|[012])\.webp$|^(rent|charge|return|protect|flagship|detail)\.webp$|^(mark|og)\.png$/.test(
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
  "tax.js",
  "fl-zips.js",
  "manage.js",
])
  copy("store/" + file, file);
// Remove indentation from the exported stylesheet without rewriting selectors or values.
fs.writeFileSync(
  out + "style.css",
  fs.readFileSync("store/style.css", "utf8").replace(/^[ \t]+/gm, ""),
);
for (const file of [
  "404.html",
  "_headers",
  "favicon.ico",
  "favicon-96x96.png",
  "favicon.svg",
  "apple-touch-icon.png",
  "manifest.webmanifest",
  "llms.txt",
])
  copy("public/" + file, file);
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
        taxStates: config.shipping.taxStates,
      },
      upgrade: config.upgrade,
      stations: stations.map(({ future, ...item }) => item),
      softwarePercent,
      readerPercent: config.readerPercent,
      readerCents: config.readerCents,
      month,
    }),
);
fs.writeFileSync(
  out + "robots.txt",
  "User-agent: *\nAllow: /\nSitemap: https://nevared.com/sitemap.xml\n",
);
const lastmod = (() => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs"], {
      encoding: "utf8",
    }).trim();
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
})();
const escapeXml = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
fs.writeFileSync(
  out + "sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    Object.keys(pages)
      .filter(discoverable)
      .map((k) => {
        const loc = "https://nevared.com/" + (k ? k + "/" : "");
        const slot = k.match(/^stations\/(\d+)$/)?.[1];
        const img = !k
          ? "https://nevared.com/media/og.png"
          : slot
            ? "https://nevared.com/" +
              (Number(slot) >= 32
                ? "media/" + slot + "-0.webp"
                : "studio/" + slot + "-main-1280.webp")
            : k === "accessories/power-bank"
              ? "https://nevared.com/studio/bank-main-1280.webp"
              : "";
        return (
          "<url><loc>" +
          escapeXml(loc) +
          "</loc>" +
          (lastmod ? "<lastmod>" + escapeXml(lastmod) + "</lastmod>" : "") +
          (img
            ? "<image:image><image:loc>" +
              escapeXml(img) +
              "</image:loc></image:image>"
            : "") +
          "</url>"
        );
      })
      .join("") +
    "</urlset>",
);
if (process.env.CF_PAGES_BRANCH === "production") {
  // Production-only static bypass keeps preview password gate and noindex intact on .pages.dev.
  // Keeps /studio/rental-*.mp4 (Range seeking via filmResponse) and retired 4-bay paths routed.
  fs.writeFileSync(
    out + "_routes.json",
    JSON.stringify(
      {
        version: 1,
        include: ["/*"],
        exclude: [
          "/studio/8-*",
          "/studio/12-*",
          "/studio/16-*",
          "/studio/24-*",
          "/studio/32-*",
          "/studio/48-*",
          "/studio/bank-*",
          "/studio/flagship*",
          "/studio/nevared-8.*",
          "/studio/nevared-12.*",
          "/studio/nevared-16.*",
          "/studio/nevared-24.*",
          "/studio/nevared.svg",
          "/studio/bolt.svg",
          "/studio/preview-*",
          "/media/8-*",
          "/media/12-*",
          "/media/16-*",
          "/media/24-*",
          "/media/32-*",
          "/media/48-*",
          "/media/bank-*",
          "/media/rent.webp",
          "/media/charge.webp",
          "/media/return.webp",
          "/media/protect.webp",
          "/media/flagship.webp",
          "/media/detail.webp",
          "/media/mark.png",
          "/media/og.png",
          "/downloads/nevared-8.pdf",
          "/downloads/nevared-12.pdf",
          "/downloads/nevared-16.pdf",
          "/downloads/nevared-24.pdf",
          "/downloads/nevared-32.pdf",
          "/downloads/nevared-48.pdf",
          "/downloads/venue-guide.pdf",
          "/style.css",
          "/viewer.css",
          "/app.js",
          "/viewer.js",
          "/catalog.js",
          "/demo.js",
          "/orders.js",
          "/tax.js",
          "/fl-zips.js",
          "/manage.js",
          "/prices.js",
          "/type.woff2",
          "/type-license.txt",
          "/favicon.ico",
          "/favicon-96x96.png",
          "/favicon.svg",
          "/apple-touch-icon.png",
          "/robots.txt",
          "/sitemap.xml",
          "/manifest.webmanifest",
          "/llms.txt",
        ],
      },
      null,
      2,
    ),
  );
}
console.log(Object.keys(pages).length, "pages built");
