export const validDate = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  !isNaN(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
export { states };
import { groundStates as states } from "../store/catalog.js";
export const compact = (n) => [4, 8].includes(n);
export function lane(o, policy) {
  const { country, state, zip, slots } = o;
  if (
    /\b(?:p\.?\s*o\.?\s*box|post office box|apo|fpo|dpo)\b/i.test(
      o.street + " " + o.city,
    )
  )
    return null;
  if (
    !compact(slots) ||
    country !== "US" ||
    !states.includes(state) ||
    !/^\d{5}$/.test(zip)
  )
    return null;
  const rule = policy.lanes.find(
    (l) =>
      l.slots === slots &&
      l.state === state &&
      l.zip === zip &&
      l.approved === true,
  );
  if (
    !rule ||
    !Number.isSafeInteger(rule.cents) ||
    rule.cents < 0 ||
    (!rule.cents && !policy.freeApproved)
  )
    return null;
  return rule.cents;
}

// Dispatch dates use UTC calendar days. Clamp December 31 to February's last day.
export function preorderDeadline(date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 2;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), last)))
    .toISOString()
    .slice(0, 10);
}
