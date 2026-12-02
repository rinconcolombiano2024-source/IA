"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { scrubLegacyHistory } = require("../src/storage/legacy-history");

function fixture(t, contents) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-legacy-history-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "history.json");
  if (contents !== undefined) fs.writeFileSync(file, contents);
  return { dir, file };
}

for (const contents of ['[{"id":"recoverable"}', '{"id":"unexpected-schema"}']) {
  test("startup preserves invalid history: " + contents, (t) => {
    const { file } = fixture(t, contents);
    assert.equal(scrubLegacyHistory(file, (entry) => entry), "preserved");
    assert.equal(fs.readFileSync(file, "utf8"), contents);
  });
}

test("startup preserves original bytes when sanitization fails", (t) => {
  const contents = '[{"id":"recoverable"},null]';
  const { file } = fixture(t, contents);
  assert.equal(scrubLegacyHistory(file, (entry) => ({ id: entry.id })), "preserved");
  assert.equal(fs.readFileSync(file, "utf8"), contents);
});

test("startup sanitizes valid history atomically and keeps existing cap", (t) => {
  const entries = Array.from({ length: 205 }, (_, i) => ({ id: i, prompt: "private" }));
  const { file, dir } = fixture(t, JSON.stringify(entries));
  assert.equal(scrubLegacyHistory(file, (entry) => ({ id: entry.id })), "sanitized");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), entries.slice(0, 200).map(({ id }) => ({ id })));
  assert.deepEqual(fs.readdirSync(dir), ["history.json"]);
  if (process.platform !== "win32") assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});

test("startup does not create a missing history file", (t) => {
  const { file } = fixture(t);
  assert.equal(scrubLegacyHistory(file, (entry) => entry), "missing");
  assert.equal(fs.existsSync(file), false);
});
