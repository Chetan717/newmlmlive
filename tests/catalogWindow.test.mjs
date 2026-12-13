import assert from "node:assert/strict";
import test from "node:test";
import { loadInWindows, mergeRows, readWithDeadline } from "../src/pages/Homepage/Component/Services/catalogWindow.mjs";

test("working categories appear while another is blocked, with bounded concurrency", async () => {
  let release, busy = 0, peak = 0;
  const first = new Promise(resolve => { release = resolve; });
  const rows = [];
  const task = loadInWindows(["A","B","C","D"], async key => {
    peak = Math.max(++busy, peak);
    try {
      if (key === "A") await first;
      if (key === "B") throw Error("offline");
      return key;
    } finally { busy--; }
  }, ready => rows.push(...ready), () => true, 2);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(rows, ["C","D"]);
  release();
  assert.deepEqual(await task, ["B"]);
  assert.equal(peak, 2);
  assert.deepEqual(rows, ["C","D","A"]);
});

test("obsolete company cannot publish or start another queued read", async () => {
  let active = true;
  const reads = [], output = [];
  await loadInWindows([1,2,3], async key => {
    reads.push(key);
    active = false;
    return key;
  }, batch => output.push(...batch), () => active, 1);
  assert.deepEqual(reads,[1]);
  assert.deepEqual(output,[]);
});

test("retry replaces one type in catalog order without duplicating other rows", () => {
  const a = {type:"A"}, c = {type:"C"}, b = {type:"B",templates:[1]};
  const result = mergeRows([c,a,{type:"B"}], [b,b], ["A","B","C"]);
  assert.deepEqual(result, [a,b,c]);
  assert.equal(result[0],a);
});

test("a late response cannot overwrite the successful manual retry", async () => {
  let finish;
  const delayed = new Promise(resolve => { finish = resolve; });
  const published = [];
  await assert.rejects(readWithDeadline(() => delayed, 5).then(x => published.push(x)), /timed out/);
  published.push(await readWithDeadline(() => Promise.resolve("new")));
  finish("stale");
  await delayed;
  assert.deepEqual(published, ["new"]);
});

test("synchronous and asynchronous template errors stay retryable", async () => {
  await assert.rejects(readWithDeadline(() => { throw Error("sync"); }),/sync/);
  await assert.rejects(readWithDeadline(() => Promise.reject(Error("async"))),/async/);
});
