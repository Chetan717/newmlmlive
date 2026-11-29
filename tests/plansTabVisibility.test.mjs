import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPlansTabVisibility, hasPurchasedPlan } from '../src/services/plansTabVisibility.mjs';
const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
const empty = { grants: [] };
const paid = { grants: [{ purchaseId: 'p1', serviceType: 'poster' }] };

test('free, failed and pending users remain hidden; verified purchase reveals tab immediately', async () => {
  const store = createPlansTabVisibility();
  await store.ensure('free', async () => empty);
  for (const status of ['created','pending','failed','expired','cancelled']) store.fromPayment('free', {status,purchaseId:'p1'});
  assert.equal(store.visible('free'),false);
  store.fromPayment('free',{status:'paid'});
  assert.equal(store.visible('free'),false);
  let notifications=0; const off=store.subscribe(()=>notifications++);
  store.fromPayment('free',{status:'paid',purchaseId:'p1'});
  assert.equal(store.visible('free'),true);
  assert.equal(notifications,1); off();
});
test('any previously purchased poster/video/combo plan enables history/renewal navigation, regardless of balance/expiry', () => {
  for (const serviceType of ['poster','video','combo']) assert.equal(hasPurchasedPlan({grants:[{purchaseId:'p',serviceType,remainingCredits:0,expiresAtMs:1,revoked:true}]}),true);
  assert.equal(hasPurchasedPlan({lastPurchaseId:'old',grants:[]}),true);
  assert.equal(hasPurchasedPlan(empty),false);
  assert.equal(hasPurchasedPlan(null),false);
});
test('parallel mounts and later routes share one entitlement request per account/session', async () => {
  const store=createPlansTabVisibility(); let calls=0;
  const load=async()=>{calls++;return paid;};
  await Promise.all([store.ensure('a',load),store.ensure('a',load),store.ensure('a',load)]);
  await store.ensure('a',load);
  assert.equal(calls,1); assert.equal(store.visible('a'),true);
  assert.equal(store.visible('b'),false); assert.equal(store.visible(null),false);
  await store.ensure('b',async()=>{calls++;return empty;});
  assert.equal(calls,2); assert.equal(store.visible('b'),false);
});
test('late initial response cannot overwrite newer purchase confirmation',async()=>{
  const store=createPlansTabVisibility(); let resolve;
  const p=store.ensure('a',()=>new Promise(r=>resolve=r));
  await Promise.resolve(); store.fromPayment('a',{status:'paid',purchaseId:'p'});
  resolve(empty); await p; assert.equal(store.visible('a'),true);
});
test('unknown or failed startup check keeps tab hidden and allows later retry',async()=>{
  const store=createPlansTabVisibility();
  await store.ensure('a',async()=>{throw new Error('offline');});
  assert.equal(store.visible('a'),false);
  await store.ensure('a',async()=>paid); assert.equal(store.visible('a'),true);
});
test('catalog response is reused without extra visibility request',async()=>{
  const store=createPlansTabVisibility(); store.fromEntitlement('a',paid);
  let calls=0; await store.ensure('a',async()=>{calls++;return empty;});
  assert.equal(calls,0); assert.equal(store.visible('a'),true);
});
test('integration keeps crown, navigation guard and route; only verified state reveals tab',()=>{
  const tab=read('src/components/TabBar.jsx');
  assert.match(tab,/TABS\.filter\(tab => tab\.path !== "\/subscription" \|\| showPlans\)/);
  assert.match(tab,/visibleTabs\.map/); assert.match(tab,/if \(uid && !onPlansPage\)/);
  assert.match(tab,/PlansCrown\.css/); assert.match(tab,/mlmlive-video-navigate/);
  const sub=read('src/pages/Subscription/MainSubscription.jsx');
  assert.match(sub,/plansTabVisibility\.fromEntitlement\(uid, c\.entitlement\)/);
  assert.match(sub,/if \(!isPaid\(result\) \|\| !uid \|\| owner\.current !== uid\) return;\s*plansTabVisibility\.fromPayment/);
});
test('video activation resolves platform at click time; shared blue theme and 5-row pagination retained',()=>{
  const video=read('src/pages/Video/VideoService.jsx'); const css=read('src/pages/Video/Video.css');
  assert.match(video,/onClick=\{activateMembership\}/);
  assert.match(video,/activateVideoMembership\(\{ navigate, showPrompt:/);
  assert.match(video,/size: 5/); assert.match(video,/api\("finalLink"/);
  assert.match(css,/--ve-blue:var\(--app-theme-primary,#2F80EA\)/);
  assert.match(css,/\.ve \.ve-topbar\{background:var\(--ve-blue\)/);
  assert.match(css,/\.ve \.ve-hero\{[^}]*linear-gradient\(180deg,var\(--ve-blue\) 0%/);
  assert.match(css,/\.ve \.ve-credit \.ve-buy\{background:#fff/);
});
