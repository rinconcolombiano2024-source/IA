"use strict";
const { createLearningJournal } = require("../src/infinity/learning-journal");
async function main() {
  const [mode, dir, ...extra] = process.argv.slice(2);
  if (extra.length || !["append", "report", "assess"].includes(mode)) throw new TypeError("Invalid command");
  const journal = createLearningJournal(dir);
  if (mode === "report") {
    process.stdout.write(JSON.stringify(journal.report(), null, 2) + "\n");
    return;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 524288) throw new RangeError("Input exceeds 512 KiB");
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const result = mode === "append" ? journal.append(input) : journal.assess(input);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
main().catch(() => {
  process.stderr.write("Learning journal operation refused. See docs/MAX-CONTINUOUS-LEARNING.md.\n");
  process.exitCode = 1;
});
