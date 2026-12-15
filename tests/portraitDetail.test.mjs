import test from "node:test";
import assert from "node:assert/strict";
import { restorePortraitDetail } from "../src/utils/portraitPixels.js";
import {
  rememberPortraitCrop, linkPortraitDetail, preparePortraitDetail,
  portraitLimit, encodePortrait, isDetailedPortrait,
} from "../src/utils/portraitDetail.js";

const photo = () => new Blob(["photo"], { type: "image/jpeg" });
const first = {
  width: 640, height: 800, sourceWidth: 1440, sourceHeight: 1800, nativeLongestSide: 1800,
  dw: 640, dh: 800, cx: 320, cy: 400, rot: 0, fH: false, fV: false,
};
const last = { ...first, sourceWidth: 640, sourceHeight: 800, nativeLongestSide: 800 };
function link(upline = false, nativeLongestSide = 1800) {
  const input = photo(), mask = photo();
  rememberPortraitCrop(photo(), input, { ...first, nativeLongestSide });
  linkPortraitDetail(input, mask, upline);
  return mask;
}
function fakeDevice(t) {
  const workers = [];
  class TestWorker {
    messages = [];
    constructor() { workers.push(this); }
    postMessage(value) { this.messages.push(value); }
    terminate() { this.stopped = true; }
  }
  for (const [name, value] of Object.entries({
    navigator: { deviceMemory: 4, hardwareConcurrency: 4 },
    OffscreenCanvas: class {}, createImageBitmap: () => {}, Worker: TestWorker,
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else delete globalThis[name];
    });
  }
  return workers;
}

test("HD is bounded according to the device and upline size", () => {
  assert.equal(portraitLimit({ deviceMemory: 2, hardwareConcurrency: 8 }), 0);
  assert.equal(portraitLimit({ hardwareConcurrency: 2 }), 0);
  assert.equal(portraitLimit({}), 1280);
  assert.equal(portraitLimit({ deviceMemory: 8, hardwareConcurrency: 8 }), 1600);
  assert.equal(portraitLimit({ deviceMemory: 8, hardwareConcurrency: 8 }, true), 960);
});

test("no work on first crop, small photos, cancelled or unrelated masks", (t) => {
  const workers = fakeDevice(t), controller = new AbortController();
  const source = photo(), crop = photo();
  rememberPortraitCrop(source, crop, first);
  assert.equal(preparePortraitDetail(crop, controller.signal), null);
  linkPortraitDetail(photo(), crop);
  assert.equal(preparePortraitDetail(crop, controller.signal), null);
  assert.equal(preparePortraitDetail(link(false, 799), controller.signal), null);
  controller.abort();
  assert.equal(preparePortraitDetail(link(), controller.signal), null);
  assert.equal(workers.length, 0);
});

test("each mask uses its own source and the current final crop", async (t) => {
  const workers = fakeDevice(t), controller = new AbortController();
  const a = link(), b = link(true);
  const one = preparePortraitDetail(a, controller.signal);
  const two = preparePortraitDetail(b, controller.signal);
  const [w1, w2] = workers;
  assert.equal(w1.messages[0].mask, a);
  assert.equal(w2.messages[0].mask, b);
  assert.notEqual(w1.messages[0].source, w2.messages[0].source);
  assert.equal(w1.messages[0].height, 1280);
  assert.equal(w2.messages[0].height, 960);
  const edited = { ...last, rot: 90, fH: true, nativeLongestSide: 680 };
  const task = encodePortrait(one, edited, () => assert.fail("unexpected fallback"));
  assert.deepEqual(w1.messages[1].crop, edited);
  assert.equal(w1.messages[1].height, 1088);
  const hd = new Blob(["result"], { type: "image/webp" });
  w1.onmessage({ data: hd });
  assert.equal(await task, hd);
  assert.ok(isDetailedPortrait(hd));
  assert.ok(w1.stopped && !w2.stopped);
  const cancel = encodePortrait(two, last, () => assert.fail("aborted save"));
  controller.abort();
  assert.equal(await cancel, null);
  assert.ok(w2.stopped);
});

test("unsupported worker, failed or invalid output always uses the old encoder", async (t) => {
  const workers = fakeDevice(t), signal = new AbortController().signal;
  const normal = photo();
  const standard = () => normal;
  for (const data of [null, new Blob([]), new Blob(["oops"], { type: "image/jpeg" })]) {
    const detail = preparePortraitDetail(link(), signal);
    const task = encodePortrait(detail, last, standard);
    workers.at(-1).onmessage({ data });
    assert.equal(await task, normal);
    assert.ok(workers.at(-1).stopped);
  }
  Object.defineProperty(globalThis, "Worker", { value: class { constructor() { throw Error("blocked"); } } });
  assert.equal(preparePortraitDetail(link(), signal), null);
  assert.equal(await encodePortrait(null, last, standard), normal);
  assert.ok(!isDetailedPortrait(normal));
});

test("a worker that never responds cannot leave Done stuck", async (t) => {
  const [signal, standard] = [new AbortController().signal, photo()];
  const workers = fakeDevice(t);
  const detail = preparePortraitDetail(link(), signal);
  assert.equal(await encodePortrait(detail, last, () => standard), standard);
  assert.ok(workers[0].stopped);
});

test("restore original interior RGB only, keep all alpha and soft edges", () => {
  const size = 24, count = size * size;
  const rgba = (x, y) => 4 * (y * size + x);
  const cutout = new Uint8ClampedArray(count * 4);
  const source = new Uint8ClampedArray(count * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    cutout.set([120, 105, 95, x < 5 ? 0 : x === 5 ? 172 : 255], rgba(x, y));
    source.set([126, 110, 98, 255], rgba(x, y));
  }
  const before = cutout.slice();
  assert.ok(restorePortraitDetail(cutout, source, size, size));
  for (let i = 3; i < cutout.length; i += 4) assert.equal(cutout[i], before[i]);
  for (const col of [4, 5, 6, 7]) {
    const k = rgba(col, 9);
    assert.deepEqual(cutout.slice(k, k + 4), before.slice(k, k + 4));
  }
  const k = rgba(12, 9);
  assert.deepEqual(cutout.slice(k, k + 4), source.slice(k, k + 4));
});

test("bad dimensions, blank, opaque or mismatched masks are rejected", () => {
  const empty = new Uint8ClampedArray(32 * 32 * 4);
  const full = empty.slice().fill(255);
  assert.equal(restorePortraitDetail(empty, full, 36, 30), false);
  assert.equal(restorePortraitDetail(empty, full, 32, 32), false);
  assert.equal(restorePortraitDetail(full, full, 32, 32), false);
  const mismatch = empty.map((_, i) => i % 4 === 3 && i > 1024 ? 255 : 0);
  assert.equal(restorePortraitDetail(mismatch, full, 32, 32), false);
});
