"use strict";
const { timingSafeEqual } = require("node:crypto");
const { researchIntegrityDigest } = require("./research-integrity");

// Compare with a separately trusted digest. Neither a match nor a digest establishes truth.
function verifyResearchIntegrity(record, expectedDigest) {
  if (typeof expectedDigest !== "string" || !/^sha256:[0-9a-f]{64}$/.test(expectedDigest)) {
    throw new TypeError("Invalid expected research digest");
  }
  return timingSafeEqual(Buffer.from(researchIntegrityDigest(record).slice(7), "hex"),
    Buffer.from(expectedDigest.slice(7), "hex"));
}
module.exports = { verifyResearchIntegrity };
