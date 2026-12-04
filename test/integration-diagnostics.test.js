"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyIncident } = require("../src/core/integration-diagnostics");

test("supported signals return advisory checks, never verified causes or executable actions", () => {
  for (const signal of ["unavailable", "timeout", "authentication", "rate_limit", "invalid_response", "regression", "build_failure", "performance"]) {
    const result = classifyIncident({ signal });
    assert.equal(result.signal, signal);
    assert.equal(result.verified, false);
    assert.equal(result.executable, false);
    assert.equal(result.evidence, "caller_reported");
    assert.ok(result.nextChecks.length > 0);
  }
});
test("reject unknown, malformed or additional data rather than echoing it", () => {
  for (const input of [null, [], {}, { signal: "__proto__" }, { signal: "constructor" }, { signal: 503 }, { signal: "timeout", secret: "excluded" }]) {
    assert.equal(classifyIncident(input), null);
  }
});
