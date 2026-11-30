import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/pages/Subscription/MainSubscription.jsx', import.meta.url), 'utf8');
test('no browser welcome modal or state on subscription arrival', () => {
  assert.doesNotMatch(source, /browserWelcome|setBrowserWelcome/);
  assert.equal((source.match(/<MembershipPrompt\b/g) || []).length, 1);
});
test('handoff flag is consumed and other query parameters, hash and state retained', () => {
  const effect = source.match(/useEffect\(\(\) => \{\s*const params = new URLSearchParams\(location.search\);([\s\S]*?)\n  \}, \[location, navigate, uid\]\);/);
  assert.ok(effect);
  const run = new Function('location','navigate','uid','const params = new URLSearchParams(location.search);'+effect[1]);
  const location = {pathname:'/subscription', search:'?showMembership=1&other=ok',hash:'#example',state:{a:1}};
  const calls=[];
  run(location,(...args)=>calls.push(args),'u');
  assert.deepEqual(calls,[['/subscription?other=ok#example',{replace:true,state:{a:1}}]]);
  calls.length=0;
  run({...location,search:''},(...args)=>calls.push(args),'u');
  run(location,(...args)=>calls.push(args),null);
  assert.equal(calls.length,0);
});
test('WebView membership prompt and purchase restriction retained', () => {
  assert.match(source, /<MembershipPrompt open=\{appOnly && showMembership\}/);
  assert.match(source, /if \(isAppWebView\(\)\) \{ setShowMembership\(true\); return; \}/);
  assert.match(source, /const available = !appOnly && data.entitlement/);
});
test('verified payment success and premium design prompts retained', () => {
  assert.match(source, /<MembershipActivated open=\{!appOnly && Boolean\(returnSuccess\)\}/);
  assert.match(source, /shouldShowActivationPopup\(\{ uid, candidate: activationCandidate.current/);
  assert.match(source, /<PaymentSheet open=\{!appOnly && showPremiumPrompt\}/);
});
