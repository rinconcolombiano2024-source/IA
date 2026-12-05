"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");

const identities = [
  ["rincon-web", "RINCON_IA_CHAT_TOKEN"],
  ["rc-ordera", "RC_ORDERA_IA_TOKEN"],
  ["rc-wallet", "RC_WALLET_IA_TOKEN"],
  ["rc-wallet-external", "RC_WALLET_EXTERNAL_IA_TOKEN"],
  ["control-horarios", "RC_HORARIOS_IA_TOKEN"],
  ["rc-link-hunter", "RC_LINK_HUNTER_IA_TOKEN"],
  ["genesis-world-global", "RC_GENESIS_IA_TOKEN"]
];
async function freePort() {
  const listener = http.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close(err => err ? reject(err) : resolve()));
  return port;
}

test("all integration HTTP routes isolate credentials before model invocation", { timeout: 30000 }, async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ia-gateway-test-"));
  const port = await freePort();
  const tokens = Object.fromEntries(identities.map(([, key], i) => [key, "fixture-" + String(i).repeat(32)]));
  // Copy only runtime source and public assets, never .env or existing data.
  const source = path.join(__dirname, "..");
  const fixture = path.join(temp, "app");
  fs.mkdirSync(fixture);
  for (const entry of ["server.js", "src", "public"]) {
    fs.cpSync(path.join(source, entry), path.join(fixture, entry), { recursive: true });
  }
  const providerCalls = path.join(temp, "provider-calls.log");
  const providerFixture = path.join(temp, "provider-fixture.cjs");
  fs.writeFileSync(providerFixture, String.raw`
const assert = require("node:assert/strict");
const fs = require("node:fs");
globalThis.fetch = async (url, options) => {
  assert.equal(String(url), "https://provider.fixture.invalid/v1/responses");
  assert.equal(options.method, "POST");
  const { instructions, input } = JSON.parse(options.body);
  const language = /Respond in (?:natural )?(Spanish|Polish|English)\./.exec(instructions)?.[1];
  assert.ok(language);
  assert.ok(input.trim());
  fs.appendFileSync(process.env.ECOSYSTEM_FIXTURE_PROVIDER_CALLS, language + "\n");
  return new Response(JSON.stringify({ output_text: "Fixture response for " + language }), {
    headers: { "content-type": "application/json" }
  });
};
`);
  const child = spawn(process.execPath, ["--require", providerFixture, path.join(fixture, "server.js")], {
    cwd: fixture,
    env: { PORT: String(port), VERCEL: "1", TMPDIR: temp, TEMP: temp, TMP: temp,
      AI_STATE_STORE: "local", AI_MODEL_DISCOVERY_ENABLED: "false", MI_IA_MAX_DIAGNOSTICS_ENABLED: "true",
      APP_AUTH_USER: "fixture-admin", APP_AUTH_PASSWORD: "fixture-password-not-production",
      AI_RUN_RATE_MAX: "40", OPENAI_API_KEY: "fixture-model-key", OPENAI_BASE_URL: "https://provider.fixture.invalid/v1",
      ECOSYSTEM_FIXTURE_PROVIDER_CALLS: providerCalls,
      ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", XAI_API_KEY: "", GROQ_API_KEY: "", ...tokens },
    stdio: "ignore"
  });
  const exited = new Promise(resolve => { child.once("close", resolve); child.once("error", resolve); });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
    fs.rmSync(temp, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + port;
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(base + "/api/public-status", { signal: AbortSignal.timeout(1000) });
      ready = response.status === 200;
      await response.body?.cancel();
      if (ready) break;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 75));
  }
  assert.equal(ready, true, "isolated server failed to start");
  async function post(route, token, expected) {
    // Invalid question guarantees no paid generation even with valid credentials.
    const response = await fetch(base + route, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(2000),
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify({ question: "", locale: "es" })
    });
    await response.body?.cancel();
    assert.equal(response.status, expected, route);
  }
  for (const [app, key] of identities) {
    const route = "/api/integrations/" + app + "/chat";
    await post(route, undefined, 401);
    await post(route, tokens[key], 400);
    for (const [, other] of identities) {
      if (other !== key) await post(route, tokens[other], 401);
    }
  }
  for (const [app, key] of identities) {
    const route = "/api/integrations/" + app + "/diagnostics";
    await post(route, undefined, 401);
    await post(route, tokens[key], 400);
    for (const [, other] of identities) {
      if (other !== key) await post(route, tokens[other], 401);
    }
    const result = await fetch(base + route, {
      method: "POST", signal: AbortSignal.timeout(2000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + tokens[key] },
      body: JSON.stringify({ signal: "unavailable" })
    });
    assert.equal(result.status, 200);
    const diagnosis = await result.json();
    assert.equal(diagnosis.verified, false);
    assert.equal(diagnosis.executable, false);
    assert.equal(diagnosis.signal, "unavailable");
  }
  async function getStatus(app, token, expected) {
    const response = await fetch(base + "/api/integrations/" + app + "/status", {
      headers: token ? { Authorization: "Bearer " + token } : {},
      signal: AbortSignal.timeout(2000)
    });
    assert.equal(response.status, expected, app);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const payload = await response.json();
    if (expected === 200) {
      assert.deepEqual(payload, { app, contractVersion: 1, diagnosticsEnabled: true });
    } else {
      assert.deepEqual(payload, { error: "unauthorized" });
    }
  }
  for (const [app, key] of identities) {
    await getStatus(app, undefined, 401);
    await getStatus(app, tokens[key], 200);
    for (const [, other] of identities) {
      if (other !== key) await getStatus(app, tokens[other], 401);
    }
  }
  await getStatus("unknown-app", tokens.RC_ORDERA_IA_TOKEN, 401);
  const { verifyEcosystem } = await import("../scripts/check-ecosystem-gateway.mjs");
  const report = await verifyEcosystem({
    apps: identities.map(([app]) => app),
    env: tokens,
    fetchImpl: (url, options) => fetch(base + new URL(url).pathname, options)
  });
  assert.equal(report.passed, true);
  assert.equal(report.authenticatedRoundTrips.length, identities.length);
  for (const result of report.authenticatedRoundTrips) {
    assert.equal(result.connection, "verified");
    assert.equal(result.diagnostics, "verified");
    assert.equal(result.chat, "not_run");
  }
  const missing = await verifyEcosystem({
    apps: ["rc-ordera"],
    env: {},
    fetchImpl: (url, options) => fetch(base + new URL(url).pathname, options)
  });
  assert.equal(missing.passed, false);
  assert.deepEqual(missing.authenticatedRoundTrips, [{ app: "rc-ordera", connection: "not_configured" }]);

  const unavailable = await verifyEcosystem({
    apps: ["rc-ordera"],
    env: tokens,
    fetchImpl: (url, options) => {
      assert.equal(new URL(url).pathname, "/");
      assert.equal(options.headers?.Authorization, undefined);
      return Promise.resolve(new Response("", { status: 503 }));
    }
  });
  assert.equal(unavailable.passed, false);
  assert.equal(unavailable.authenticatedRoundTrips, "not_run");

  await post("/api/restaurant-chat", undefined, 401);
  await post("/api/restaurant-chat", tokens.RC_ORDERA_IA_TOKEN, 401);
  await post("/api/restaurant-chat", tokens.RINCON_IA_CHAT_TOKEN, 400);
  await post("/api/integrations/unknown-app/chat", tokens.RINCON_IA_CHAT_TOKEN, 401);
  const home = await fetch(base + "/", { signal: AbortSignal.timeout(2000) });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /id="promptForm"/);
  assert.equal(fs.existsSync(providerCalls), false);

  for (const [app] of identities) {
    const advisory = await verifyEcosystem({
      apps: [app], includeChat: true, env: tokens,
      fetchImpl: (url, options) => fetch(base + new URL(url).pathname, options)
    });
    assert.equal(advisory.passed, true, JSON.stringify(advisory));
    assert.deepEqual(advisory.authenticatedRoundTrips[0].chat, {
      es: { passed: true, status: 200 },
      pl: { passed: true, status: 200 },
      en: { passed: true, status: 200 }
    });
  }
  const expectedLanguages = identities.flatMap(() => ["Spanish", "Polish", "English"]);
  assert.deepEqual(fs.readFileSync(providerCalls, "utf8").trim().split("\n"), expectedLanguages);
});
