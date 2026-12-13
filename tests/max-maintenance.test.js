"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { diagnoseRelease } = require("../src/infinity/max-diagnostics");
const { recoverResearchArchive } = require("../src/infinity/max-recovery");
const { assessVision2300 } = require("../src/infinity/vision-2300");
const { researchIntegrityDigest } = require("../src/infinity/research-integrity");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const revision = "a".repeat(40);
const probes = [{ route: "home", status: 200, revision }, { route: "public_status", status: 200, revision },
  { route: "assets", status: 200 }, { route: "private_api", status: 401 }];
test("release diagnostic identifies public auth failure, stale revision, missing probes", () => {
  const report = diagnoseRelease({ expectedRevision: revision, ci: "pass", probes: [
    { route: "home", status: 503, code: "AUTH_NOT_CONFIGURED" },
    { route: "public_status", status: 200, revision: "b".repeat(40) }
  ] });
  assert.equal(report.decision, "hold_release");
  for (const f of ["public_auth_configuration_failure", "missing_revision", "revision_mismatch", "incomplete_probes"]) assert.ok(report.findings.includes(f));
  assert.ok(report.nextChecks.includes("verify_project_and_production_alias"));
  assert.equal(report.deploymentAllowed, false);
});
test("passing observations do not constitute release approval; private boundary remains checked", () => {
  assert.equal(diagnoseRelease({ expectedRevision: revision, ci: "pass", probes }).decision, "independent_review_required");
  assert.equal(diagnoseRelease({ expectedRevision: revision, ci: "unknown", probes }).decision, "hold_release");
  assert.ok(diagnoseRelease({ expectedRevision: revision, ci: "pass", probes: probes.map(p => p.route === "private_api" ? { ...p, status: 200 } : p) }).findings.includes("private_boundary_unverified"));
  assert.throws(() => diagnoseRelease({ expectedRevision: revision, ci: "pass", probes: [...probes, probes[0]] }), /duplicate/);
});
const record = assessVision2300({ research: {
  question: "Can cooling save water?", hypothesis: "Air cooling may save water", sourceUrl: "https://example.org/study",
  sourceTitle: "Synthetic fixture", steps: [{ action: "Compare equal workloads", expectedObservation: "Water use" }],
  successCriterion: "Water decreases" }, metrics: [{ metric: "water", baseline: 100, candidate: 80, direction: "lower" }] });
const digest = researchIntegrityDigest(record);
const good = { schemaVersion: 1, record, digest };
test("archive recovery returns intact copy or restores trusted backup without writing", () => {
  const changed = { ...good, record: { ...record, decision: "changed" } };
  assert.equal(recoverResearchArchive({ current: good, expectedDigest: digest }).status, "intact");
  const restored = recoverResearchArchive({ current: changed, backup: good, expectedDigest: digest });
  assert.equal(restored.status, "recovered_copy");
  assert.deepEqual(restored.archive.record, record);
  assert.equal(restored.filesWritten, false);
  assert.equal(restored.deploymentAllowed, false);
  assert.equal(recoverResearchArchive({ current: changed, backup: changed, expectedDigest: digest }).status, "unrecoverable");
  assert.throws(() => recoverResearchArchive({ backup: good, expectedDigest: "bad" }));
  const unsafe = { ...record, deploymentAllowed: true };
  const unsafeDigest = researchIntegrityDigest(unsafe);
  assert.equal(recoverResearchArchive({ backup: { schemaVersion: 1, record: unsafe, digest: unsafeDigest }, expectedDigest: unsafeDigest }).status, "unrecoverable");
});
test("CLI exposes bounded read-only diagnostics and returns failure for unrecoverable archive", () => {
  const script = path.join(__dirname, "../scripts/max-maintenance.cjs");
  const run = (mode, input) => spawnSync(process.execPath, [script, mode], { input: JSON.stringify(input), encoding: "utf8", timeout: 5000 });
  const result = run("diagnose", { expectedRevision: revision, ci: "pass", probes });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).deploymentAllowed, false);
  assert.equal(run("recover", { expectedDigest: digest }).status, 2);
});
