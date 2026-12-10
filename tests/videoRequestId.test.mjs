import assert from "node:assert/strict";
import test from "node:test";
import { webcrypto } from "node:crypto";
import { newVideoRequestId } from "../src/pages/Video/videoRequestId.mjs";

test("video actions keep the browser's native UUID when available", () => {
  const id = webcrypto.randomUUID();
  assert.equal(newVideoRequestId({randomUUID: () => id}), id);
});

test("WebViews with only getRandomValues generate distinct version 4 UUIDs", () => {
  const browser = {getRandomValues: bytes => webcrypto.getRandomValues(bytes)};
  const ids = Array.from({length: 100}, () => newVideoRequestId(browser));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});

test("an unavailable secure random source produces an actionable message", () => {
  assert.throws(() => newVideoRequestId(null), /HTTPS/);
});
