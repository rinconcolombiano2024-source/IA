"use strict";
const { estimate } = require("./eco-thermal-baseline");
// Read-only comparison: never schedules workloads or controls equipment.
function compareCooling(baseline, candidate) {
  const a = estimate(baseline);
  const b = estimate(candidate);
  if (baseline.itKwh !== candidate.itKwh) throw new RangeError("Compare equal IT energy");
  return { baseline: a, candidate: b,
    waterSavedLiters: a.totalOperationalWaterLiters - b.totalOperationalWaterLiters,
    additionalEnergyKwh: b.facilityKwh - a.facilityKwh,
    additionalCo2Kg: b.electricityKgCo2 - a.electricityKgCo2,
    requiresHumanReview: true };
}
// Offline diagnostic from explicit test results; no command execution or code writes.
function diagnose(checks) {
  if (!Array.isArray(checks) || checks.length > 1000) throw new TypeError("checks");
  return checks.map(check => {
    if (!check || typeof check.id !== "string" || !["pass","fail","unknown"].includes(check.status)) throw new TypeError("check");
    return { id: check.id.slice(0,120), status: check.status,
      nextStep: check.status === "fail" ? "inspect evidence and prepare reviewed patch" :
        check.status === "unknown" ? "collect reproducible evidence" : "preserve existing behavior",
      requiresHumanReview: check.status !== "pass" };
  });
}
module.exports = { compareCooling, diagnose };
