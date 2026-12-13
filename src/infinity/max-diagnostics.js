"use strict";

const { classifyIncident } = require("../core/integration-diagnostics");

const ROUTES = Object.freeze(["home", "public_status", "assets", "private_api"]);
const REVISION = /^[a-f0-9]{40}$/i;
const CODE = /^[A-Z0-9_]{1,60}$/;

// Read-only diagnosis of bounded structured observations. No secrets, logs, URLs,
// network calls, configuration edits, or inferred credentials.
function diagnoseRelease(input) {
  if (!input || typeof input !== "object" || !REVISION.test(input.expectedRevision || "") ||
      !["pass", "fail", "unknown"].includes(input.ci) ||
      !Array.isArray(input.probes) || input.probes.length > 20) throw new TypeError("Invalid release observations");
  const expected = input.expectedRevision.toLowerCase();
  const findings = [];
  if (input.ci !== "pass") findings.push(input.ci === "fail" ? "ci_failure" : "ci_unverified");
  const seen = new Set();
  for (const p of input.probes) {
    if (!p || !ROUTES.includes(p.route) || seen.has(p.route) ||
        !Number.isInteger(p.status) || p.status < 100 || p.status > 599 ||
        (p.code !== undefined && (typeof p.code !== "string" || !CODE.test(p.code))) ||
        (p.revision != null && (typeof p.revision !== "string" || !REVISION.test(p.revision)))) {
      throw new TypeError("Invalid or duplicate probe");
    }
    seen.add(p.route);
    const publicRoute = p.route !== "private_api";
    if (publicRoute && p.status === 503 && p.code === "AUTH_NOT_CONFIGURED") {
      findings.push("public_auth_configuration_failure");
    } else if (publicRoute && p.status >= 300 && p.status < 400) {
      findings.push("unexpected_public_redirect");
    } else if (publicRoute && p.status !== 200) {
      findings.push("public_access_failure");
    } else if (!publicRoute && p.status !== 401 && p.status !== 403) {
      findings.push("private_boundary_unverified");
    }
    if (publicRoute && (p.route === "home" || p.route === "public_status")) {
      if (!p.revision) findings.push("missing_revision");
      else if (p.revision.toLowerCase() !== expected) findings.push("revision_mismatch");
    }
  }
  if (ROUTES.some(r => !seen.has(r))) findings.push("incomplete_probes");
  const unique = [...new Set(findings)];
  const signals = new Set();
  for (const finding of unique) {
    if (finding === "ci_failure") signals.add("build_failure");
    if (finding.includes("auth") || finding === "private_boundary_unverified") signals.add("authentication");
    if (finding.includes("revision")) signals.add("regression");
    if (finding.includes("public_access") || finding.includes("redirect")) signals.add("unavailable");
  }
  const incidents = [...signals].map(signal => Object.freeze(classifyIncident({ signal })));
  const checks = [];
  if (unique.includes("public_auth_configuration_failure") || unique.includes("revision_mismatch") || unique.includes("missing_revision")) {
    checks.push("verify_project_and_production_alias", "verify_deployed_git_revision", "inspect_environment_variable_presence_without_values");
  }
  if (unique.includes("private_boundary_unverified")) checks.push("verify_private_route_denial");
  if (unique.includes("ci_failure") || unique.includes("ci_unverified")) checks.push("inspect_independent_ci_result");
  if (unique.includes("incomplete_probes") || unique.some(x => x.startsWith("public_") || x === "unexpected_public_redirect")) checks.push("repeat_read_only_public_smoke_tests");
  return Object.freeze({ schemaVersion: 1, expectedRevision: expected,
    findings: Object.freeze(unique), incidents: Object.freeze(incidents),
    nextChecks: Object.freeze(checks), decision: unique.length ? "hold_release" : "independent_review_required",
    observationsVerified: false, executable: false, deploymentAllowed: false });
}
module.exports = { diagnoseRelease };
