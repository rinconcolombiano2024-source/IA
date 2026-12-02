"use strict";

const fs = require("node:fs");
const path = require("node:path");

function clampLimit(value, fallback = 20, max = 200) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(1, parsed));
}

function createLocalStateStore(options = {}) {
  const dataDir = String(options.dataDir || "").trim();
  if (!dataDir) {
    throw new Error("Local state store requires dataDir.");
  }

  const historyPath = path.join(dataDir, "history.json");

  function ensureDataDir() {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  function readHistory(limit = 20, strict = false) {
    ensureDataDir();

    try {
      const parsed = JSON.parse(fs.readFileSync(historyPath, "utf8"));
      if (!Array.isArray(parsed)) throw new Error("Invalid local history format.");
      return parsed.slice(0, clampLimit(limit));
    } catch (error) {
      if (error.code === "ENOENT") return [];
      if (strict) {
        const failure = new Error("Local history cannot be read safely; append refused.");
        failure.code = "LOCAL_HISTORY_UNREADABLE";
        throw failure;
      }
      return [];
    }
  }

  async function loadHistory(limit = 20) {
    return readHistory(limit);
  }

  async function appendHistory(entry) {
    // Keep read-modify-write synchronous within this runtime to avoid lost updates.
    const history = readHistory(200, true);
    history.unshift(entry);

    const serialized = JSON.stringify(history.slice(0, 200), null, 2);
    const tempPath = `${historyPath}.${process.pid}.${Date.now()}.tmp`;

    fs.writeFileSync(tempPath, serialized, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tempPath, historyPath);
  }

  function summary() {
    return {
      provider: "local",
      durable: false,
      scope: "single-runtime",
      description: "Filesystem local; puede ser efimero en serverless."
    };
  }

  return Object.freeze({
    provider: "local",
    durable: false,
    loadHistory,
    appendHistory,
    summary
  });
}

module.exports = {
  createLocalStateStore,
  clampLimit
};
