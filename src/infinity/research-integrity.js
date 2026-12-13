"use strict";
const { createHash } = require("node:crypto");
const LIMIT = 65536;

// Canonical JSON, bounded before hashing. A digest is not a signature or evidence verification.
function canonicalJson(value) {
  let nodes = 0, bytes = 0;
  const active = new Set();
  function charge(n) {
    bytes += n;
    if (bytes > LIMIT) throw new RangeError("Research record exceeds integrity limit");
  }
  function visit(item, depth) {
    if (++nodes > 10000 || depth > 32) throw new RangeError("Research record exceeds structural limit");
    if (item === null || typeof item === "string" || typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item))) {
      const encoded = JSON.stringify(item);
      charge(Buffer.byteLength(encoded, "utf8"));
      return encoded;
    }
    if (!item || typeof item !== "object") throw new TypeError("Non-JSON research value");
    if (active.has(item)) throw new TypeError("Cyclic research value");
    active.add(item);
    const array = Array.isArray(item);
    if (!array && Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) {
      throw new TypeError("Research value must be a plain object");
    }
    if (Object.getOwnPropertySymbols(item).length) throw new TypeError("Non-JSON research key");
    const keys = Object.keys(item);
    if (array && (item.length > 10000 || keys.length !== item.length ||
        keys.some((key, index) => key !== String(index)))) throw new TypeError("Sparse or extended research array");
    if (!array) keys.sort();
    charge(2 + Math.max(0, keys.length - 1));
    const parts = keys.map(key => {
      if (["__proto__", "constructor", "prototype"].includes(key)) throw new TypeError("Unsafe research key");
      const desc = Object.getOwnPropertyDescriptor(item, key);
      if (!desc || !Object.hasOwn(desc, "value")) throw new TypeError("Research accessor not allowed");
      const encoded = visit(desc.value, depth + 1);
      if (array) return encoded;
      const name = JSON.stringify(key);
      charge(Buffer.byteLength(name, "utf8") + 1);
      return name + ":" + encoded;
    });
    active.delete(item);
    return array ? "[" + parts.join(",") + "]" : "{" + parts.join(",") + "}";
  }
  return visit(value, 0);
}

function researchIntegrityDigest(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) throw new TypeError("Research record must be an object");
  return "sha256:" + createHash("sha256").update(canonicalJson(record), "utf8").digest("hex");
}
module.exports = { canonicalJson, researchIntegrityDigest };
