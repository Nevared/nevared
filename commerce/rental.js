// Future rental domain model only. No reader, lock or payment integration.
const requireState = (ok) => {
  if (!ok) throw new Error("Invalid rental transition");
};
export function transition(r, e) {
  requireState(Number.isSafeInteger(e.at) && e.at >= 0);
  if (!r) {
    requireState(
      e.kind === "consent" &&
        e.version &&
        e.station &&
        e.pack &&
        e.rental &&
        [e.deadline, e.maxRent, e.replacement].every(
          (v) => Number.isSafeInteger(v) && v > 0,
        ) &&
        e.deadline > e.at &&
        e.accepted === true,
    );
    return { ...e, status: "awaiting_authorization" };
  }
  requireState(e.at >= r.at && r.rental === e.rental);
  const step = (status, changes = {}) => ({
    ...r,
    status,
    at: e.at,
    ...changes,
  });
  switch (e.kind) {
    case "authorize":
      requireState(
        r.status === "awaiting_authorization" &&
          e.intent &&
          e.at < r.deadline &&
          Number.isSafeInteger(e.expires) &&
          e.expires > r.deadline &&
          Number.isSafeInteger(e.limit) &&
          e.limit === Math.max(r.maxRent, r.replacement),
      );
      return step("authorized", {
        intent: e.intent,
        expires: e.expires,
        limit: e.limit,
      });
    case "dispense":
      requireState(
        r.status === "authorized" &&
          e.at < r.deadline &&
          e.pack === r.pack &&
          e.station === r.station,
      );
      return step("active");
    case "unlock_failed":
      requireState(r.status === "authorized");
      return step("release_hold");
    case "return":
      requireState(
        r.status === "active" &&
          e.at < r.deadline &&
          e.eligible === true &&
          e.pack === r.pack &&
          Number.isSafeInteger(e.amount) &&
          e.amount >= 0 &&
          e.amount <= r.maxRent,
      );
      return step(e.amount ? "capture_due" : "release_hold", {
        amount: e.amount,
        reason: "returned",
      });
    case "non_return":
      requireState(
        r.status === "active" &&
          e.at >= r.deadline &&
          e.confirmedMissing === true,
      );
      return e.at >= r.expires
        ? step("review_expired")
        : step("capture_due", { amount: r.replacement, reason: "unreturned" });
    case "capture":
      requireState(
        r.status === "capture_due" &&
          r.intent === e.intent &&
          e.amount === r.amount,
      );
      return e.at >= r.expires
        ? step("review_expired")
        : step("capturing", { idempotencyKey: "capture-" + r.rental });
    case "settled":
      requireState(
        r.status === "capturing" &&
          r.intent === e.intent &&
          e.amount === r.amount,
      );
      return step("paid");
    case "failed":
      requireState(["awaiting_authorization", "capturing"].includes(r.status));
      return step("review_failed");
    case "released":
      requireState(r.status === "release_hold" && e.intent === r.intent);
      return step("closed");
    default:
      throw new Error("Unknown event");
  }
}
