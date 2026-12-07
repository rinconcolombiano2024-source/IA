import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import gateway from "../src/security/app-gateway.js";

const { appIds, appTokenName } = gateway;
const origin = "https://rinconcolombianoia.vercel.app";
const integrationPath = app => "/api/integrations/" + app;
const chatPath = app => app === "rincon-web" ? "/api/restaurant-chat" : integrationPath(app) + "/chat";
const questions = {
  es: "Da un ejemplo ficticio de una tarea de lectura que esta aplicación puede ayudar a explicar, en una frase.",
  pl: "W jednym zdaniu podaj fikcyjny przykład zadania informacyjnego, które ta aplikacja pomaga wyjaśnić.",
  en: "In one sentence, give a fictional example of a read-only task this application can help explain."
};

const jsonBody = data => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data)
});

async function readJson(response, maxBytes) {
  if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let content = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(content + decoder.decode());
      size += value.byteLength;
      if (size > maxBytes) return null;
      content += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function probe(fetchImpl, path, expected, options = {}, validate = null) {
  let response;
  try {
    response = await fetchImpl(origin + path, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(options.method === "POST" ? 15000 : 10000),
      ...options
    });
    const result = { path, expected, status: response.status, passed: response.status === expected };
    if (result.passed && validate) {
      result.value = await validate(response);
      result.passed = Boolean(result.value);
    }
    return result;
  } catch {
    return { path, expected, status: response?.status ?? null, passed: false };
  } finally {
    await response?.body?.cancel().catch(() => {});
  }
}

async function verifyApp(app, { env, includeChat, fetchImpl }) {
  const token = env[appTokenName(app)];
  if (typeof token !== "string" || !/^[!-~]{32,400}$/.test(token)) {
    return { app, connection: "not_configured" };
  }
  const headers = { Accept: "application/json", Authorization: "Bearer " + token };
  const path = integrationPath(app);
  const check = await probe(fetchImpl, path + "/status", 200, { headers }, async response => {
    const value = await readJson(response, 2048);
    if (value?.app !== app || value?.contractVersion !== 1 || typeof value.diagnosticsEnabled !== "boolean") {
      return null;
    }
    const revision = response.headers.get("x-mi-ia-revision");
    return { diagnosticsEnabled: value.diagnosticsEnabled, revision: /^[a-f0-9]{40}$/i.test(revision ?? "") ? revision : null };
  });
  if (!check.passed) return { app, connection: "failed", status: check.status };

  const result = { app, connection: "verified", revision: check.value.revision, diagnostics: "disabled", chat: "not_run" };
  if (check.value.diagnosticsEnabled) {
    const options = jsonBody({ signal: "unavailable" });
    const diagnostic = await probe(fetchImpl, path + "/diagnostics", 200, { ...options, headers: { ...options.headers, ...headers } }, async response => {
      const value = await readJson(response, 2048);
      return value?.signal === "unavailable" && value.priority === "high" && value.evidence === "caller_reported" &&
        value.method === "deterministic_rules" && value.verified === false && value.executable === false;
    });
    result.diagnostics = diagnostic.passed ? "verified" : "failed";
  }
  if (includeChat && result.diagnostics !== "failed") {
    const chat = {};
    for (const [locale, question] of Object.entries(questions)) {
      const options = jsonBody({ question, locale });
      const reply = await probe(fetchImpl, chatPath(app), 200, { ...options, headers: { ...options.headers, ...headers } }, async response => {
        const value = await readJson(response, 16000);
        const limit = app === "rincon-web" ? 1200 : 2000;
        return typeof value?.answer === "string" && Boolean(value.answer.trim()) && value.answer.length <= limit;
      });
      chat[locale] = { passed: reply.passed, status: reply.status };
      if (!reply.passed) break;
    }
    result.chat = chat;
  }
  return result;
}

export async function verifyEcosystem({ apps = [], includeChat = false, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const selected = [...new Set(apps)];
  if (!selected.every(app => appIds.includes(app))) throw new Error("Unknown application");
  if (includeChat && selected.length !== 1) throw new Error("Choose one application for advisory checks");
  const home = await probe(fetchImpl, "/", 200, {}, response =>
    response.headers.get("content-type")?.startsWith("text/html") === true
  );
  const results = [home];
  if (home.passed) {
    results.push(await probe(fetchImpl, "/api/public-status", 200, {}, async response => {
      const value = await readJson(response, 2048);
      return value?.ok === true && value.publicAccess === true && value.requiresAuthenticationForGeneration === false && value.publicTextOnly === true;
    }));
  }
  const statusPaths = [...(selected.length ? selected : appIds), "unknown-app"].map(app => integrationPath(app) + "/status");
  const chatPaths = selected.length
    ? selected.map(chatPath)
    : ["/api/restaurant-chat", ...appIds.map(app => integrationPath(app) + "/chat")];
  chatPaths.push(integrationPath("unknown-app") + "/chat");
  const publicReady = results.length === 2 && results.every(result => result.passed);
  if (publicReady) {
    for (const path of statusPaths) results.push(await probe(fetchImpl, path, 401));
    for (const path of chatPaths) {
      // An empty question also prevents a paid call if anonymous auth regresses.
      results.push(await probe(fetchImpl, path, 401, jsonBody({ question: "", locale: "es" })));
    }
  }
  const anonymousAccessDenied = publicReady && results.every(result => result.passed);
  const roundTrips = [];
  if (anonymousAccessDenied) {
    for (const app of selected) roundTrips.push(await verifyApp(app, { env, includeChat, fetchImpl }));
  }
  const passed = anonymousAccessDenied && roundTrips.every(result =>
    result.connection === "verified" && result.diagnostics !== "failed" &&
    (!includeChat || (typeof result.chat === "object" &&
      Object.keys(questions).every(locale => result.chat[locale]?.passed === true)))
  );
  return {
    passed, results,
    skipped: publicReady ? [] : [...(home.passed ? [] : ["/api/public-status"]), ...statusPaths, ...chatPaths],
    authenticatedRoundTrips: roundTrips.length ? roundTrips : "not_run"
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({
      options: {
        app: { type: "string", multiple: true },
        all: { type: "boolean" },
        chat: { type: "boolean" }
      }
    });
    const apps = values.all ? appIds : values.app ?? [];
    if ((values.all && values.app) || (values.chat && apps.length !== 1) || !apps.every(app => appIds.includes(app))) {
      throw new Error("Invalid options");
    }
    const result = await verifyEcosystem({ apps, includeChat: values.chat });
    console.log(JSON.stringify(result, null, 2));
    if (!result.passed) process.exitCode = 1;
  } catch {
    console.error("Usage: node scripts/check-ecosystem-gateway.mjs [--app <app-id> (repeatable) | --all] [--chat]");
    console.error("Apps: " + appIds.join(", "));
    process.exitCode = 1;
  }
}
