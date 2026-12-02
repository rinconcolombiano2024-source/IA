"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createGuestAccess } = require("../src/security/guest-access");
const secret = "a".repeat(48);
test("missing secret or atomic reservation fails closed", async () => {
  const access = createGuestAccess({ secret });
  assert.equal(access.issue(), null);
  assert.deepEqual(await access.authorize("invalid"), { allowed: false, code: "GUEST_UNAVAILABLE" });
});
test("signed sessions reject changes and expiry", () => {
  let time = 1796000000000;
  const access = createGuestAccess({ secret, reserve: async () => ({}), now: () => time });
  const token = access.issue();
  assert.ok(access.verify(token));
  assert.equal(access.verify(token + "x"), null);
  assert.equal(access.verify("x" + token.slice(1)), null);
  time += 7 * 86400000;
  assert.equal(access.verify(token), null);
});
test("five consultations then registration requirement", async () => {
  let used = 0;
  const access = createGuestAccess({ secret, reserve: async ({ limit }) => {
    if (used >= limit) return { allowed: false, remaining: 0, reason: "session" };
    return { allowed: true, remaining: limit - ++used };
  } });
  const token = access.issue();
  for (let i = 0; i < 5; i++) assert.deepEqual(await access.authorize(token), { allowed: true, remaining: 4-i });
  assert.equal((await access.authorize(token)).code, "GUEST_LIMIT_REACHED");
});
test("global budget and storage failures do not allow calls", async () => {
  const access = createGuestAccess({ secret, reserve: async () => ({ allowed: false, remaining: 5, reason: "global" }) });
  assert.equal((await access.authorize(access.issue())).code, "GUEST_BUDGET_EXHAUSTED");
  const unavailable = createGuestAccess({ secret, reserve: async () => { throw Error("offline"); } });
  assert.equal((await unavailable.authorize(unavailable.issue())).code, "GUEST_UNAVAILABLE");
});
