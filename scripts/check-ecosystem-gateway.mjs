// No credentials, personal data or paid generation. Empty prompts fail validation
// even if a future regression accidentally allows anonymous access.
const base = "https://rinconcolombianoia.vercel.app";
const apps = ["rincon-web", "rc-ordera", "rc-wallet", "rc-wallet-external", "control-horarios", "rc-link-hunter", "genesis-world-global"];
const paths = ["/api/restaurant-chat", ...apps.map(app => "/api/integrations/" + app + "/chat"), "/api/integrations/unknown-app/chat"];
async function check(path, expected, options = {}) {
  try {
    const response = await fetch(base + path, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000), ...options });
    const status = response.status;
    await response.body?.cancel();
    return { path, expected, status, passed: status === expected };
  } catch {
    return { path, expected, status: null, passed: false };
  }
}
const home = await check("/", 200);
const results = [home];
if (home.passed) {
  results.push(await check("/api/public-status", 200));
  for (const path of paths) {
    results.push(await check(path, 401, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: "", locale: "es" }) }));
  }
}
console.log(JSON.stringify({ results, skipped: home.passed ? [] : paths.concat("/api/public-status"), authenticatedRoundTrips: "not_run" }, null, 2));
if (results.some(result => !result.passed)) process.exitCode = 1;
