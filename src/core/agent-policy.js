"use strict";

// Pure planning policy. No network, persistence, execution or credentials.
const AGENTS = Object.freeze({
  commercial: Object.freeze(["draft", "plan"]),
  support: Object.freeze(["draft", "explain"]),
  administration: Object.freeze(["draft", "plan"]),
  finance: Object.freeze(["explain", "plan"]),
  engineering: Object.freeze(["explain", "plan"]),
  audit: Object.freeze(["explain", "plan"])
});
const APPROVAL = Object.freeze(["send-message", "schedule", "write-record"]);

function planAgentAction(agent, action) {
  if (typeof agent !== "string" || !Object.hasOwn(AGENTS, agent) ||
      typeof action !== "string") return Object.freeze({ decision: "deny", executable: false });
  const decision = AGENTS[agent].includes(action) ? "draft-only" :
    APPROVAL.includes(action) ? "human-review" : "deny";
  return Object.freeze({ decision, executable: false });
}

module.exports = { planAgentAction };
