import test from "node:test";
import assert from "node:assert/strict";
import { verifyPublicProduction } from "../scripts/check-public-production.mjs";

const base = "https://mi-ia.test";
const revision = "a".repeat(40);
const olderRevision = "b".repeat(40);
const publicStatus = {
  ok: true,
  publicAccess: true,
  requiresAuthenticationForGeneration: false,
  publicTextOnly: true
};

function textResponse(body, type) {
  return new Response(body, {
    headers: { "content-type": type, "x-mi-ia-revision": revision }
  });
}

function jsonResponse(body, status = 200, sha = revision) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...(sha ? { "x-mi-ia-revision": sha } : {})
    }
  });
}

function fixture(overrides = {}) {
  const responses = {
    "/": () => textResponse('<form id="promptForm"></form>', "text/html"),
    "/api/public-status": () => jsonResponse(publicStatus),
    "/app.js": () => textResponse("", "application/javascript"),
    "/styles.css": () => textResponse("", "text/css"),
    "/api/run": () => jsonResponse({ code: "INVALID_PROMPT" }, 400),
    ...overrides
  };
  const calls = [];
  return {
    calls,
    async verify(expectedRevision = revision) {
      return verifyPublicProduction({
        base,
        expectedRevision,
        fetchImpl: async (target, options) => {
          const url = new URL(target);
          assert.equal(url.origin, base);
          calls.push({ path: url.pathname, ...options });
          return responses[url.pathname]();
        }
      });
    }
  };
}

test("the public smoke check verifies the app and makes only an empty anonymous text probe", async () => {
  const { calls, verify } = fixture();
  assert.equal(await verify(), revision);
  assert.deepEqual(calls.map(call => call.path), ["/", "/api/public-status", "/app.js", "/styles.css", "/api/run"]);
  const post = calls.at(-1);
  assert.equal(post.method, "POST");
  assert.deepEqual(JSON.parse(post.body), { prompt: "" });
  assert.equal(new Headers(post.headers).has("authorization"), false);
});

test("the public smoke check requires current revisions on both API responses", async () => {
  await assert.rejects(fixture({
    "/api/public-status": () => jsonResponse(publicStatus, 200, olderRevision)
  }).verify(), /GET \/api\/public-status: production revision differs/);
  await assert.rejects(fixture({
    "/api/run": () => jsonResponse({ code: "INVALID_PROMPT" }, 400, olderRevision)
  }).verify(), /POST \/api\/run: production revision differs/);
  await assert.rejects(fixture({
    "/api/run": () => jsonResponse({ code: "INVALID_PROMPT" }, 400, null)
  }).verify(), /POST \/api\/run: production revision header missing/);
});

test("the public smoke check rejects a proxy 401 and an unrelated JSON 400", async () => {
  await assert.rejects(fixture({
    "/api/run": () => new Response("<h1>Login</h1>", {
      status: 401,
      headers: { "content-type": "text/html", "x-mi-ia-revision": revision }
    })
  }).verify(), /POST \/api\/run: expected JSON 400; got 401/);
  await assert.rejects(fixture({
    "/api/run": () => jsonResponse({ code: "UNRELATED" }, 400)
  }).verify(), /missing the application's INVALID_PROMPT code/);
});

test("the public smoke check reports the configuration error without logging response details", async () => {
  const { verify } = fixture({
    "/api/run": () => jsonResponse({ code: "AUTH_NOT_CONFIGURED", detail: "private-fixture-detail" }, 503)
  });
  await assert.rejects(verify(), error => {
    assert.match(error.message, /POST \/api\/run: expected JSON 400; got 503/);
    assert.match(error.message, /code=AUTH_NOT_CONFIGURED/);
    assert.doesNotMatch(error.message, /private-fixture-detail/);
    return true;
  });
});

test("production probes never follow redirects, including the anonymous POST", async () => {
  for (const route of ["/", "/api/public-status", "/app.js", "/styles.css", "/api/run"]) {
    const {calls,verify} = fixture({
      [route]: () => new Response(null, {status: 307, headers: {location: "https://other.test/private"}})
    });
    await assert.rejects(verify(), /unexpected redirect/);
    assert.ok(calls.every(call => call.redirect === "manual"));
    assert.equal(calls.at(-1).path, route);
  }
});

test("production probe rejects a response already marked as redirected", async () => {
  const {verify} = fixture({
    "/": () => {
      const response = textResponse('<form id="promptForm"></form>', "text/html");
      Object.defineProperty(response, "redirected", {value: true});
      return response;
    }
  });
  await assert.rejects(verify(), /unexpected redirect/);
});

test("production smoke rejects the legacy authenticated-generation policy", async () => {
  await assert.rejects(fixture({
    "/api/public-status": () => jsonResponse({ ...publicStatus, requiresAuthenticationForGeneration: true })
  }).verify(), /unexpected access policy/);
});
