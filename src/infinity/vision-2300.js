"use strict";

const { createResearchDossier } = require("./research-dossier");
const { compareExperimentMetrics } = require("./metric-comparison");

// Offline evidence assessment, not an experiment executor or approval system.
// Metrics are supplied by the caller and must never be treated as verified.
function assessVision2300(input, options = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Invalid assessment");
  }
  if (!Array.isArray(input.metrics) || input.metrics.length < 1 || input.metrics.length > 20) {
    throw new TypeError("Expected 1 to 20 metrics");
  }
  const dossier = createResearchDossier(input.research, options);
  const metrics = input.metrics.map(compareExperimentMetrics);
  if (new Set(metrics.map(m => m.metric.toLowerCase())).size !== metrics.length) {
    throw new TypeError("Duplicate metric");
  }
  const allThresholdsMet = metrics.every(m => m.thresholdMet);
  return Object.freeze({
    schemaVersion: 1,
    horizon: 2300,
    dossier,
    metrics: Object.freeze(metrics),
    allThresholdsMet,
    decision: allThresholdsMet ? "independent_review_required" : "threshold_not_met",
    verified: false,
    executable: false,
    deploymentAllowed: false,
    humanReviewRequired: true
  });
}

module.exports = { assessVision2300 };
