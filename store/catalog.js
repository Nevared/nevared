export const details = {
  8: [
    "Countertop",
    "A versatile starting point for a busy bar or hotel desk. Two banks of four docks keep rentals and returns within easy reach.",
    "238 × 220 mm footprint. Confirm height and loaded weight for your reader.",
    "12 V, 5 A max",
    "Eight 6,000 mAh packs in the reference kit. Confirm the revision before ordering replacements.",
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
    "One configuration includes twelve 6,000 mAh packs. Confirm the pack model and bundle on your quote.",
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
export const policies = "2026-12-17-policies";
export const contact = {
  email: "cristian@nevared.com",
  phone: "+1 (786) 493-4396",
};
export const dollars = (n) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n % 1 ? 2 : 0,
  }).format(n);
export const estimate = (
  config,
  { model, count, daily, charge, days, percent, fixed, venue },
) => {
  const rentals = count * daily * days,
    unit = Math.round(charge * 100);
  const gross = unit * rentals,
    software = Math.round((gross * config.softwarePercent) / 100),
    processing =
      rentals * Math.round((unit * percent) / 100 + fixed * 100 + 1e-8),
    commission = Math.round((gross * venue) / 100);
  const cost = config.stations.find((p) => p.slots === model).preorder * count;
  const net = (gross - software - processing - commission) / 100;
  return {
    gross: gross / 100,
    software: software / 100,
    processing: processing / 100,
    commission: commission / 100,
    net,
    daily: net / days,
    annual: net * 12,
    cost,
    payback: net > 0 ? cost / net : null,
  };
};
