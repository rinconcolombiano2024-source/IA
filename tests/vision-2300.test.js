"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { assessVision2300 } = require("../src/infinity/vision-2300");
const { compareExperimentMetrics } = require("../src/infinity/metric-comparison");

const research = {
  question: "Can cooling reduce operational water use?",
  hypothesis: "Air cooling may reduce water use",
  sourceUrl: "https://example.org/hypothetical-study",
  sourceTitle: "Synthetic fixture, not scientific evidence",
  steps: [{ action: "Compare equivalent workloads", expectedObservation: "Water and electricity use" }],
  successCriterion: "Water improves without an electricity regression"
};
const water = { metric: "water_liters", baseline: 100, candidate: 80, direction: "lower", minimumImprovementPercent: 10 };
const energy = { metric: "energy_kwh", baseline: 100, candidate: 100, direction: "lower" };
const input = { research, metrics: [water, energy] };

test("passing supplied metrics still cannot approve execution or deployment", () => {
  const result = assessVision2300(input, { now: "2026-12-12T00:00:00Z" });
  assert.equal(result.horizon, 2300);
  assert.equal(result.allThresholdsMet, true);
  assert.equal(result.decision, "independent_review_required");
  assert.equal(result.verified, false);
  assert.equal(result.executable, false);
  assert.equal(result.deploymentAllowed, false);
  assert.equal(result.humanReviewRequired, true);
  assert.equal(result.dossier.experiment.executionStatus, "not_executed");
  assert.ok(Object.isFrozen(result.metrics));
});

test("environmental tradeoff blocks threshold assessment", () => {
  const result = assessVision2300({ research, metrics: [water, { ...energy, candidate: 101 }] });
  assert.equal(result.allThresholdsMet, false);
  assert.equal(result.decision, "threshold_not_met");
  assert.equal(result.deploymentAllowed, false);
});

test("rejects malformed, duplicate, excessive and overflowing observations", () => {
  for (const metrics of [[], [water, { ...water, metric: "WATER_LITERS" }], Array(21).fill(water), [{ ...water, candidate: NaN }]]) {
    assert.throws(() => assessVision2300({ research, metrics }));
  }
  assert.throws(() => compareExperimentMetrics({ metric: "overflow", baseline: Number.MIN_VALUE, candidate: Number.MAX_VALUE, direction: "higher" }), /overflow/);
});

test("offline CLI returns structured results and fails closed on invalid input", () => {
  const script = path.join(__dirname, "../scripts/vision-2300.cjs");
  const good = spawnSync(process.execPath, [script], { input: JSON.stringify(input), encoding: "utf8", timeout: 5000 });
  assert.equal(good.status, 0, good.stderr);
  assert.equal(JSON.parse(good.stdout).deploymentAllowed, false);
  for (const badInput of ["{", "x".repeat(65537)]) {
    const bad = spawnSync(process.execPath, [script], { input: badInput, encoding: "utf8", timeout: 5000 });
    assert.equal(bad.status, 1);
    assert.equal(bad.stdout, "");
  }
});
