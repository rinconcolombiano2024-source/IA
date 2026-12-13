"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { learnModelPreferences, evaluateHoldout } = require("../src/infinity/max-learning");
const { createEngineeringProposal } = require("../src/infinity/max-engineering");
const { verifyResearchIntegrity } = require("../src/infinity/research-integrity-verify");

const training = Array.from({length: 20}, (_, i) => ({ id: "train-" + i, task: "code",
  model: i < 10 ? "a" : "b", passed: i < 8 || i >= 10 }));
const holdout = Array.from({length: 10}, (_, i) => ({ id: "hold-" + i, baselinePassed: i < 8, candidatePassed: true }));
const ids = training.map(o => o.id);
test("learns empirical ranking but never changes live routing", () => {
  const result = learnModelPreferences(training);
  assert.equal(result.recommendations.find(r => r.task === "code").candidate, "b");
  assert.equal(result.recommendations.find(r => r.task === "chat").candidate, null);
  assert.equal(result.liveRoutingChanged, false);
  assert.equal(result.evidenceVerified, false);
  assert.equal(learnModelPreferences(training.slice(0, 10)).recommendations.find(r => r.task === "code").candidate, null);
  assert.throws(() => learnModelPreferences([...training, training[0]]), /duplicate/);
  assert.throws(() => learnModelPreferences([{ ...training[0], passed: "yes" }]));
});
test("holdout rejects contamination and regression; improvement still requires review", () => {
  const result = evaluateHoldout(ids, holdout);
  assert.equal(result.decision, "independent_review_required");
  assert.equal(result.deploymentAllowed, false);
  assert.equal(evaluateHoldout(ids, holdout.slice(0, 4)).decision, "retain_baseline");
  assert.equal(evaluateHoldout(ids, holdout.map((x, i) => i === 0 ? { ...x, candidatePassed: false } : x)).decision, "retain_baseline");
  assert.throws(() => evaluateHoldout(ids, [{ ...holdout[0], id: ids[0] }]), /overlapping/);
});
test("engineering proposals are inert, revision-bound and reject protected declared paths", () => {
  const input = { baseRevision: "a".repeat(40), defect: "Unexpected output", patch: "draft diff for independent review",
    paths: ["src/infinity/example.js"], trainingIds: ids, testCases: holdout };
  const result = createEngineeringProposal(input);
  assert.equal(result.proposal.status, "draft_requires_independent_review");
  assert.equal(result.proposal.executable, false);
  assert.equal(result.proposal.patchVerified, false);
  assert.equal(result.proposal.deploymentAllowed, false);
  assert.equal(verifyResearchIntegrity(result.proposal, result.digest), true);
  for (const p of ["server.js", ".env", "src/security/auth.js", "tests/../server.js"]) {
    assert.throws(() => createEngineeringProposal({ ...input, paths: [p] }), /scope/);
  }
  assert.equal(createEngineeringProposal({ ...input, testCases: [] }).proposal.status, "retain_baseline");
});
