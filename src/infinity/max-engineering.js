"use strict";
const { researchIntegrityDigest } = require("./research-integrity");
const { evaluateHoldout } = require("./max-learning");

// Assemble an inert, reviewable software proposal from an observed defect and a draft patch.
// No model invocation, shell execution, Git write, permission grant, or deployment.
function createEngineeringProposal(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Invalid proposal");
  const { baseRevision, defect, patch, paths, trainingIds, testCases } = input;
  if (typeof baseRevision !== "string" || !/^[a-f0-9]{40}$/.test(baseRevision)) throw new TypeError("Invalid base revision");
  if (typeof defect !== "string" || !defect.trim() || defect.length > 2000 ||
      typeof patch !== "string" || !patch.trim() || Buffer.byteLength(patch, "utf8") > 24000 ||
      !Array.isArray(paths) || paths.length < 1 || paths.length > 20) throw new TypeError("Invalid proposal content");
  // This is a declared scope for review, not a parser or sanitizer of the patch.
  // Limit drafts to experimental code/test paths; production changes need a separate process.
  for (const file of paths) {
    if (typeof file !== "string" || !/^(?:src\/infinity\/|tests\/)[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.js$/.test(file)) {
      throw new TypeError("Path outside experimental scope");
    }
  }
  if (new Set(paths).size !== paths.length) throw new TypeError("Duplicate path");
  const evaluation = evaluateHoldout(trainingIds, testCases);
  const proposal = Object.freeze({ schemaVersion: 1, baseRevision, defect: defect.trim(), patch,
    declaredPaths: Object.freeze([...paths].sort()), evaluation,
    status: evaluation.decision === "retain_baseline" ? "retain_baseline" : "draft_requires_independent_review",
    patchVerified: false, executable: false, deploymentAllowed: false,
    requiredChecks: Object.freeze(["verify_current_revision", "inspect_actual_diff", "check_secrets_and_permissions",
      "run_isolated_tests", "review_regressions", "approve_or_reject", "prepare_rollback"]) });
  return Object.freeze({ proposal, digest: researchIntegrityDigest(proposal) });
}
module.exports = { createEngineeringProposal };
