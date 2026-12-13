"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { learnModelPreferences, evaluateHoldout } = require("./max-learning");

const MAX = 5000;
const MAX_BYTES = 2 * 1024 * 1024;
const FIELDS = ["id", "task", "model", "passed"];
const TASKS = ["chat", "code", "research", "translation", "documents"];
function exact(value, fields) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every(k => Object.hasOwn(value, k));
}
function normalize(batch) {
  if (!Array.isArray(batch) || batch.length > MAX) throw new RangeError("Invalid observation batch");
  const clean = batch.map(o => {
    if (!exact(o, FIELDS)) throw new TypeError("Only labeled observation metadata is accepted");
    return { id: o.id, task: o.task, model: o.model, passed: o.passed };
  });
  learnModelPreferences(clean);
  return clean;
}
function checksum(rows) {
  return createHash("sha256").update(JSON.stringify(rows), "utf8").digest("hex");
}

// Trusted local operator only. Directory must be private and on a persistent
// filesystem supporting atomic rename. No web routes or production permissions.
function createLearningJournal(directory) {
  if (typeof directory !== "string" || !directory.trim() || !path.isAbsolute(directory)) {
    throw new TypeError("Absolute private directory required");
  }
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.isSymbolicLink() ||
      (process.platform !== "win32" && (stat.mode & 0o077) !== 0)) {
    throw new Error("Learning directory must be private");
  }
  const file = path.join(directory, "max-learning-v1.json");
  const lock = file + ".lock";
  function load() {
    let fd;
    try {
      fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    } catch (e) { if (e.code === "ENOENT") return []; throw e; }
    try {
      const info = fs.fstatSync(fd);
      if (!info.isFile() || info.size > MAX_BYTES ||
          (process.platform !== "win32" && (info.mode & 0o077) !== 0)) throw new Error("Invalid journal file");
      const data = JSON.parse(fs.readFileSync(fd, "utf8"));
      if (!exact(data, ["schemaVersion", "observations", "checksum"]) || data.schemaVersion !== 1) throw new Error("Invalid journal schema");
      const rows = normalize(data.observations);
      if (checksum(rows) !== data.checksum) throw new Error("Journal integrity mismatch");
      return rows;
    } finally { fs.closeSync(fd); }
  }
  function append(batch) {
    const incoming = normalize(batch);
    if (!incoming.length) throw new RangeError("Empty observation batch");
    const lockFd = fs.openSync(lock, "wx", 0o600);
    let temporary;
    try {
      const previous = load();
      const known = new Map(previous.map(o => [o.id, o]));
      const next = [...previous];
      for (const o of incoming) {
        const old = known.get(o.id);
        if (old) {
          if (JSON.stringify(old) !== JSON.stringify(o)) throw new Error("Conflicting observation ID");
          continue;
        }
        next.push(o);
        known.set(o.id, o);
      }
      if (next.length > MAX) throw new RangeError("Journal capacity exceeded");
      if (next.length !== previous.length) {
        const data = JSON.stringify({ schemaVersion: 1, observations: next, checksum: checksum(next) });
        if (Buffer.byteLength(data) > MAX_BYTES) throw new RangeError("Journal size exceeded");
        temporary = file + "." + randomUUID() + ".tmp";
        const fd = fs.openSync(temporary, "wx", 0o600);
        try { fs.writeFileSync(fd, data, "utf8"); fs.fsyncSync(fd); }
        finally { fs.closeSync(fd); }
        fs.renameSync(temporary, file);
        temporary = undefined;
      }
      return Object.freeze({ stored: next.length, added: next.length - previous.length, liveRoutingChanged: false });
    } finally {
      try { if (temporary) fs.unlinkSync(temporary); }
      finally { fs.closeSync(lockFd); fs.unlinkSync(lock); }
    }
  }
  function report() { return learnModelPreferences(load()); }
  function assess(input) {
    if (!exact(input, ["task","baseline","candidate","cases"]) || !TASKS.includes(input.task) ||
        typeof input.baseline !== "string" || typeof input.candidate !== "string" ||
        input.baseline === input.candidate || !Array.isArray(input.cases)) throw new TypeError("Invalid comparison");
    const rows = load();
    const learning = learnModelPreferences(rows);
    const recommendation = learning.recommendations.find(r => r.task === input.task);
    if (recommendation.candidate !== input.candidate ||
        !learning.scores.some(s => s.task === input.task && s.model === input.baseline && s.eligible)) {
      throw new Error("Comparison must match an eligible learned candidate and baseline");
    }
    const cases = input.cases.map(c => {
      if (!exact(c, ["id","task","baseline","candidate","baselinePassed","candidatePassed"]) ||
          c.task !== input.task || c.baseline !== input.baseline || c.candidate !== input.candidate) {
        throw new TypeError("Case does not match comparison");
      }
      return { id: c.id, baselinePassed: c.baselinePassed, candidatePassed: c.candidatePassed };
    });
    const result = evaluateHoldout(rows.map(o => o.id), cases);
    return Object.freeze({ task: input.task, baseline: input.baseline, candidate: input.candidate,
      journalChecksum: checksum(rows), evaluation: result, liveRoutingChanged: false, requiresReview: true });
  }
  return Object.freeze({ append, report, assess, storage: "local_operator_filesystem" });
}
module.exports = { createLearningJournal };
