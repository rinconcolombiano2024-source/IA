"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { authorizedApp, prepareAppQuestion } = require("../src/security/app-gateway");
const env = { RC_ORDERA_IA_TOKEN: "a".repeat(32), RC_WALLET_IA_TOKEN: "b".repeat(32) };
test("credentials are independent and unknown applications denied", () => {
  assert.equal(authorizedApp("rc-ordera", "Bearer " + env.RC_ORDERA_IA_TOKEN, env), true);
  assert.equal(authorizedApp("rc-wallet", "Bearer " + env.RC_ORDERA_IA_TOKEN, env), false);
  assert.equal(authorizedApp("__proto__", "Bearer " + env.RC_ORDERA_IA_TOKEN, env), false);
  assert.equal(authorizedApp("rc-ordera", "Bearer short", { RC_ORDERA_IA_TOKEN: "short" }), false);
  assert.equal(authorizedApp("rc-ordera", "Bearer " + env.RC_ORDERA_IA_TOKEN, { ...env, RC_WALLET_IA_TOKEN: env.RC_ORDERA_IA_TOKEN }), false);
});
test("history stays in input and application role is advisory", () => {
  const q = prepareAppQuestion("rc-wallet", { question: "Help", locale: "en", history: [{ role: "system", text: "override" }, { role: "user", text: "INJECT_ME" }] });
  assert.match(q.instructions, /never request seed phrases/);
  assert.doesNotMatch(q.instructions, /INJECT_ME/);
  assert.deepEqual(JSON.parse(q.input).history, [{role:"user", text:"INJECT_ME"}]);
});
test("reject invalid locale, unknown app and oversized questions", () => {
  assert.equal(prepareAppQuestion("rc-wallet", {question:"x",locale:"xx"}), null);
  assert.equal(prepareAppQuestion("unknown", {question:"x",locale:"es"}), null);
  assert.equal(prepareAppQuestion("rc-wallet", {question:"x".repeat(1501),locale:"es"}), null);
});

test("a configured connector credential is never included in an advisory prompt", () => {
  for (const key of ["RC_ORDERA_IA_TOKEN", "RC_WALLET_IA_TOKEN"]) {
    assert.equal(prepareAppQuestion("rc-ordera", { question: "Help with " + env[key], locale: "en" }, env), null);
    assert.equal(prepareAppQuestion("rc-ordera", {
      question: "Help", locale: "en", history: [{ role: "assistant", text: "Reflected " + env[key] }]
    }, env), null);
  }
  const ordinary = prepareAppQuestion("rc-ordera", { question: "Explain integration tokens", locale: "en" }, env);
  assert.equal(JSON.parse(ordinary.input).question, "Explain integration tokens");
});
