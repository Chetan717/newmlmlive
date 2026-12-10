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
test('confirmation is dismissible, preserves server retry guard, and appears only in foreground',()=>{
  const main=read('src/pages/Subscription/MainSubscription.jsx'), checkout=read('src/pages/Subscription/CheckoutModal.jsx'), popup=read('src/pages/Subscription/PaymentConfirmation.jsx');
  assert.match(main,/confirmationOpen = !appOnly && !checkout && !returnSuccess/);
  assert.match(main,/hidden=\{hidePlans\}/); assert.match(main,/if \(confirmationOpen\) \{ dismissConfirmation\(\); return; \}/);
  assert.match(main,/confirmationOpen = [^;]*view === "result"/);
  assert.match(main,/onClose=\{dismissConfirmation\}/);
  assert.match(popup,/variant="center" onClose=\{onClose\}/);
  assert.match(popup,/onClick=\{onClose\}>Back to plans/);
  assert.match(checkout,/if \(!isOpen \|\| !busy \|\| confirming \|\| leftAttempt.current\) return/);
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

test('cancelled or failed gateway exits before status network response; late result stays background', async () => {
  const src = read('src/pages/Subscription/CheckoutModal.jsx').replace(/\r/g, '');
  const flow = src.slice(src.indexOf('  const finish = async'), src.indexOf('  const close = useCallback'));
  assert(flow.includes('const purchase = async'));
  for (const providerStatus of ['cancelled', 'failed']) {
    const events = [], busyRef = {current:false}, leftAttempt = {current:false};
    let resolveStatus, statusStarted;
    const started = new Promise(r => statusStarted = r);
    const status = new Promise(r => resolveStatus = r);
    const order = {purchaseId:'p',orderId:'order',status:'created',plan:{planId:'plan'}};
    const ctx = {
      isAppWebView:()=>false, busyRef, leftAttempt, quote:{}, loading:false, plan:order.plan,
      setBusy:()=>{}, setMessage:()=>{}, ensurePaymentCheckout:async()=>{},
      payments:{startFresh:async()=>order,statusFor:(id,close)=>{assert.equal(id,'p');assert.equal(close,false);events.push('status');statusStarted();return status;}},
      refresh:()=>{}, isPaid:r=>r?.status==='paid', matchesCheckout:()=>true, setQuote:()=>{},
      flushSync:fn=>fn(),setGatewayOpen:()=>{},requestAnimationFrame:fn=>fn(),openPaymentCheckout:async()=>({status:providerStatus}),
      getUser:()=>({}),setConfirming:()=>{},version:{current:0},completed:{current:''},
      leavePending:()=>{leftAttempt.current=true;events.push('plans');},
      onPaymentResult:(r,opts)=>events.push([r.status,opts.background]),
      onPaymentSuccess:()=>assert.fail('foreground success must not run'),
      setIsOpen:()=>assert.fail('late result must not change checkout UI')
    };
    const purchase = new Function(...Object.keys(ctx), flow+'\nreturn purchase;')(...Object.values(ctx));
    const running = purchase();
    await started;
    assert.deepEqual(events,['plans','status']);
    // Even a captured payment racing with cancellation remains a background result.
    resolveStatus({...order,status:'paid'});
    await running;
    assert.deepEqual(events,['plans','status',['paid',true]]);
  }
});

test('browser/internal back dismisses confirmation, leaves next back unblocked by pending data', () => {
  const src = read('src/pages/Subscription/MainSubscription.jsx').replace(/\r/g,'');
  const expression=src.match(/const confirmationOpen = ([\s\S]+?);/)[1];
  const state={appOnly:false,checkout:false,returnSuccess:null,view:'result',pending:{purchaseId:'p'},resultPending:true,needsActivationRefresh:false};
  const isOpen=()=>new Function(...Object.keys(state),'return '+expression)(...Object.values(state));
  assert.equal(isOpen(),true);
  const back=src.slice(src.indexOf('  internalBackRef.current ='),src.indexOf('  useEffect(() => {\n    const back'));
  const internalBackRef={current:null}; const dismissConfirmation=()=>state.view='plans';
  new Function('internalBackRef','internalActive','checkout','confirmationOpen','dismissConfirmation',back)(internalBackRef,true,false,true,dismissConfirmation);
  internalBackRef.current.back();
  assert.equal(state.view,'plans');
  assert.equal(isOpen(),false);
  assert.equal(state.pending.purchaseId,'p');
});
