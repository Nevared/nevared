export const details = {
  8: [
    "Countertop",
    "A versatile starting point for a busy bar or hotel desk. Two banks of four docks keep rentals and returns within easy reach.",
    "238 × 220 mm footprint. Confirm height and loaded weight for your reader.",
    "12 V, 5 A max",
    "Eight power banks included. Reference capacity is 6,000 mAh per bank. Confirm the revision before ordering replacements.",
  ],
  4: [
    "Compact",
    "For a café register or a narrow reception desk. Start with four bays where counter space matters more than peak capacity.",
    "238 × 220 mm footprint. Final height and loaded weight depend on the kit.",
    "12 V, 5 A",
    "Four bays. Pack quantity and capacity depend on your approved kit.",
  ],
  12: [
    "Screened countertop",
    "A raised touchscreen and six rows of two docks give restaurant hosts more batteries for overlapping dinner reservations.",
    "238 × 220 × 308 mm. Loaded weight pending confirmation.",
    "12 V, 5 A max",
    "Twelve power banks included. Confirm the exact battery revision on your quote.",
  ],
  16: [
    "High capacity",
    "Sixteen bays for a gym or shared workspace where guests often arrive together. Check the clearance above the display before choosing a counter.",
    "238 × 220 × 375 mm · 7.48 kg loaded",
    "12 V, 10 A max",
  ],
  24: [
    "Stacked countertop",
    "Keep 24 bays at a single pickup point. Designed for taller counterside installations with room for the stacked cabinet and its screen.",
    "238 × 220 × 525 mm · 10.84 kg listed",
    "12 V, 10 A max",
  ],
  32: [
    "Floor kiosk",
    "A freestanding format for a hotel lobby or entertainment venue. Plan floor space, power routing and a clear path for returns.",
    "583 × 400 × 2,050 mm · 53 kg without packs",
    "100–240 V AC, 50/60 Hz, 3 A max",
  ],
  48: [
    "Floor kiosk",
    "The largest configuration in this range pairs a portrait display with 48 docks for high-traffic entrances and event concourses.",
    "583 × 400 × 2,050 mm · 57.3 kg without packs",
    "100–240 V AC, 50/60 Hz, 6 A max",
  ],
};
export const extras = {
  bank: "Replacement power bank",
  five: "Power banks · 5 pack",
  ten: "Power banks · 10 pack",
  adapter: "Power supply",
  stand: "Floor stand",
  reader: "Payment hardware",
  custom: "Custom configuration",
};
export const policies = "2026-12-20-buy";
export const groundStates =
  "AL AR AZ CA CO CT DC DE FL GA IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(
    " ",
  );
export function bundle(config, cart, plan) {
  if (
    !config.shipping?.freeApproved ||
    !cart ||
    Object.keys(cart).length !== 1 ||
    !Object.hasOwn(cart, "8") ||
    !Object.hasOwn(config.plans, plan)
  )
    return null;
  const item = equipment(config, 8, cart[8], plan);
  return item?.total ? item : null;
}
export function deliveryRoute(config, { country, state, street, city, zip }) {
  if (
    country !== "US" ||
    !groundStates.includes(state) ||
    !street?.trim() ||
    !city?.trim() ||
    /\b(?:p\.?\s*o\.?\s*box|post office box|apo|fpo|dpo)\b/i.test(
      street + " " + city,
    ) ||
    !/^\d{5}(-\d{4})?$/.test(zip)
  )
    return "quote";
  if (/^(00[6789]|09|340|96[2-9]|99[5-9]|000)/.test(zip)) return "quote";
  // Reject state changes that would skip Florida tax.
  if ((state === "FL") !== /^3[234]/.test(zip)) return "mismatch";
  return "card";
}

export const contact = {
  email: "cristian@nevared.com",
  phone: "+1 (786) 493-4396",
};
export const socials = [
  { name: "Instagram", url: "https://www.instagram.com/nevaredmedia/" },
  { name: "YouTube", url: "https://www.youtube.com/@NevaRedMedia" },
];
export const dollars = (n) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n % 1 ? 2 : 0,
  }).format(n);
// The same catalog lookup runs in the browser, in Pages and during export.
// Null means manual pricing. Never extrapolate a discount to another quantity.
export function equipment(config, model, qty, plan = "starter") {
  const station = config.stations.find(
    (s) => s.listed !== false && s.slots === Number(model),
  );
  if (!station || !Number.isInteger(qty) || qty < 1 || qty > 999) return null;
  if (station.slots !== 8)
    return {
      unit: station.preorder,
      total: station.preorder * qty,
      commission: config.softwarePercent,
    };
  if (!Object.hasOwn(config.plans, plan)) return null;
  const { name, commission, totals } = config.plans[plan];
  const total = totals[qty] ?? null;
  return {
    name,
    commission,
    total,
    unit: total === null ? null : total / qty,
    savings: total === null ? null : totals[1] * qty - total,
  };
}
// Show the actual plan and bundle rate in each model picker.
export function showStationRate(select, config, qty, plan) {
  const option = select.querySelector('option[value="8"]');
  const item = equipment(config, 8, qty, plan);
  option.textContent =
    "NevaRed 8" +
    (!item
      ? ""
      : " · " +
        (item.unit === null
          ? "By quote"
          : dollars(item.unit) + (qty > 1 ? " each" : "")));
}
export function estimate(
  config,
  { model, count, daily, charge, days, venue = 0, plan = "standard" },
) {
  const rentals = count * daily * days,
    unit = Math.round(charge * 100),
    gross = unit * rentals;
  const selected = equipment(config, model, count, plan);
  if (!selected) throw new RangeError("Invalid equipment selection");
  // Round each transaction separately. Commission and venue share use period gross.
  const processing =
    rentals *
    Math.round(
      (unit * Math.round(config.readerPercent * 100) +
        10000 * config.readerCents) /
        10000,
    );
  const fee = (rate) => Math.round((gross * Math.round(rate * 100)) / 10000);
  const software = fee(selected.commission),
    locationFee = fee(venue);
  const net = gross - software - processing - locationFee,
    cost = selected.total;
  const result = {
    gross: gross / 100,
    software: software / 100,
    processing: processing / 100,
    venue: locationFee / 100,
    net: net / 100,
    daily: net / 100 / days,
    annual: (net * 12) / 100,
    cost,
    payback: net > 0 && cost !== null ? (cost * 100) / net : null,
    commission: selected.commission,
  };
  if (model === 8) {
    const starter = equipment(config, 8, count, "starter"),
      standard = equipment(config, 8, count, "standard");
    const saving = fee(starter.commission) - fee(standard.commission);
    result.saving = saving / 100;
    result.crossover =
      saving > 0 && cost !== null
        ? ((standard.total - starter.total) * 100) / saving
        : null;
    result.upgrade =
      saving > 0 ? (config.upgrade * count * 100) / saving : null;
  }
  return result;
}
