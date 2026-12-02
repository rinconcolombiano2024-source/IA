"use strict";

const crypto = require("node:crypto");

// Anonymous sessions are not administrator credentials. The quota store must
// atomically reserve both per-session and global budgets across instances.
function createGuestAccess({ secret, reserve, limit = 5, globalLimit = 100, now = Date.now } = {}) {
  const configured = typeof secret === "string" && Buffer.byteLength(secret) >= 32 &&
    typeof reserve === "function" && Number.isSafeInteger(limit) && limit >= 1 && limit <= 20 &&
    Number.isSafeInteger(globalLimit) && globalLimit >= limit && globalLimit <= 10000;
  const lifetimeMs = 7 * 86400000;
  function sign(value) {
    return crypto.createHmac("sha256", secret).update("guest-session:" + value).digest("base64url");
  }
  function issue() {
    if (!configured) return null;
    const id = crypto.randomUUID();
    const expiresAt = now() + lifetimeMs;
    const value = id + "." + expiresAt;
    return value + "." + sign(value);
  }
  function verify(token) {
    if (!configured || typeof token !== "string" || token.length > 200) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [id, expiry, signature] = parts;
    if (!/^[a-f0-9-]{36}$/.test(id) || !/^\d{13}$/.test(expiry)) return null;
    const expiresAt = Number(expiry);
    const time = now();
    if (expiresAt <= time || expiresAt > time + lifetimeMs) return null;
    const expected = sign(id + "." + expiry);
    const supplied = Buffer.from(signature);
    const wanted = Buffer.from(expected);
    if (supplied.length !== wanted.length || !crypto.timingSafeEqual(supplied, wanted)) return null;
    return { id, expiresAt };
  }
  async function authorize(token) {
    if (!configured) return { allowed: false, code: "GUEST_UNAVAILABLE" };
    const session = verify(token);
    if (!session) return { allowed: false, code: "GUEST_SESSION_REQUIRED" };
    try {
      const result = await reserve({ sessionId: session.id, expiresAt: session.expiresAt, limit, globalLimit });
      if (!result || typeof result.allowed !== "boolean" ||
          !Number.isSafeInteger(result.remaining) || result.remaining < 0 || result.remaining > limit) {
        return { allowed: false, code: "GUEST_UNAVAILABLE" };
      }
      if (!result.allowed) return {
        allowed: false,
        code: result.reason === "session" ? "GUEST_LIMIT_REACHED" : "GUEST_BUDGET_EXHAUSTED",
        remaining: result.remaining
      };
      return { allowed: true, remaining: result.remaining };
    } catch {
      return { allowed: false, code: "GUEST_UNAVAILABLE" };
    }
  }
  return Object.freeze({ configured, issue, verify, authorize, limit });
}
module.exports = { createGuestAccess };
