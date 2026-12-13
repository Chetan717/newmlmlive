import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getFlipHintPosition } from '../src/pages/Editor/utils/flipHintGeometry.js';
const code = readFileSync(new URL('../src/pages/Editor/GenralEditPage.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/pages/Editor/components/FlipTapHint.css', import.meta.url), 'utf8');
const hint = readFileSync(new URL('../src/pages/Editor/components/FlipTapHint.jsx', import.meta.url), 'utf8');
const mockNode = (r, visible=true, img={}) => ({image:()=>img, visible:()=>visible, getClientRect:()=>r});

test('Konva image rectangles position both hints correctly', () => {
  assert.deepEqual(getFlipHintPosition(mockNode({x:190,y:40,width:118,height:166})),{x:249,y:123});
  assert.deepEqual(getFlipHintPosition(mockNode({x:2,y:220,width:86,height:110})),{x:45,y:270});
});
test('off-stage, hidden, unloaded or invalid images get no hint',()=>{
  assert.equal(getFlipHintPosition(null),null);
  assert.equal(getFlipHintPosition(mockNode({x:0,y:0,width:100,height:100},false)),null);
  assert.equal(getFlipHintPosition(mockNode({x:0,y:0,width:100,height:100},true,null)),null);
  assert.equal(getFlipHintPosition(mockNode({x:330,y:20,width:80,height:120})),null);
  assert.equal(getFlipHintPosition(mockNode({x:0,y:0,width:NaN,height:120})),null);
});
test('hint is HTML outside Konva Stage and outside exports',()=>{
  assert.ok(code.indexOf('<FlipTapHint target="rank"') > code.indexOf('</Stage>'));
  assert.ok(code.indexOf('<FlipTapHint target="profile"') > code.indexOf('</Stage>'));
  assert.match(code,/!previewOnly && !isVideoUnavailable && !!bgImage/);
  assert.match(code,/pointer-events-none/);
  assert.match(css,/pointer-events: none !important/);
});
test('both rank and profile hints dismiss on successful flip',()=>{
  assert.match(code,/type === "profile" \|\| type === "rank"/);
  assert.match(code,/\[type\]: true/);
  const footer = code.slice(code.indexOf("const flipFooterPortrait"),code.indexOf("function addField"));
  assert.match(footer,/setFooterImgFlip\(\((\w+)\) => !\1\);\s*setDismissedFlipHints\(\(previous\) => \(\{ \.\.\.previous, profile: true \}\)\)/);
  assert.match(code,/setDismissedFlipHints\(\{ profile: false, rank: false \}\)/);
});
test('form and flip cues share the right hand with an independently moving index', () => {
  const hand = readFileSync(new URL('../src/pages/Editor/components/GestureHand.jsx', import.meta.url), 'utf8');
  const details = readFileSync(new URL('../src/pages/Editor/PosterDetails.jsx', import.meta.url), 'utf8');
  assert.match(hint, /<GestureHand\s*\/>/);
  assert.match(details, /<GestureHand\s*\/>/);
  assert.match(hint, /Tap to flip/);
  assert.match(hand, /aria-hidden="true"/);
  assert.match(hand, /useId\(\)/);
  assert.match(hand, /<g className="gesture-hand__index"/);
  assert.match(hand, /<circle className="gesture-hand__pulse"/);
  assert.doesNotMatch(hand,/☝|👇/);
});

test('two presses and matching fingertip pulses are optional and never replace a swipe', () => {
  const normal = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'),css.indexOf('@keyframes mlmlive-hand-tap'));
  for (const part of ['palm','index','pulse']) {
    assert.ok(normal.includes('.gesture-hand:not(.footer-swipe-hand) .gesture-hand__'+part));
  }
  assert.match(css, /@keyframes mlmlive-hand-tap[^]*?18%, 21%, 42%, 45%/);
  assert.match(css, /@keyframes mlmlive-index-bend[^]*?18%, 21%, 42%, 45%/);
  assert.match(css, /@keyframes mlmlive-tap-ripple[^]*?18%, 42%/);
  assert.match(code, /<GestureHand className="footer-swipe-hand"/);
});

test('the hand and index press vertically with a fixed ripple anchor', () => {
  const tap = css.slice(css.indexOf('@keyframes mlmlive-hand-tap'));
  assert.match(tap, /translateY\(1px\)/);
  assert.doesNotMatch(tap, /rotate|skew|translateX/);
  const hand = readFileSync(new URL('../src/pages/Editor/components/GestureHand.jsx', import.meta.url), 'utf8');
  assert.match(hand, /gesture-hand__pulse" cx="34" cy="13"/);
  assert.match(css, /gesture-hand__pulse [^}]*transform-origin: 34px 13px/);
  assert.match(css, /gesture-hand__index [^}]*transform-origin: 34px 69px/);
});

test("Footer hand sits below the face with room for the flip text", () => {
  const pos = rect => getFlipHintPosition(mockNode(rect), 320, 320, "profile");
  assert.ok(Math.abs(pos({x:234,y:210,width:87.5,height:115}).y - 288.1) < 0.001);
  assert.equal(pos({x:0,y:260,width:72,height:60}).y, 295);
  assert.equal(pos({x:0,y:40,width:120,height:200}).y, 146.4);
});
