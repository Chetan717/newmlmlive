import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { watchPayment } from '../src/services/watchPayment.mjs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
function harness() {
  const env = new EventTarget(), doc = new EventTarget(), timers = new Map();
  let id = 0;
  Object.assign(env, { document: doc, navigator: { onLine: true }, setTimeout(fn, ms) { timers.set(++id, {fn, ms}); return id; }, clearTimeout(n) { timers.delete(n); } });
  doc.visibilityState = 'visible';
  return { env, doc, timers, delay: () => [...timers.values()][0]?.ms, async tick() { const entry = timers.entries().next().value; assert(entry); timers.delete(entry[0]); await entry[1].fn(); } };
}
test('browser checks immediately, then five seconds after each completed check', async () => {
  const h = harness(); let calls = 0;
  watchPayment(async () => ++calls === 3, h.env, {fast:true});
  assert.equal(h.delay(),0); await h.tick(); assert.equal(h.delay(),5000);
  await h.tick(); assert.equal(h.delay(),5000); await h.tick();
  assert.equal(calls,3); assert.equal(h.timers.size,0);
});
test('native watcher cadence remains unchanged; activation can wait for first catalog refresh', async () => {
  const h = harness(); const stop = watchPayment(async () => false,h.env);
  assert.equal(h.delay(),5000); await h.tick(); assert.equal(h.delay(),12000); stop();
  watchPayment(async () => false,h.env,{fast:true,initialDelay:5000}); assert.equal(h.delay(),5000);
});
test('long pending checks back off to five minutes and rate-limit focus cannot bypass cooldown', async () => {
  const h = harness(); const stop = watchPayment(async () => false,h.env,{fast:true});
  for(let i=0;i<13;i++) await h.tick(); assert.equal(h.delay(),300000); stop();
  watchPayment(async () => {throw Object.assign(Error('limit'),{code:'functions/resource-exhausted'})},h.env,{fast:true});
  await h.tick(); assert.equal(h.delay(),300000); h.env.dispatchEvent(new Event('focus'));
  assert(h.delay()>=299000 && h.delay()<=300000);
});
test('no calls when offline and no overlap when focus occurs during in-flight status', async () => {
  const h=harness(); let calls=0, resolve;
  h.env.navigator.onLine=false;
  const stop=watchPayment(()=>{calls++;return new Promise(r=>resolve=r)},h.env,{fast:true});
  await h.tick(); assert.equal(calls,0); h.env.dispatchEvent(new Event('focus')); assert.equal(h.timers.size,0);
  h.env.navigator.onLine=true; h.env.dispatchEvent(new Event('online'));
  const wait=h.tick(); h.env.dispatchEvent(new Event('focus')); assert.equal(calls,1); assert.equal(h.timers.size,0);
  stop(); resolve(false); await wait; assert.equal(h.timers.size,0);
});
test('confirmation hides plans, preserves server retry guard, and appears after gateway closes',()=>{
  const main=read('src/pages/Subscription/MainSubscription.jsx'), checkout=read('src/pages/Subscription/CheckoutModal.jsx'), popup=read('src/pages/Subscription/PaymentConfirmation.jsx');
  assert.match(main,/confirmationOpen = !appOnly && !checkout && !returnSuccess/);
  assert.match(main,/hidden=\{hidePlans\}/); assert.match(main,/if \(confirmationOpen\) return;/);
  assert.match(main,/payments\.check\(appOnly \? 10000 : 5000\)/);
  assert.match(main,/retryConfirmation && confirmationResult\?\.plan/);
  assert.match(checkout,/setConfirming\(true\);[\s\S]*?await confirmGatewayPayment/);
  assert.match(checkout,/open=\{isOpen && !gatewayOpen && !confirming\}/);
  assert.match(popup,/Please don't pay again/); assert.match(popup,/2 minutes or longer/);
  assert.match(popup,/setTimeout\(\(\) => setSlow\(true\), 120000\)/);
});
test('success remains gated by verified live grant, with automatic foreground return and manual fallback',()=>{
  const main=read('src/pages/Subscription/MainSubscription.jsx'),popup=read('src/pages/Subscription/MembershipActivated.jsx');
  assert.match(main,/if \(!shouldShowActivationPopup\([\s\S]*?setReturnSuccess\(outcome\)/);
  assert.match(popup,/scheduleAutomaticAppReturn\(window\)/); assert.match(popup,/href=\{APP_RETURN_URL\}/);
  assert.match(popup,/If it does not open, tap Go To App/);
});
