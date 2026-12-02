"use strict";

const fs = require("node:fs");
const path = require("node:path");

// A failed privacy migration must never truncate the original history.
function scrubLegacyHistory(historyPath, sanitizeEntry) {
  let tempDir;
  try {
    const raw = JSON.parse(fs.readFileSync(historyPath, "utf8"));
    if (!Array.isArray(raw)) return "preserved";
    const sanitized = raw.slice(0, 200).map(sanitizeEntry);
    const serialized = JSON.stringify(sanitized, null, 2);
    tempDir = fs.mkdtempSync(path.join(path.dirname(historyPath), ".history-scrub-"));
    const tempPath = path.join(tempDir, "history.json");
    fs.writeFileSync(tempPath, serialized, { encoding: "utf8", mode: 0o600, flag: "wx" });
    fs.renameSync(tempPath, historyPath);
    return "sanitized";
  } catch (error) {
    return error.code === "ENOENT" && !tempDir ? "missing" : "preserved";
  } finally {
    if (tempDir) {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* best effort */ }
    }
  }
}

module.exports = { scrubLegacyHistory };
