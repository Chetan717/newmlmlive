import test from "node:test";
import assert from "node:assert/strict";
import { adjacentFooter, resolveFooterSwipe } from "../src/pages/Editor/editorConfig/footerSwipeTypes.mjs";

test("tap jitter, short drags and vertical gestures keep the selected footer", () => {
  for (const [dx, dy] of [[0, 0], [-8, 3], [30, 4], [-60, 80], [72, 72]]) {
    assert.equal(resolveFooterSwipe(dx, dy, 320), 0);
  }
});
test("left and right swipes follow the selector order, wrapping both ends", () => {
  assert.equal(adjacentFooter(0, resolveFooterSwipe(-70, 4, 320), 3), 1);
  assert.equal(adjacentFooter(2, resolveFooterSwipe(-70, 4, 320), 3), 0);
  assert.equal(adjacentFooter(0, resolveFooterSwipe(70, 4, 320), 3), 2);
});
