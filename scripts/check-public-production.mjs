import { pathToFileURL } from "node:url";

// Read-only production smoke test. No API key, password or paid model call is needed.
// Intentionally sends an empty prompt to verify public text validation without paid generation.
const publicUrl = "https://rinconcolombianoia.vercel.app";
const revisionPattern = /^[a-f0-9]{40}$/i;
const retries = 20;
const intervalMs = 10_000;

function safeDiagnosticToken(value) {
  return typeof value === "string" && /^[A-Z0-9_]{1,60}$/.test(value) ? value : "unknown";
}

function responseRevision(response) {
  const revision = response.headers.get("x-mi-ia-revision");
  return revisionPattern.test(revision || "") ? revision.toLowerCase() : null;
}

function isJson(response) {
  return (response.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase() === "application/json";
}

function verifyExpectedRevision(route, response, expected) {
  if (!expected) return;
  const revision = responseRevision(response);
  if (!revision) throw new Error(route + ": production revision header missing");
  if (revision !== expected.toLowerCase()) {
    throw new Error(route + ": production revision differs from expected GitHub SHA: " + revision);
  }
}

async function errorCode(response) {
  if (!isJson(response)) return "unknown";
  return safeDiagnosticToken(await response.json().then(value => value?.code).catch(() => null));
}

async function describeFailure(route, expected, response) {
  return route + ": expected " + expected + "; got " + response.status +
    "; revision=" + (responseRevision(response) || "unknown") +
    "; platform=" + safeDiagnosticToken(response.headers.get("x-vercel-error")) +
    "; code=" + await errorCode(response);
}

export async function verifyPublicProduction({ base = publicUrl, expectedRevision, fetchImpl = fetch } = {}) {
  const origin = base.replace(/\/+$/, "");
  const request = async (path, options = {}) => {
    const response = await fetchImpl(origin + path, {
      signal: AbortSignal.timeout(12_000),
      ...options,
      redirect: "manual"
    });
    // The smoke test must certify the configured endpoint, not a redirected
    // login, deployment, or another origin. Never forward the POST probe.
    if (response.redirected || (response.status >= 300 && response.status < 400)) {
      await response.body?.cancel();
      throw new Error(path + ": unexpected redirect");
    }
    return response;
  };
  const home = await request("/");
  if (home.status !== 200 || !String(home.headers.get("content-type")).includes("text/html")) {
    throw new Error(await describeFailure("GET /", "HTML 200", home));
  }
  if (!(await home.text()).includes('id="promptForm"')) {
    throw new Error("Production homepage is not the expected IA interface");
  }
  const revision = responseRevision(home);
  const expected = expectedRevision || revision;
  verifyExpectedRevision("GET /", home, expected);
  const status = await request("/api/public-status", {
    headers: { Accept: "application/json" }
  });
  if (status.status !== 200 || !isJson(status)) {
    throw new Error(await describeFailure("GET /api/public-status", "JSON 200", status));
  }
  verifyExpectedRevision("GET /api/public-status", status, expected);
  const data = await status.json();
  if (data?.ok !== true || data?.publicAccess !== true ||
      data?.requiresAuthenticationForGeneration !== false || data?.publicTextOnly !== true) {
    throw new Error("Public status has an unexpected access policy");
  }

  const app = await request("/app.js");
  if (app.status !== 200 || !/javascript/i.test(app.headers.get("content-type") || "")) {
    throw new Error("GET /app.js: expected 200; got " + app.status);
  }

  const css = await request("/styles.css");
  if (css.status !== 200 || !String(css.headers.get("content-type")).includes("text/css")) {
    throw new Error("Public stylesheet unavailable");
  }
  // Empty prompt is rejected before any provider invocation even if auth breaks.
  const denied = await request("/api/run", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ prompt: "" })
  });
  if (denied.status !== 400 || !isJson(denied)) {
    throw new Error(await describeFailure("POST /api/run", "JSON 400", denied));
  }
  if (denied.headers.has("www-authenticate")) {
    throw new Error("Anonymous JSON API call unexpectedly triggers HTTP Basic login");
  }
  if (await errorCode(denied) !== "INVALID_PROMPT") {
    throw new Error("POST /api/run: 400 response is missing the application's INVALID_PROMPT code");
  }
  verifyExpectedRevision("POST /api/run", denied, expected);
  return revision;
}

async function main() {
  let lastError = null;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const revision = await verifyPublicProduction({
        base: process.env.IA_PUBLIC_URL || publicUrl,
        expectedRevision: process.env.GITHUB_SHA
      });
      console.log("PASS: public website reachable; anonymous empty text request safely rejected. Revision: " + (revision || "not advertised"));
      return;
    } catch (error) {
      lastError = error;
      console.log("Production check " + attempt + "/" + retries + ": " +
        String(error.message || error).slice(0, 220));
      if (attempt !== retries) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }
  }
  console.error("FAIL: production access check did not pass. " +
    "Review Vercel deployment status, production aliases/rollback, protection and runtime logs.");
  console.error("Last observed error: " + String(lastError?.message || lastError).slice(0, 240));
  process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
