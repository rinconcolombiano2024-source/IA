"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { publicChatFailure, requirePublicText } = require("../src/core/public-chat-recovery");
const { executeWithFallback } = require("../src/core/fallback-executor");
test("public model errors have safe distinct messages and never include upstream details", () => {
  for (const [status, code, http] of [[401,"MODEL_ACCESS_UNAVAILABLE",503],[403,"MODEL_ACCESS_UNAVAILABLE",503],[429,"MODEL_CAPACITY_UNAVAILABLE",503],[404,"MODEL_REQUEST_REJECTED",502],[400,"MODEL_REQUEST_REJECTED",502],[503,"MODEL_UPSTREAM_FAILURE",502]]) {
    const r = publicChatFailure({ code: "PROVIDER_HTTP_ERROR", providerStatus: status, message: "private token secret" });
    assert.equal(r.code, code);
    assert.equal(r.status, http);
    assert.doesNotMatch(JSON.stringify(r), /private token secret/);
  }
  assert.equal(publicChatFailure({code:"NO_MODEL_AVAILABLE"}).code,"TEXT_MODEL_UNAVAILABLE");
  assert.equal(publicChatFailure({code:"PROVIDER_NETWORK_ERROR"}).code,"MODEL_RESPONSE_UNAVAILABLE");
  assert.equal(publicChatFailure({code:"INVALID_JSON"}),null);
  assert.equal(publicChatFailure({code:"UPSTREAM_TIMEOUT"}),null);
});
test("empty or malformed model output falls through to the next text model", async () => {
  let calls = 0;
  const result = await executeWithFallback({
    plan: {primary:{provider:"a",id:"a"},fallback:{provider:"b",id:"b"}},
    intent: "text", providerFor: selection => selection,
    execute: async () => requirePublicText(++calls === 1 ? "  " : " Hola ")
  });
  assert.equal(result.result,"Hola");
  assert.equal(result.fallbackUsed,true);
  assert.equal(calls,2);
  assert.throws(() => requirePublicText(null), {code:"PROVIDER_INVALID_RESPONSE"});
});
