// Florida DOR, DR-15DSS for 2026 and 2027. Rates in basis points.
// https://floridarevenue.com/Forms_library/current/dr15dss_26.pdf
// https://floridarevenue.com/Forms_library/current/dr15dss_27.pdf
// https://floridarevenue.com/taxes/taxesfees/Pages/discretionary.aspx
import { zipCounties } from "./fl-zips.js";
const local = {
  Alachua: 150,
  Baker: 100,
  Bay: 100,
  Bradford: 100,
  Brevard: 100,
  Broward: 100,
  Calhoun: 150,
  Charlotte: 100,
  Citrus: 0,
  Clay: 150,
  Collier: 0,
  Columbia: 150,
  DeSoto: 150,
  Dixie: 100,
  Duval: 150,
  Escambia: 150,
  Flagler: 100,
  Franklin: 150,
  Gadsden: 150,
  Gilchrist: 100,
  Glades: 100,
  Gulf: 100,
  Hamilton: 200,
  Hardee: 100,
  Hendry: 150,
  Hernando: 50,
  Highlands: 150,
  Hillsborough: 150,
  Holmes: 150,
  "Indian River": 100,
  Jackson: 150,
  Jefferson: 100,
  Lafayette: 100,
  Lake: 100,
  Lee: 50,
  Leon: 150,
  Levy: 100,
  Liberty: 150,
  Madison: 150,
  Manatee: 100,
  Marion: 150,
  Martin: 50,
  "Miami-Dade": 100,
  Monroe: 150,
  Nassau: 100,
  Okaloosa: 100,
  Okeechobee: 100,
  Orange: 50,
  Osceola: 150,
  "Palm Beach": 50,
  Pasco: 100,
  Pinellas: 100,
  Polk: 100,
  Putnam: 100,
  "St. Johns": 50,
  "St. Lucie": 100,
  "Santa Rosa": 100,
  Sarasota: 100,
  Seminole: 100,
  Sumter: 100,
  Suwannee: 100,
  Taylor: 100,
  Union: 100,
  Volusia: 50,
  Wakulla: 150,
  Walton: 100,
  Washington: 150,
};
const changes = { Broward: 125, Gadsden: 200, Gilchrist: 200, Gulf: 150 };
export const counties = Object.keys(local);
export function destinations(zip) {
  const code = String(zip).trim().slice(0, 5);
  return /^3[234]\d{3}$/.test(code) ? zipCounties[code] || [] : [];
}
export function calculateTax(
  state,
  zip,
  county,
  subtotal,
  qty,
  when = new Date(),
) {
  if (state !== "FL") return { tax: 0, bps: 0 };
  if (!destinations(zip).includes(county) || !Object.hasOwn(local, county))
    return null;
  const year = Number(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      timeZone: "America/New_York",
    }).format(when),
  );
  if (year !== 2026 && year !== 2027) return null;
  const surtax =
    year === 2027 && Object.hasOwn(changes, county)
      ? changes[county]
      : local[county];
  // Each station is independently usable. Apply the local cap per station,
  // then round the combined tax on all taxable items to the nearest cent.
  if (
    !Number.isSafeInteger(subtotal) ||
    subtotal < 1 ||
    !Number.isSafeInteger(qty) ||
    qty < 1
  )
    return null;
  return {
    tax: Math.floor(
      (subtotal * 600 + Math.min(subtotal, 500000 * qty) * surtax + 5000) /
        10000,
    ),
    bps: 600 + surtax,
    county,
    year,
  };
}
