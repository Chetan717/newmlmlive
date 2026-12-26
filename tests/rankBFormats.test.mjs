import test from "node:test";
import assert from "node:assert/strict";
import {
  rankBChoices,
  captureRankBOverlay,
  rewindRankBVideo,
  chooseRankB,
  rankBFooters,
  rankBStripLayout,
  swipeStep,
  REEL_HEIGHT,
  REEL_RATIO,
  STRIP_HEIGHT,
} from "../src/pages/Editor/rankB.js";

const paired = Object.freeze({
  id: 42,
  _template: { id: "abc", templateAccess: "premium" },
  position: "right",
  url: "square.webp",
  suggestionImage: "preview.webp",
  backgroundVideoUrl: "square.mp4",
  reelBackgroundUrl: "tall.webp",
  reelBackgroundVideoUrl: "tall.mp4",
  reelShowcaseUrl: "show.webp",
  rankNameImageUrl: "badge.webp",
  mute_footer: "strip.webp",
  rankBFooterColor: "white",
});

test("Rank B provides independent images and videos for each size", () => {
  const { square, reel } = rankBChoices([paired]);
  assert.equal(square.image[0].url, paired.url);
  assert.equal(square.image[0].backgroundVideoUrl, "");
  assert.equal(square.video[0].backgroundVideoUrl, paired.backgroundVideoUrl);
  assert.equal(reel.image[0].backgroundVideoUrl, "");
  assert.equal(reel.image[0].url, "tall.webp");
  assert.equal(reel.image[0].suggestionImage, "show.webp");
  assert.equal(reel.video[0].backgroundVideoUrl, "tall.mp4");
  assert.equal(reel.image[0].rankBKey, square.video[0].rankBKey);
  for (const key of ["id", "_template", "position", "rankNameImageUrl", "rankBFooterColor"]) {
    assert.equal(reel.video[0][key], paired[key]);
  }
});
test("Swipes keep the built-in square layout second and never add a strip to a reel", () => {
  const { square, reel } = rankBChoices([paired]);
  for (const tab of ["image", "video"]) {
    assert.deepEqual(rankBFooters(square[tab][0]), ["profile", "original", "company"]);
    assert.deepEqual(rankBFooters(reel[tab][0]), ["profile", "company"]);
  }
});
test("Legacy squares without a strip stay on their original footer", () => {
  const { square, reel } = rankBChoices([{ url: "old.webp", mute_footer: "  " }]);
  assert.deepEqual(rankBFooters(square.image[0]), ["original"]);
  assert.equal(square.image[0].suggestionImage, "old.webp");
  assert.deepEqual(reel, { image: [], video: [] });
});
test("A reel video never substitutes the square background or its showcase", () => {
  const { reel } = rankBChoices([{ ...paired, reelShowcaseUrl: "", reelBackgroundUrl: "" }]);
  assert.equal(reel.image.length, 0);
  assert.equal(reel.video[0].url, "");
  assert.equal(reel.video[0].suggestionImage, "");
  assert.equal(reel.video[0].videoUrl, "");
});
test("Size selection follows the same design, including a video-only match", () => {
  const list = rankBChoices([
    { ...paired, id: 1 },
    { ...paired, reelBackgroundUrl: "" },
  ]);
  const key = list.square.image[1].rankBKey;
  assert.equal(chooseRankB(list, "reel", "image", key), list.reel.video[1]);
  assert.equal(chooseRankB(list, "square", "image", key), list.square.image[1]);
  assert.equal(chooseRankB(list, "reel", "image", "missing"), list.reel.image[0]);
  assert.equal(chooseRankB(rankBChoices([]), "reel", "image", key), null);
});
test("Disabled, incomplete and preview-only graphics are excluded", () => {
  const empty = rankBChoices([
    null,
    { ...paired, active: false },
    { ...paired, active: "false" },
    { reelShowcaseUrl: "no-artwork.webp" },
    { url: "   " },
  ]);
  assert.deepEqual(empty, rankBChoices([]));
});
test("Horizontal gestures differ from taps, jitter and vertical scrolling", () => {
  assert.equal(swipeStep(-90, 10, 320), 1);
  assert.equal(swipeStep(87, -4, 230), -1);
  assert.equal(swipeStep(2, 0, 320), 0);
  assert.equal(swipeStep(26, 0, 320), 0);
  assert.equal(swipeStep(42, 80, 320), 0);
});
test("Footer contrasts distinguish phone layouts from Best Wishes and uniform strips", () => {
  assert.deepEqual(rankBStripLayout(214, 33), { phonePanel: true, wishes: false, ink: "#fff" });
  assert.deepEqual(rankBStripLayout(44, 220), { phonePanel: false, wishes: true, ink: "#111" });
  assert.deepEqual(rankBStripLayout(190, 193), { phonePanel: false, wishes: false, ink: "#111" });
});
test("Export geometry keeps 1080 x 1920 reels and 1080 x 120 strips", () => {
  assert.equal(REEL_RATIO * 320, 1080);
  assert.equal(REEL_RATIO * REEL_HEIGHT, 1920);
  assert.equal(REEL_RATIO * STRIP_HEIGHT, 120);
});
test("Recording isolates the overlay and restores media on both success and failure", () => {
  const node = (value) => ({
    visible: () => value,
    hide: () => (value = false),
    show: () => (value = true),
  });
  const bg = node(true),
    video = node(true),
    hidden = node(false);
  const stage = {
    find: () => [bg, video, hidden],
    toCanvas({ pixelRatio }) {
      assert(!bg.visible() && !video.visible());
      return pixelRatio;
    },
  };
  assert.equal(captureRankBOverlay(stage, REEL_RATIO), REEL_RATIO);
  assert(bg.visible() && video.visible() && !hidden.visible());
  stage.toCanvas = () => {
    throw new Error("No canvas");
  };
  assert.throws(() => captureRankBOverlay(stage, REEL_RATIO), /No canvas/);
  assert(bg.visible() && video.visible() && !hidden.visible());
});
test("A looping preview is rewound to frame zero before recording the reel", async () => {
  const video = Object.assign(new EventTarget(), {
    currentTime: 2.1,
    readyState: 3,
    seeking: true,
    pause() {
      this.paused = true;
    },
  });
  const ready = rewindRankBVideo(video);
  assert(video.paused);
  assert.equal(video.currentTime, 0);
  video.seeking = false;
  video.dispatchEvent(new Event("seeked"));
  await ready;
});
