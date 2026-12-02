"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { prepareAppQuestion } = require("../src/security/app-gateway");

test("gateway rejects non-string locales without coercion or exceptions", () => {
  for (const locale of [["es"], ["pl"], { toString: null }, { valueOf: null, toString: null }, null, undefined, true, 1]) {
    assert.equal(prepareAppQuestion("rc-wallet", { question: "Help", locale }), null);
  }
});

test("gateway preserves supported languages across all seven applications", () => {
  const apps = ["rincon-web", "rc-ordera", "rc-wallet", "rc-wallet-external", "control-horarios", "rc-link-hunter", "genesis-world-global"];
  for (const app of apps) {
    for (const [locale, language] of Object.entries({ es: "Spanish", pl: "Polish", en: "English" })) {
      const prepared = prepareAppQuestion(app, { question: " Help ", locale });
      assert.ok(prepared);
      assert.ok(prepared.instructions.includes("Respond in " + language));
      assert.equal(JSON.parse(prepared.input).question, "Help");
    }
  }
});
