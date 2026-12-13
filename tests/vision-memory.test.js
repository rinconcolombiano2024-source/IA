"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { canonicalJson, researchIntegrityDigest } = require("../src/infinity/research-integrity");
const { verifyResearchIntegrity } = require("../src/infinity/research-integrity-verify");
const { createVisionMemory } = require("../src/infinity/vision-memory");

const input = {
  research: {
    question: "Can cooling reduce water?", hypothesis: "Air cooling may reduce water use",
    sourceUrl: "https://example.org/study", sourceTitle: "Synthetic evidence",
    steps: [{ action: "Compare equivalent workloads", expectedObservation: "Water use" }],
    successCriterion: "Water usage decreases"
  },
  metrics: [{ metric: "water_liters", baseline: 100, candidate: 80, direction: "lower", minimumImprovementPercent: 10 }]
};
const alice = { tenantId: "tenant-a", userId: "alice" };
const bob = { tenantId: "tenant-a", userId: "bob" };
const outsider = { tenantId: "tenant-b", userId: "alice" };

test("canonical integrity is stable, detects tampering and rejects unsafe structures", () => {
  const record = { z: [1, true], a: "é" };
  const digest = researchIntegrityDigest(record);
  assert.equal(digest, researchIntegrityDigest({ a: "é", z: [1, true] }));
  assert.equal(verifyResearchIntegrity(record, digest), true);
  assert.equal(verifyResearchIntegrity({ ...record, a: "changed" }, digest), false);
  assert.throws(() => verifyResearchIntegrity(record, "bad"));
  assert.throws(() => canonicalJson(JSON.parse('{"__proto__":{}}')));
  assert.throws(() => canonicalJson({ value: Infinity }));
  assert.throws(() => canonicalJson(Array(2)));
  assert.throws(() => canonicalJson({ get value() { throw new Error("getter executed"); } }), /accessor/);
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => canonicalJson(cyclic), /Cyclic/);
  let deep = {}; for (let i = 0; i < 40; i++) deep = { deep };
  assert.throws(() => canonicalJson(deep), /structural limit/);
  assert.throws(() => canonicalJson({ a: "é".repeat(40000) }), /integrity limit/);
});

test("memory preserves assessment, isolates both owner and tenant, supports deletion", () => {
  const memory = createVisionMemory({ maxEntries: 3, maxPerOwner: 1 });
  const a = memory.add(alice, input);
  assert.equal(memory.durable, false);
  assert.equal(a.record.verified, false);
  assert.equal(a.record.executable, false);
  assert.equal(a.record.deploymentAllowed, false);
  assert.ok(Object.isFrozen(a.record));
  assert.equal(memory.get(alice, a.id), a);
  assert.equal(memory.get(bob, a.id), null);
  assert.equal(memory.get(outsider, a.id), null);
  assert.deepEqual(memory.list(bob), []);
  assert.equal(memory.remove(bob, a.id), false);
  assert.throws(() => memory.add(alice, input), /capacity/);
  memory.add(bob, input);
  memory.add(outsider, input);
  assert.throws(() => memory.add({ tenantId: "other", userId: "user" }, input), /capacity/);
  assert.equal(memory.remove(alice, a.id), true);
  assert.equal(memory.get(alice, a.id), null);
  assert.equal(memory.list(alice).length, 0);
  assert.ok(memory.add(alice, input));
  assert.throws(() => memory.list({ tenantId: "a" }));
});

test("archive CLI seals and verifies against independent digest; rejects altered records", () => {
  const script = path.resolve(__dirname, "../scripts/vision-archive.cjs");
  const run = (args, value) => spawnSync(process.execPath, [script, ...args], { input: JSON.stringify(value), encoding: "utf8", timeout: 5000 });
  const sealed = run(["seal"], input);
  assert.equal(sealed.status, 0, sealed.stderr);
  const envelope = JSON.parse(sealed.stdout);
  const check = run(["verify", envelope.digest], envelope);
  assert.equal(check.status, 0, check.stderr);
  assert.deepEqual(JSON.parse(check.stdout), { integrityMatches: true, evidenceVerified: false, deploymentAllowed: false });
  envelope.record.deploymentAllowed = true;
  assert.notEqual(run(["verify", envelope.digest], envelope).status, 0);
  envelope.digest = researchIntegrityDigest(envelope.record);
  assert.notEqual(run(["verify", JSON.parse(sealed.stdout).digest], envelope).status, 0);
});
