"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createLocalStateStore } = require("../src/storage/local-state-store");

test("concurrent local history appends preserve every entry in one runtime", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-history-concurrent-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createLocalStateStore({ dataDir: dir });
  await store.appendHistory({ id: "existing" });
  const entries = Array.from({ length: 30 }, (_, i) => ({ id: String(i) }));
  await Promise.all(entries.map((entry) => store.appendHistory(entry)));
  const history = await store.loadHistory(200);
  assert.equal(history.length, 31);
  assert.deepEqual(new Set(history.map((entry) => entry.id)), new Set(["existing", ...entries.map((entry) => entry.id)]));
});

test("local history preserves its asynchronous read API and 200-entry cap", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-history-cap-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createLocalStateStore({ dataDir: dir });
  assert.ok(store.loadHistory() instanceof Promise);
  for (let i = 0; i < 205; i++) await store.appendHistory({ id: i });
  const history = await store.loadHistory(200);
  assert.equal(history.length, 200);
  assert.equal(history[0].id, 204);
  assert.equal(history[199].id, 5);
  assert.equal((await store.loadHistory(2)).length, 2);
  assert.equal(store.summary().durable, false);
});
