// Show a real product still first. The same region accepts a drag or battery tap.
const models = [4, 8, 12, 16, 24, "bank"];
const details = {
  8: [
    ["8-tray", "Power bank release"],
    ["8-detail", "Touchscreen and reader"],
  ],
  bank: [
    ["bank-brand", "Front and indicators"],
    ["bank-read", "Rear cable layout"],
  ],
};
const photoNames = [4, 8, 12, 16, 24, 32, 48, "bank"].flatMap((id) =>
  Array.from({ length: +id >= 32 ? 2 : 3 }, (_, i) => sampleName(id, i)),
);
function sampleName(id, i) {
  return id === 8 && i === 2 ? "flagship" : id + "-" + i;
}
// The export checks this list against the directory. No raw design sources get copied.
export const studioAssets = [
  "bolt.svg",
  "nevared.svg",
  ...models.map((id) => "nevared-" + id + ".glb.gz"),
  ...models.filter((id) => id !== "bank").map((id) => id + "-front-840.webp"),
  ...models.flatMap((id) =>
    [148, 480, 840, 1280].map((w) => id + "-main-" + w + ".webp"),
  ),
  ...[480, 840, 1280].map((w) => "8-hero-" + w + ".webp"),
  ...["8-hero", ...models.map((id) => id + "-main")].flatMap((name) =>
    [480, 640, 840, 1200].map((w) => name + "-" + w + ".avif"),
  ),
  ...Object.values(details)
    .flat()
    .flatMap(([name]) => [148, 840, 1280].map((w) => name + "-" + w + ".webp")),
  ...photoNames.flatMap((name) => [name + ".svg", name + "-tn.webp"]),
  ...["rent", "charge", "return"].map((step) => "preview-" + step + ".webp"),
  "rental-600.mp4",
  "rental-900.mp4",
  "rental-1320.mp4",
];
const symbol = (d) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const arrows = symbol("M5 8 1.5 12 5 16m14-8 3.5 4-3.5 4M2 12h20");
const layers = symbol("m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5");
const reset = symbol("M3 4v6h6M3.5 10a9 9 0 1 1 2 8");
const zoom = symbol(
  "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 6 5 5M7 10h7m-3.5-3.5v7",
);
const flip = symbol(
  "M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5",
);
function surface(id) {
  const title =
    id === "bank"
      ? "NevaRed power bank. Click to flip."
      : `NevaRed ${id}. Click a battery to release or return it.`;
  return `<button type="button" class="spinSurface" aria-pressed="false" aria-label="${title} Drag or use arrow keys to rotate. Use plus or minus to zoom and Home to reset."></button>`;
}
function dock(id, hero = false) {
  const bank = id === "bank";
  return `<div class="spinDock" role="group" aria-label="${bank ? "Power bank" : "Station"} controls">
 <button type="button" class="spinOnce" aria-label="Drag to spin or press for a full turn" title="Rotate 360°">${arrows}<span>Drag to spin</span></button>
 ${bank ? `<button type="button" class="flipBank" aria-pressed="false">${flip}<span>Flip over</span></button>` : ""}
 ${bank ? "" : `<button type="button" class="layers" title="Show modules" aria-label="Show modules" aria-pressed="false">${layers}</button>`}
 </div>
 <button type="button" class="spinReset" title="Reset view" aria-label="Reset view" hidden>${reset}</button>
 ${hero ? "" : `<button type="button" class="spinZoom" title="Zoom in" aria-label="Zoom in" aria-pressed="false">${zoom}</button>`}
 <span class="spinStatus" role="status"></span>`;
}
const sources = (name, widths, format) =>
  widths.map((w) => `/studio/${name}-${w}.${format} ${w}w`).join(", ");
const heroSize =
  "(max-width: 800px) min(85vw, 390px), (max-width: 1320px) 46vw, 604px";
export const heroPreload = `<link rel="preload" as="image" type="image/avif" fetchpriority="high" imagesizes="${heroSize}" imagesrcset="${sources("8-hero", [480, 640, 840, 1200], "avif")}">`;
const art = (name, alt, sizes, eager = false) =>
  `<picture><source type="image/avif" sizes="${sizes}" srcset="${sources(name, [480, 640, 840, 1200], "avif")}"><img src="/studio/${name}-840.webp" srcset="${sources(name, [480, 840, 1280], "webp")}" sizes="${sizes}" width="840" height="840" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}></picture>`;
export const flagship = `<div class="showcase" data-model="8"><div class="machine">${art("8-hero", "NevaRed 8 with an illuminated dock and a power bank ready to collect", heroSize, true)}${surface(8)}</div>${dock(8, true)}</div>`;
// The overlay shares a single square coordinate system with the unaltered photograph.
const sample = (name, src, alt, eager = false) =>
  `<span class="framed sample"><img src="${src}" width="600" height="600" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}><svg class="applied" aria-hidden="true"><image width="100%" height="100%" href="/studio/${name}.svg"/></svg></span>`;
const framed = (image) => `<span class="framed render">${image}</span>`;
const productSize =
  "(max-width: 590px) 69vw, (max-width: 800px) min(74vw, 416px), (max-width: 1350px) 42vw, 554px";
export function cardImage(id, alt, cols) {
  if (!models.includes(id))
    return sample(id + "-0", "/media/" + id + "-card.webp", alt);
  const sizes =
    "(max-width: 590px) 82vw, (max-width: 980px) 42vw, " +
    (cols === 2 ? "min(33vw, 408px)" : "min(26vw, 341px)");
  return framed(art(id + "-main", alt, sizes));
}
export function gallery(id, name, labels) {
  const canView = models.includes(id);
  const shots = [
    ...(canView
      ? [
          [
            id + "-main",
            id === "bank" ? "Power bank with built-in cables" : "Studio view",
          ],
          ...(details[id] || []),
        ]
      : []),
    ...labels.map((title, i) => [sampleName(id, i), title, true]),
  ];
  const first = shots[0][0];
  const desc = name + " · " + shots[0][1];
  const main = canView
    ? framed(art(first, desc, productSize, true))
    : sample(first, "/media/" + first + ".webp", desc, true);
  const thumbs = shots
    .map(([key, title, real], i) => {
      const src = "/studio/" + key + "-tn.webp";
      const alt = name + " · " + title;
      const image = real
        ? sample(key, src, alt)
        : framed(
            `<img width="148" height="148" alt="${alt}" loading="lazy" src="/studio/${key}-148.webp">`,
          );
      const photo = real
        ? "/media/" + key + ".webp"
        : "/studio/" + key + "-840.webp";
      const zoom = real ? photo : "/studio/" + key + "-1280.webp";
      return `<button type="button" data-image="${key}" data-photo="${photo}" data-zoom="${zoom}" aria-pressed="${i === 0}" aria-label="${title}" title="${title}">${image}</button>`;
    })
    .join("");
  const note =
    id === "bank"
      ? "Reference views. Confirm finish, cable types and dock compatibility."
      : "Reference views. Branding, finish and payment hardware may vary.";
  return `<div class="gallery"><div class="productStage"${canView ? ` data-model="${id}"` : ""}><button class="studio photo" type="button" aria-label="Zoom product image" aria-haspopup="dialog">${main}<span class="zoomText">+ Zoom</span></button>${canView ? surface(id) + dock(id) : ""}</div><div class="thumbs" role="group" aria-label="Choose a product view">${thumbs}</div><dialog class="lightbox" aria-label="Zoomed product view"><button type="button" aria-label="Close zoom" autofocus>Close ×</button><div tabindex="0" role="region" aria-label="Pan enlarged product image"></div></dialog><small>${note}</small></div>`;
}
const chapters = [
  [
    "Rent",
    "Tap to rent at $3 per 30 minutes. Pull the power bank from the unlocked dock.",
  ],
  [
    "Charge",
    "Connect the built-in cable that fits your phone and take the power bank with you.",
  ],
  [
    "Return",
    "Slide the bank into an open dock at a participating station. The receipt shows $6 for one hour.",
  ],
];
export const walkthrough = `<div class="walkthrough">
  <div class="film">
    <img src="/studio/preview-rent.webp" alt="NevaRed 8 releasing a power bank from the lower right dock" loading="lazy" decoding="async" width="820" height="656">
    <video hidden muted playsinline preload="none" aria-label="Silent rental demonstration. The three steps are described alongside."></video>
    <button type="button" hidden class="playFilm"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3v18l15-9z"/></svg><span>Play demo</span></button>
    <span class="filmTime">0:18</span><a hidden class="btn filmCompare" href="/pricing/">Compare Plans →</a>
  </div>
  <div class="chapters">
    <div class="kicker">3D rental preview · Sample transaction</div>
    <h2>Power on the move.</h2>
    <div role="group" aria-label="Rental steps">${chapters.map(([name, copy], i) => `<button type="button" data-chapter="${i}" aria-pressed="${i === 0}"><span>0${i + 1}</span><span><b>${name}</b>${copy}</span></button>`).join("")}</div>
    <small>Simulated payment and Operator activity. Service and reader integration are subject to confirmation.</small>
  </div>
</div><div class="protection"><h3>NevaRed Protection</h3><p>Operators set a return deadline and disclose a replacement charge. Collection requires consent and may fail.</p><a href="/rentals/">Rental terms →</a></div>`;
