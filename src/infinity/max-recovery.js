"use strict";
const { canonicalJson } = require("./research-integrity");
const { verifyResearchIntegrity } = require("./research-integrity-verify");

// Recovery limited to an offline research archive, never code, credentials or runtime state.
// The expected digest must come from an independently trusted source.
function recoverResearchArchive({ current, backup, expectedDigest } = {}) {
  if (typeof expectedDigest !== "string" || !/^sha256:[0-9a-f]{64}$/.test(expectedDigest)) {
    throw new TypeError("Trusted digest required");
  }
  function inspect(envelope) {
    if (!envelope || envelope.schemaVersion !== 1 || envelope.digest !== expectedDigest) return false;
    try {
      const r = envelope.record;
      return r && r.schemaVersion === 1 && r.horizon === 2300 &&
        r.verified === false && r.executable === false && r.deploymentAllowed === false &&
        verifyResearchIntegrity(r, expectedDigest);
    } catch { return false; }
  }
  const healthy = inspect(current);
  const source = healthy ? current : inspect(backup) ? backup : null;
  if (!source) return Object.freeze({ status: "unrecoverable", archive: null,
    evidenceVerified: false, deploymentAllowed: false, filesWritten: false });
  // Only return a canonical copy. Never overwrite the original automatically.
  const archive = Object.freeze({ schemaVersion: 1, digest: expectedDigest,
    record: JSON.parse(canonicalJson(source.record)) });
  return Object.freeze({ status: healthy ? "intact" : "recovered_copy",
    archive, evidenceVerified: false, deploymentAllowed: false, filesWritten: false });
}
module.exports = { recoverResearchArchive };
