"use strict";
const TASKS = Object.freeze(["chat", "code", "research", "translation", "documents"]);
const validModel = value => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,99}$/.test(value);

// Learns a bounded recommendation from operator-supplied labeled observations.
// No training of model weights, collection of private chats, or live routing changes.
function learnModelPreferences(observations, { minimumSamples = 10 } = {}) {
  if (!Number.isSafeInteger(minimumSamples) || minimumSamples < 5 || minimumSamples > 1000 ||
      !Array.isArray(observations) || observations.length > 10000) throw new RangeError("Invalid learning limits");
  const groups = new Map(), ids = new Set();
  for (const o of observations) {
    if (!o || typeof o.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(o.id) ||
        ids.has(o.id) || !TASKS.includes(o.task) || !validModel(o.model) ||
        typeof o.passed !== "boolean") throw new TypeError("Invalid or duplicate observation");
    ids.add(o.id);
    const key = JSON.stringify([o.task, o.model]);
    const g = groups.get(key) || { task: o.task, model: o.model, samples: 0, passes: 0 };
    g.samples++;
    if (o.passed) g.passes++;
    groups.set(key, g);
  }
  const scores = [...groups.values()].map(g => Object.freeze({
    ...g, score: (g.passes + 1) / (g.samples + 2), eligible: g.samples >= minimumSamples
  })).sort((a,b) => a.task.localeCompare(b.task) || b.score - a.score ||
    b.samples - a.samples || a.model.localeCompare(b.model));
  const recommendations = TASKS.map(task => {
    const candidates = scores.filter(s => s.task === task && s.eligible);
    const best = candidates[0], second = candidates[1];
    return Object.freeze({ task, candidate: best && second && best.score > second.score ? best.model : null,
      status: best && second && best.score > second.score ? "holdout_evaluation_required" : "insufficient_comparative_evidence" });
  });
  return Object.freeze({ schemaVersion: 1, observations: ids.size, scores: Object.freeze(scores),
    recommendations: Object.freeze(recommendations), evidenceVerified: false,
    liveRoutingChanged: false, requiresReview: true });
}

// Paired, disjoint holdout cases compare the candidate against the current model.
function evaluateHoldout(trainingIds, cases, { minimumCases = 10 } = {}) {
  if (!Array.isArray(trainingIds) || trainingIds.length > 10000 ||
      !Array.isArray(cases) || cases.length > 1000 ||
      !Number.isSafeInteger(minimumCases) || minimumCases < 5 || minimumCases > 1000) throw new RangeError("Invalid evaluation limits");
  const validId = id => typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
  if (!trainingIds.every(validId) || new Set(trainingIds).size !== trainingIds.length) throw new TypeError("Invalid training identifiers");
  const seen = new Set(trainingIds);
  let baselinePasses = 0, candidatePasses = 0, regressions = 0;
  for (const c of cases) {
    if (!c || !validId(c.id) || seen.has(c.id) || typeof c.baselinePassed !== "boolean" ||
        typeof c.candidatePassed !== "boolean") throw new TypeError("Invalid, duplicate or overlapping holdout case");
    seen.add(c.id);
    if (c.baselinePassed) baselinePasses++;
    if (c.candidatePassed) candidatePasses++;
    if (c.baselinePassed && !c.candidatePassed) regressions++;
  }
  const improved = cases.length >= minimumCases && candidatePasses > baselinePasses && regressions === 0;
  return Object.freeze({ samples: cases.length, baselinePasses, candidatePasses, regressions,
    decision: improved ? "independent_review_required" : "retain_baseline",
    evidenceVerified: false, deploymentAllowed: false });
}
module.exports = { learnModelPreferences, evaluateHoldout };
