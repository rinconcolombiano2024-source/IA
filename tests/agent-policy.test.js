"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { planAgentAction } = require("../src/core/agent-policy");

test("known agents can only plan or draft", () => {
  for (const agent of ["commercial", "support", "administration", "finance", "engineering", "audit"]) {
    assert.deepEqual(planAgentAction(agent, agent === "commercial" || agent === "administration" ? "draft" : "explain"), { decision: "draft-only", executable: false });
  }
});
test("external actions require review and remain non-executable", () => {
  for (const action of ["send-message", "schedule", "write-record"]) {
    assert.deepEqual(planAgentAction("commercial", action), { decision: "human-review", executable: false });
  }
});
test("unknown agents and actions are denied, including prototype names", () => {
  for (const [agent, action] of [["__proto__", "draft"], ["constructor", "draft"], [null, "draft"], ["finance", "transfer-money"], ["support", "read-private-record"], ["engineering", "deploy"], ["audit", "toString"], ["commercial", {}]]) {
    assert.deepEqual(planAgentAction(agent, action), { decision: "deny", executable: false });
  }
});
