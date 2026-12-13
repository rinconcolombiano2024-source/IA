"use strict";
const { diagnoseRelease } = require("../src/infinity/max-diagnostics");
const { recoverResearchArchive } = require("../src/infinity/max-recovery");
async function main() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 196608) throw new RangeError("Input exceeds 192 KiB");
    chunks.push(chunk);
  }
  const [mode, ...rest] = process.argv.slice(2);
  if (rest.length || !["diagnose", "recover"].includes(mode)) throw new TypeError("Invalid mode");
  const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const result = mode === "diagnose" ? diagnoseRelease(data) : recoverResearchArchive(data);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  if (result.status === "unrecoverable") process.exitCode = 2;
}
main().catch(() => { process.stderr.write("Invalid maintenance input. See docs/MAX-MAINTENANCE.md.\n"); process.exitCode = 1; });
