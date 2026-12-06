"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const { readJsonBody } = require("../src/http/json-body");

function request(chunks) {
  const req = Readable.from(chunks);
  req.headers = { "content-type": "application/json" };
  return req;
}
const invalidJson = { statusCode: 400, code: "INVALID_JSON" };

test("malformed UTF-8 cannot silently change JSON strings", async () => {
  for (const bytes of [[0xff], [0xc3, 0x28], [0xe2, 0x82]]) {
    await assert.rejects(readJsonBody(request([
      Buffer.from('{"question":"'), Buffer.from(bytes), Buffer.from('"}')
    ])), invalidJson);
  }
});
test("valid multilingual JSON survives split multibyte chunks", async () => {
  const body = { question: "Español, żółć, 中文, 😀" };
  const bytes = Buffer.from(JSON.stringify(body));
  assert.deepEqual(await readJsonBody(request(Array.from(bytes, b => Buffer.from([b])))), body);
});
test("literal replacement character remains valid UTF-8", async () => {
  const body = { question: "�" };
  assert.deepEqual(await readJsonBody(request([Buffer.from(JSON.stringify(body))])), body);
});
test("existing JSON and size errors retain their contracts", async () => {
  await assert.rejects(readJsonBody(request([Buffer.from('{')])), invalidJson);
  await assert.rejects(readJsonBody(request([Buffer.from('{}')]), { limitBytes: 1 }), { statusCode: 413, code: "PAYLOAD_TOO_LARGE" });
  assert.deepEqual(await readJsonBody(request([])), {});
});
