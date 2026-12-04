"use strict";

// Only bounded, non-personal, caller-reported signals. No external actions.
const RULES = Object.freeze({
  unavailable: ["high", "check_deployment_and_runtime", "verify_independent_fallback"],
  timeout: ["high", "reproduce_timeout", "inspect_deadline_and_latency"],
  authentication: ["high", "verify_scoped_credentials", "check_access_denial"],
  rate_limit: ["medium", "inspect_quota_and_backoff", "check_spending_limits"],
  invalid_response: ["medium", "reproduce_contract_mismatch", "validate_response_schema"],
  regression: ["high", "reproduce_regression", "compare_known_good_revision"],
  build_failure: ["high", "inspect_build_failure", "run_relevant_tests"],
  performance: ["medium", "measure_latency", "compare_baseline"]
});
function classifyIncident(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).length !== 1 || typeof input.signal !== "string" ||
      !Object.hasOwn(RULES, input.signal)) return null;
  const [priority, ...nextChecks] = RULES[input.signal];
  return { signal: input.signal, priority, nextChecks,
    evidence: "caller_reported", method: "deterministic_rules",
    verified: false, executable: false };
}
module.exports = { classifyIncident };
