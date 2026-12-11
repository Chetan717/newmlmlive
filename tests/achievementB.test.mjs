import test from "node:test";
import assert from "node:assert/strict";
import { usableAwards, achievementLayout, contain } from "../src/utils/achievementB.mjs";

test("only complete Admin rows can be selected and both assets belong to that row", () => {
  const tv = { id: 1, name: "LED TV", nameDesignUrl: "gold", achievementDesignUrl: "tv" };
  const car = { id: 2, name: "Car", nameDesignUrl: "silver", achievementDesignUrl: "car" };
  assert.deepEqual(usableAwards([null, tv, { ...tv, achievementDesignUrl: "" }, car]), [tv, car]);
  assert.deepEqual(usableAwards(undefined), []);
});
test("all slots mirror within the square and stay above the footer text", () => {
  const left = achievementLayout(false), right = achievementLayout(true);
  for (const [key, slot] of Object.entries(left)) {
    assert.equal(slot.x + right[key].x + slot.width, 320);
    assert.equal(slot.y, right[key].y);
    assert.ok(slot.y + slot.height <= 285);
  }
  assert.ok(left.sticker.y < left.portrait.y + left.portrait.height);
  assert.ok(left.prize.y >= left.title.y + left.title.height);
});
test("portrait and prize keep their proportions inside the slots", () => {
  const box = achievementLayout(false).prize;
  for (const image of [{ width: 150, height: 300 }, { width: 2000, height: 576 }]) {
    const fit = contain(image, box, true);
    assert.ok(fit.width <= box.width && fit.height <= box.height);
    assert.equal(fit.y + fit.height, box.y + box.height);
    assert.ok(Math.abs(fit.width / fit.height - image.width / image.height) < 1e-10);
  }
});
