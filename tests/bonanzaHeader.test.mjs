import {getUplineSlots, getUplineBorder, originalLogoBox, selectedLogoSize} from "../src/pages/Editor/editorConfig/artworkLayout.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { premiumLogoBox, premiumUplineSlots } from "../src/pages/Editor/editorConfig/bonanzaPremium.mjs";
import { getTopuplineURLs } from "../src/pages/Editor/editorConfig/editorPreferences.js";

const source = file => readFileSync(new URL("../src/pages/Editor/" + file, import.meta.url), "utf8");
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + " vs " + expected);
const px = value => value * 320 / 2048;

test("the six Bonanza Premium portrait slots keep the reference size, baseline, rim and spacing", () => {
  const portraits = Array.from({ length: 6 }, (_, id) => ({ id }));
  const slots = premiumUplineSlots(portraits);
  assert.equal(slots.length, 6);
  slots.forEach(({ image, x, y, size, padding }, index) => {
    assert.equal(image, portraits[index]);
    close(x, px(448 + 189 * index));
    close(y + size / 2, px(157));
    close(size, px(165));
    close(padding, size / 150);
  });
});

test("square, tall and wide logos preserve aspect ratio and leave room for one to fifteen portraits", () => {
  for (const ratio of [0.5, 1, 2.4, 5]) {
    const image = { width: ratio * 100, height: 100 };
    const left = premiumLogoBox(image, false);
    const right = premiumLogoBox(image, true);
    close(left.x, px(50));
    close(right.x + right.width, 320 - px(50));
    for (const box of [left, right]) {
      close(box.width / box.height, ratio);
      close(box.y + box.height / 2, px(152));
      assert.ok(box.height <= px(196) + 1e-8 && box.width <= px(332) + 1e-8);
    }
    for (let n = 1; n <= 15; n++) {
      const slots = premiumUplineSlots(Array(n).fill(image));
      assert.equal(slots.length, n);
      assert.ok(slots[0].x > left.x + left.width);
      assert.ok(slots.at(-1).x + slots.at(-1).size < right.x);
      for (let i = 1; i < n; i++) {
        assert.ok(slots[i].x > slots[i-1].x + slots[i-1].size);
      }
    }
  }
});

test("hidden and unloaded portraits leave no circles or gaps", () => {
  const photos = { topuplineURLs: ["first", null, "second"] };
  assert.deepEqual(premiumUplineSlots(getTopuplineURLs("no", {}, photos)), []);
  assert.deepEqual(premiumUplineSlots(getTopuplineURLs("yes", {}, photos)), premiumUplineSlots(["first", "second"]));
});

test("the shared header is above the artwork, white by default, and supports optional frames", () => {
  const editor = source("GenralEditPage.jsx");
  assert.match(editor, /const usePremiumHeader = premium \|\| isRank_B/);
  assert.match(editor, /const uplineSlots = usePremiumHeader\s*\? premiumUplineSlots\(topUplineImages\)\s*: getUplineSlots\(topUplineImages, topuplineURLs, template.isGurupornima, STAGE_WIDTH\)/);
  assert.match(editor, /if \(usePremiumHeader\) return premiumLogoBox\(image, right\)/);
  assert.match(editor, /return originalLogoBox\(right, size\)/);
  assert.match(editor, /const primaryLogo = headerLogoBox\(Imagel2, 0\)/);
  assert.match(editor, /const secondaryLogo = headerLogoBox\(Imagel3, 1\)/);
  const header = editor.slice(editor.indexOf("<BonanzaPremiumArtwork"), editor.indexOf("</Layer>"));
  assert.match(header, /<CompanyLogoCanvas[^]*?name="upline-slot"[^]*?fill="#FFFFFF"[^]*?strokeLinearGradientColorStops=\{goldStops\}[^]*?getTopUplineHeadCrop\(image\)/);
  assert.match(source("MainEditor.jsx"), /const frames = \[\s*\{ id: "white-border", value: "" \}/);
  assert.match(editor, /getUplineBorder\(Template_Type\)/);
  assert.match(source("utils/TopuplineSelect.jsx"), /getUplineBorder\(templateType\)/);
  assert.match(source("MainEditor.jsx"), /templateType=\{selll\?\.type\}/);
  assert.match(header, /const goldStops = customFrame \? undefined : uplineBorder.stops/);
  assert.match(header, /radius=\{\(size - rim\) \/ 2\}[^]*?strokeWidth=\{rim\}/);
});

test("Original top row and special occasion grids retain their coordinates and white frame inset", () => {
  for (const [count, size, start] of [[1,25,147.5],[6,25,85],[7,25,62.5],[8,25,60],[9,19,74.5],[12,19,46],[15,15,47.5]]) {
    const pics = Array(count).fill("image");
    const slots = getUplineSlots(pics, pics, false, 320);
    assert.equal(slots.length, count);
    slots.forEach((s, i) => {
      assert.deepEqual([s.x,s.y,s.size,s.padding],[start+i*size,2,size,size/150]);
    });
  }
  const grid = count => {
    const pics = Array(count).fill("image");
    return getUplineSlots(pics,pics,true,320).map(s => [s.x,s.y,s.size]);
  };
  assert.deepEqual(grid(1), [[129,80,62]]);
  assert.deepEqual(grid(6).slice(4), [[95,106,62],[163,106,62]]);
  assert.deepEqual(grid(15).at(-1), [250,152,52]);
  assert.equal(getUplineSlots([null],["image"],true,320).length, 0);
});

test("Original square and rectangle positions apply independently on both sides", () => {
  assert.deepEqual(originalLogoBox(false, "square"), {x:1, y:2, width:25, height:25});
  assert.deepEqual(originalLogoBox(true, "square"), {x:292, y:2, width:25, height:25});
  assert.deepEqual(originalLogoBox(false, "rectangle"), {x:1, y:2, width:50, height:23});
  assert.deepEqual(originalLogoBox(true, "rectangle"), {x:268, y:2, width:50, height:23});
});

test("Logo sizes follow the selected links when a profile reverses the catalog order", () => {
  const wide = {link:"a",size:"rectangle"};
  const square = {link:"b",size:"square"};
  const catalog = [wide, square];
  const link = entry => entry.link;
  for (const profile of [[square,wide],["b","a"],[{link:"b",size:""},{link:"a"}]]) {
    assert.equal(selectedLogoSize("b",0,[profile,catalog],link), "square");
    assert.equal(selectedLogoSize("a",1,[profile,catalog],link), "rectangle");
  }
  assert.equal(selectedLogoSize("a",0,[[{link:"a",size:" Square "}],catalog],link), "square");
  assert.equal(selectedLogoSize("a",1,[[square], [wide], catalog],link), "rectangle");
  assert.equal(selectedLogoSize("c",1,[["c"],null,catalog],link), "rectangle");
  assert.equal(selectedLogoSize("b",1,[[square,{link:"b",size:"rectangle"}]],link), "rectangle");
  assert.equal(selectedLogoSize("b",0,[square],link), "square");
});

test("Gold and black share the same fine stroke in the canvas and frame picker", () => {
  const editor = source("GenralEditPage.jsx");
  assert.match(editor, /uplineSlots.map.*padding: rim/);
  assert.match(source("utils/TopuplineSelect.jsx"), /background: border.preview, padding: "1px"/);
  for (const n of [1, 6, 9, 15]) {
    const images = Array(n).fill("photo");
    for (const slots of [premiumUplineSlots(images), getUplineSlots(images, images, false, 320), getUplineSlots(images, images, true, 320)]) {
      slots.forEach(({padding, size}) => close(padding / size, 1 / 150));
    }
  }
});

test("Only Rank Promotion B and Bonanza Premium keep the original black rim", () => {
  for (const type of ["Rank_Promotion_B", "Bonanza_Premium"]) {
    const border = getUplineBorder(type);
    assert.equal(border.preview, "#000000");
    assert.equal(border.stops, undefined);
    assert.equal(border.label, "White with black border");
  }
});

test("Regular and new templates share gold highlights in the selector and poster", () => {
  for (const type of ["Rank_Promotion", "Bonanza", "Achievements_B", "Festival", "Product", "Future_Template"]) {
    const { stops, preview, label } = getUplineBorder(type);
    assert.equal(label, "White with gold border");
    assert.equal(stops[0], 0);
    assert.equal(stops.at(-2), 1);
    assert.ok(stops.length >= 6);
    for (let i = 0; i < stops.length; i += 2) {
      if (i) assert.ok(stops[i] > stops[i-2]);
      assert.ok(preview.includes(stops[i+1]));
    }
  }
});
