"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createLocalStateStore } = require("../src/storage/local-state-store");

for (const contents of ['[{"id":"recoverable"}', '{"id":"unexpected-schema"}']) {
  test("append preserves unreadable or invalid history: " + contents, async (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-history-integrity-"));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const file = path.join(dir, "history.json");
    fs.writeFileSync(file, contents);
    const store = createLocalStateStore({ dataDir: dir });
    assert.deepEqual(await store.loadHistory(), []);
    await assert.rejects(store.appendHistory({ id: "new" }), { code: "LOCAL_HISTORY_UNREADABLE" });
    assert.equal(fs.readFileSync(file, "utf8"), contents);
    fs.writeFileSync(file, JSON.stringify([{ id: "recovered" }]));
    await store.appendHistory({ id: "new" });
    assert.deepEqual(await store.loadHistory(), [{ id: "new" }, { id: "recovered" }]);
  });
}

test("missing local history can still be initialized", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-history-new-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = createLocalStateStore({ dataDir: dir });
  await store.appendHistory({ id: "first" });
  assert.deepEqual(await store.loadHistory(), [{ id: "first" }]);
});
