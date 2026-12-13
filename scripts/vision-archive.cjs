"use strict";
const { assessVision2300 } = require("../src/infinity/vision-2300");
const { researchIntegrityDigest } = require("../src/infinity/research-integrity");
const { verifyResearchIntegrity } = require("../src/infinity/research-integrity-verify");

async function main() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 65536) throw new RangeError("Input exceeds 64 KiB");
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const [mode, expected, ...extra] = process.argv.slice(2);
  if (mode === "seal" && expected === undefined) {
    const record = assessVision2300(data);
    process.stdout.write(JSON.stringify({ schemaVersion: 1, record, digest: researchIntegrityDigest(record) }) + "\n");
  } else if (mode === "verify" && expected && extra.length === 0) {
    if (data.schemaVersion !== 1 || data.digest !== expected || !verifyResearchIntegrity(data.record, expected)) {
      throw new Error("Archive integrity mismatch");
    }
    process.stdout.write(JSON.stringify({ integrityMatches: true, evidenceVerified: false, deploymentAllowed: false }) + "\n");
  } else throw new Error("Use seal or verify EXPECTED_DIGEST");
}
main().catch(() => {
  process.stderr.write("Invalid archive, input, or digest. See docs/VISION-2300-MEMORY.md.\n");
  process.exitCode = 1;
});
