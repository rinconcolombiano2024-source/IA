"use strict";
// Offline research prototype. No runtime integration, network, or hardware control.
// Inputs must be measured or explicitly labelled scenario assumptions.
function estimate({ itKwh, pue, siteWue, gridWaterPerKwh, gridKgCo2PerKwh }) {
  for (const [name, value] of Object.entries({ itKwh, pue, siteWue, gridWaterPerKwh, gridKgCo2PerKwh })) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new RangeError(name);
  }
  if (pue < 1) throw new RangeError("pue");
  const facilityKwh = itKwh * pue;
  const siteWaterLiters = itKwh * siteWue;
  const electricityWaterLiters = facilityKwh * gridWaterPerKwh;
  const result = { facilityKwh, siteWaterLiters, electricityWaterLiters,
    totalOperationalWaterLiters: siteWaterLiters + electricityWaterLiters,
    electricityKgCo2: facilityKwh * gridKgCo2PerKwh };
  if (Object.values(result).some(v => !Number.isFinite(v))) throw new RangeError("overflow");
  return result;
}
module.exports = { estimate };
