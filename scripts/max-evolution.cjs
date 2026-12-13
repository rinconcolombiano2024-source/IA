"use strict";
const { learnModelPreferences } = require("../src/infinity/max-learning");
const { createEngineeringProposal } = require("../src/infinity/max-engineering");
async function main() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 65536) throw new RangeError("Input exceeds 64 KiB");
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const [mode, ...rest] = process.argv.slice(2);
  if (rest.length || !["learn", "proposal"].includes(mode)) throw new TypeError("Invalid mode");
  const output = mode === "learn" ? learnModelPreferences(input) : createEngineeringProposal(input);
  process.stdout.write(JSON.stringify(output, null, 2) + "\n");
}
main().catch(() => { process.stderr.write("Invalid evolution input. See docs/MAX-EVOLUTION.md.\n"); process.exitCode = 1; });
