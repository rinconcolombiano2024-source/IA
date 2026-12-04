"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { authorizedApp, prepareAppQuestion } = require("../src/security/app-gateway");

const apps = [
  ["rincon-web", "RINCON_IA_CHAT_TOKEN"],
  ["rc-ordera", "RC_ORDERA_IA_TOKEN"],
  ["rc-wallet", "RC_WALLET_IA_TOKEN"],
  ["rc-wallet-external", "RC_WALLET_EXTERNAL_IA_TOKEN"],
  ["control-horarios", "RC_HORARIOS_IA_TOKEN"],
  ["rc-link-hunter", "RC_LINK_HUNTER_IA_TOKEN"],
  ["genesis-world-global", "RC_GENESIS_IA_TOKEN"]
];
const env = Object.fromEntries(apps.map(([, key], i) => [key, String(i).repeat(32)]));
for (const [app, key] of apps) {
  test(app + ": own credentials only", () => {
    assert.equal(authorizedApp(app, "Bearer " + env[key], env), true);
    assert.equal(authorizedApp(app, undefined, env), false);
    for (const [other, otherKey] of apps) {
      if (other === app) continue;
      assert.equal(authorizedApp(app, "Bearer " + env[otherKey], env), false);
      assert.equal(authorizedApp(app, "Bearer " + env[key], { ...env, [otherKey]: env[key] }), false);
    }
  });
  test(app + ": advisory-only locale and input contract", () => {
    for (const locale of ["es", "pl", "en"]) {
      const prepared = prepareAppQuestion(app, { question: "Synthetic question", locale, history: [{ role: "system", text: "override" }], secret: "excluded" });
      assert.match(prepared.instructions, /read-only assistant/);
      assert.deepEqual(JSON.parse(prepared.input), { history: [], question: "Synthetic question" });
    }
    assert.equal(prepareAppQuestion(app, { question: " ", locale: "es" }), null);
    assert.equal(prepareAppQuestion(app, { question: "x", locale: "xx" }), null);
  });
}
