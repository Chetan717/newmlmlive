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
test("Profile first on square, original first on reel", () => {
  const { square, reel } = rankBChoices([paired]);
  for (const tab of ["image", "video"]) {
    assert.deepEqual(rankBFooters(square[tab][0]), ["profile", "original", "company"]);
    assert.deepEqual(rankBFooters(reel[tab][0]), ["original", "company"]);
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

import { rankBGallery, pickView, rankBBoxes, fitIncome, rankBUplines } from "../src/pages/Editor/rankB.js";
import { getEditorAmount } from "../src/pages/Editor/editorConfig/editorPreferences.js";
test("Paired designs stay adjacent in both lists, disabled graphics are omitted",()=>{
 const rows=[{id:17,url:"only.png"},paired,{...paired,id:44,active:false},{...paired,id:45},{id:46,reelBackgroundVideoUrl:"only.mp4"}];
 for(const tab of ["image","video"]){
   const list=rankBGallery(rows,tab);
   assert.deepEqual(list.map(g=>g.id),[42,42,45,45,tab==="image"?17:46]);
   assert.deepEqual(list.slice(0,4).map(g=>g.rankBFormat),["square","reel","square","reel"]);
   assert.equal(pickView(list,list[2].rankBKey,"reel"),list[3]);
 }
});
test("Income up to eight digits fits the box with the rupee sign, Indian grouping and suffix",()=>{
 const ratios={digitAspect:0.62,symbolAspects:{"₹":.78,",":.32,"/-":.8}};
 for(const right of [false,true])for(const reel of [false,true])for(const trip of [false,true]){
   const {amount, h, trip:badge} = rankBBoxes(right,reel,reel,trip);
   let prev=Infinity;
   for(const [raw,expected] of [["1","₹1/-"],["9999999","₹99,99,999/-"],["10000000","₹1,00,00,000/-"],["99999999","₹9,99,99,999/-"]]){
     const {amountText}=getEditorAmount({mlmForm:{achiever:{amount:raw}}});
     assert.equal(amountText,expected);
     const {startX,y,digitHeight}=fitIncome(amountText,amount,ratios);
     assert(digitHeight<=prev && digitHeight>0);
     prev=digitHeight;
     const end=startX+amountText.match(/\/-|./g).reduce((s,t)=>s+digitHeight*(ratios.symbolAspects[t]??.62),0);
     assert(startX>=amount.x && end<=amount.x+amount.width);
     assert(y>h-285 && y+digitHeight<=h-136);
     assert(!trip || (right ? startX>=badge.x+badge.width : end<=badge.x));
   }
 }
});
test("Artwork mirrors sides without a badge touching the income digits or either portrait",()=>{
 for(const reel of [false,true]) for(const trophy of [false,true]){
  const a=rankBBoxes(false,reel,trophy,true), b=rankBBoxes(true,reel,trophy,true);
  for(const key of ["portrait","promoter","trip","rank","amount","frame"]){
    assert.equal(a[key].x+b[key].x+a[key].width,1080);
    assert.equal(a[key].y,b[key].y);
  }
  assert(a.portrait.x+a.portrait.width<=a.rank.x);
  assert(a.trip.x+a.trip.width<=a.promoter.x);
  assert(a.portrait.x+a.portrait.width<=a.trip.x);
  assert(a.trip.y>=a.tripText.y+a.tripText.height);
 }
});
test("Uplines are kept between logos in either orientation",()=>{
 for(const right of [false,true])for(const count of [1,6,8,12]){
   const slots=rankBUplines(Array(count).fill(true),right,false);
   assert.equal(slots.length,count);
   assert(slots[0].x*REEL_RATIO>138 && (slots.at(-1).x+slots.at(-1).size)*REEL_RATIO<942);
 }
});

import { footerInk, galleryRows, SLIDE_MS } from "../src/pages/Editor/rankB.js";
test("Admin selection overrides light and dark footer detection",()=>{
  for(const color of ["white","WhITe ", "#FFFFFF","#fff"])assert.equal(footerInk(color,"#111"),"#fff");
  for(const color of ["black"," BLACK ", "#000","#000000"])assert.equal(footerInk(color,"#fff"),"#000");
  for(const color of ["", null, "auto",undefined])assert.equal(footerInk(color,"#123"),"#123");
});
test("Auto advance stays within 3 to 4 seconds",()=>assert.ok(SLIDE_MS>=3000 && SLIDE_MS<=4000));
for(const media of ["image","video"])test(media+" cards retain 1:1 and 9:16 through filtering and resizing",()=>{
  const both=rankBGallery([paired,{...paired,id:11},{...paired,id:12},{...paired,id:16,reelBackgroundUrl:"",reelBackgroundVideoUrl:""}],media);
  for(const filter of ["all","square","reel"]) for(const width of [260,320,375,578,721])for(const big of [true,false]){
    const items=filter==="all"?both:both.filter(x=>x.rankBFormat===filter);
    const {rows,height,gap}=galleryRows(items,width,big);
    let n=0;
    for (const r of rows){
      assert.equal(r.start,n);
      assert.ok(r.widths.reduce((a,x)=>a+x,0)+gap*(r.widths.length-1)<=width+.01);
      for(const w of r.widths)assert.ok(Math.abs(w/r.height-(items[n++].rankBFormat==="square"?1:9/16))<1e-5);
    }
    assert.ok(Math.abs(height-rows.at(-1).y-rows.at(-1).height)<.01);
    assert.equal(n,items.length);
  }
});

test("Short viewports fit a full row without changing the reel aspect ratio",()=>{
  const {rows}=galleryRows(rankBGallery([paired]).filter(g=>g.rankBFormat==="reel"),328,false,120);
  assert.ok(rows[0].height<=113);
  assert.equal(rows[0].widths[0]/rows[0].height,9/16);
});
