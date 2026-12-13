"use strict";
const { randomUUID } = require("node:crypto");
const { assessVision2300 } = require("./vision-2300");
const { researchIntegrityDigest } = require("./research-integrity");
const { verifyResearchIntegrity } = require("./research-integrity-verify");

// In-process prototype. The host must authenticate identity independently.
// No HTTP exposure, database, external actions, or production secrets.
function scopeKey(identity) {
  if (!identity || typeof identity !== "object" ||
      typeof identity.tenantId !== "string" || typeof identity.userId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(identity.tenantId) ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(identity.userId)) throw new TypeError("Invalid research scope");
  return JSON.stringify([identity.tenantId, identity.userId]);
}

function createVisionMemory({ maxEntries = 200, maxPerOwner = 20 } = {}) {
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1 || maxEntries > 1000 ||
      !Number.isSafeInteger(maxPerOwner) || maxPerOwner < 1 || maxPerOwner > maxEntries) {
    throw new RangeError("Invalid memory limits");
  }
  const entries = new Map();
  const counts = new Map();
  function add(identity, input, options) {
    const scope = scopeKey(identity);
    const count = counts.get(scope) || 0;
    if (entries.size >= maxEntries || count >= maxPerOwner) throw new RangeError("Research memory capacity exceeded");
    const record = assessVision2300(input, options);
    const id = randomUUID();
    const digest = researchIntegrityDigest(record);
    const entry = Object.freeze({ id, record, digest });
    entries.set(id, { scope, entry });
    counts.set(scope, count + 1);
    return entry;
  }
  function get(identity, id) {
    const scope = scopeKey(identity);
    const value = typeof id === "string" ? entries.get(id) : undefined;
    if (!value || value.scope !== scope) return null;
    if (!verifyResearchIntegrity(value.entry.record, value.entry.digest)) throw new Error("Research integrity mismatch");
    return value.entry;
  }
  function list(identity, limit = 20) {
    const scope = scopeKey(identity);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RangeError("Invalid list limit");
    return Object.freeze([...entries.values()].reverse().filter(x => x.scope === scope).slice(0, limit)
      .map(x => get(identity, x.entry.id)));
  }
  function remove(identity, id) {
    const scope = scopeKey(identity);
    const value = entries.get(id);
    if (!value || value.scope !== scope) return false;
    entries.delete(id);
    const remaining = counts.get(scope) - 1;
    if (remaining === 0) counts.delete(scope); else counts.set(scope, remaining);
    return true;
  }
  return Object.freeze({ add, get, list, remove, durable: false });
}
module.exports = { createVisionMemory };
