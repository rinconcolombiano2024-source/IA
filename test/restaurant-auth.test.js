"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { authorizedRestaurant, authorizedApp } = require("../src/security/app-gateway");
const secret = "r".repeat(32);
const bearer = "Bearer " + secret;
const peers = {
  "rc-ordera": "RC_ORDERA_IA_TOKEN",
  "rc-wallet": "RC_WALLET_IA_TOKEN",
  "rc-wallet-external": "RC_WALLET_EXTERNAL_IA_TOKEN",
  "control-horarios": "RC_HORARIOS_IA_TOKEN",
  "rc-link-hunter": "RC_LINK_HUNTER_IA_TOKEN",
  "genesis-world-global": "RC_GENESIS_IA_TOKEN"
};

test("legacy restaurant and central gateway reject every cross-app duplicate", () => {
  for (const [app, key] of Object.entries(peers)) {
    const env = { RINCON_IA_CHAT_TOKEN: secret, [key]: secret };
    assert.equal(authorizedRestaurant(bearer, env), false, app);
    assert.equal(authorizedApp("rincon-web", bearer, env), false, app);
    assert.equal(authorizedApp(app, bearer, env), false, app);
  }
});

test("unique restaurant credentials work on both routes and peers remain independent", () => {
  const env = { RINCON_IA_CHAT_TOKEN: secret, RC_ORDERA_IA_TOKEN: "o".repeat(32) };
  assert.equal(authorizedRestaurant(bearer, env), true);
  assert.equal(authorizedApp("rincon-web", bearer, env), true);
  assert.equal(authorizedRestaurant("Bearer " + env.RC_ORDERA_IA_TOKEN, env), false);
  assert.equal(authorizedApp("rc-ordera", "Bearer " + env.RC_ORDERA_IA_TOKEN, env), true);
});

test("legacy authorization preserves existing minimum length and long-token compatibility", () => {
  const long = "x".repeat(401);
  assert.equal(authorizedRestaurant("Bearer " + long, { RINCON_IA_CHAT_TOKEN: long }), true);
  assert.equal(authorizedRestaurant("Bearer short", { RINCON_IA_CHAT_TOKEN: "short" }), false);
  assert.equal(authorizedRestaurant(bearer, {}), false);
  assert.equal(authorizedRestaurant(undefined, { RINCON_IA_CHAT_TOKEN: secret }), false);
  assert.equal(authorizedRestaurant("Basic " + secret, { RINCON_IA_CHAT_TOKEN: secret }), false);
});
