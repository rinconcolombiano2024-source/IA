"use strict";
const { assessVision2300 } = require("../src/infinity/vision-2300");

async function main() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 65536) throw new RangeError("Input exceeds 64 KiB");
    chunks.push(chunk);
  }
  const result = assessVision2300(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

main().catch(() => {
  process.stderr.write("Invalid or oversized research assessment. See docs/VISION-2300.md.\n");
  process.exitCode = 1;
});
