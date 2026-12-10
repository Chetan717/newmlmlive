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
  assert.doesNotMatch(checkout,/beforeunload|onClick=\{close\} disabled=\{busy\}/);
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

// Exercise the actual component's event handlers with deferred gateway calls.
function checkoutHarness(overrides = {}) {
  const src = read('src/pages/Subscription/CheckoutModal.jsx').replace(/\r/g, '');
  const handlers = src.slice(src.indexOf('  const leavePending ='), src.indexOf('  useEffect(() => {\n    if (!isOpen) return;'));
  const events = [], mounted = { current: true }, attempt = {current: null};
  const order = {purchaseId:'p', orderId:'order', status:'created', plan:{planId:'plan'}};
  const ctx = {
    useCallback:fn=>fn, isAppWebView:()=>false, attempt, mounted, quote:{}, loading:false, plan:order.plan,
    auth:{currentUser:{uid:'u'}}, expectedUid:'u', membershipAccountMatches:()=>true, setBusy:()=>{}, setMessage:()=>{}, ensurePaymentCheckout:async()=>{},
    payments:{startFresh:async()=>order, statusFor:async()=>({...order,status:'pending'})},
    refresh:()=>{}, isPaid:r=>r?.status==='paid',matchesCheckout:()=>true,setQuote:()=>{},
    setConfirming:()=>{}, setGatewayOpen:()=>{}, flushSync:fn=>fn(),
    openPaymentCheckout:async(_order,_user,{beforeOpen,opened})=>{
      if (!beforeOpen()) return {status:'abandoned'};
      events.push('gateway'); opened(); return {status:'cancelled'};
    },
    getUser:()=>({}), onLeavePending:(reason,id)=>events.push(['plans',reason,id]),
    onPaymentResult:(r,opts)=>events.push([r.status,opts.background,opts.reason,opts.purchaseId]),
    onPaymentSuccess:r=>events.push(['success',r.purchaseId]),
    setIsOpen:()=>{},onBack:()=>events.push('back'),...overrides
  };
  return { ...new Function(...Object.keys(ctx), handlers+'\nreturn {purchase,close,leavePending};')(...Object.values(ctx)),
    events, mounted, order, attempt,ctx };
}
function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return {promise,resolve};
}
for (const providerStatus of ['cancelled','failed']) {
  test(providerStatus+' immediately leaves to Plans; a late paid result stays in background',async()=>{
    const network = deferred(), checking = deferred();
    const h = checkoutHarness({openPaymentCheckout:async(_o,_u,options)=>{
      assert(options.beforeOpen()); options.opened(); return {status:providerStatus};
    }});
    h.ctx.payments.statusFor = (id,close)=>{assert.equal(id,'p');assert.equal(close,false);checking.resolve();return network.promise;};
    const run = h.purchase();
    await checking.promise;
    assert.deepEqual(h.events,[['plans',providerStatus,'p']]);
    h.mounted.current = false;
    network.resolve({...h.order,status:'paid'});
    await run;
    assert.deepEqual(h.events,[['plans',providerStatus,'p'],['paid',true,providerStatus,'p']]);
  });
}
test('Back during SDK loading prevents order creation and absorbs repeat Pay clicks',async()=>{
  const sdk = deferred(), h = checkoutHarness({ensurePaymentCheckout:()=>sdk.promise});
  let creates=0; h.ctx.payments.startFresh=async()=>{creates++;return h.order;};
  const running=h.purchase();
  await h.purchase();
  h.close();
  sdk.resolve();
  await running;
  assert.equal(creates,0);
  assert.deepEqual(h.events,['back']);
});
test('Back while creating an order prevents delayed gateway from opening',async()=>{
  const network = deferred(), started = deferred(), h=checkoutHarness();
  h.ctx.payments.startFresh=()=>{started.resolve();return network.promise;};
  const running=h.purchase();
  await started.promise;
  h.close();
  network.resolve(h.order);
  await running;
  assert.deepEqual(h.events,['back']);
});
test('fresh checkout can start while a dismissed attempt is awaiting its status', async()=>{
  const status=deferred(), started=deferred(), first=checkoutHarness(), second=checkoutHarness();
  first.ctx.payments.statusFor=()=>{started.resolve();return status.promise;};
  const run=first.purchase();
  await started.promise;
  first.mounted.current=false;
  await second.purchase();
  status.resolve({...first.order,status:'paid'});
  await run;
  assert(first.events.some(e=>Array.isArray(e)&&e[0]==='paid'&&e[1]===true));
  assert.equal(second.events[0],'gateway');
  assert.equal(second.events.filter(e=>e[0]==='success').length,0);
});
test('Back after successful gateway response preserves same-account verification',async()=>{
  const network=deferred(), started=deferred();
  const h=checkoutHarness({
    openPaymentCheckout:async(_o,_u,options)=>{assert(options.beforeOpen());options.opened();return {status:'verify',response:{signed:true}};},
    confirmGatewayPayment:async({response,stillCurrent})=>{assert(response.signed); started.resolve(); await network.promise; assert.equal(stillCurrent(),true);return {purchaseId:'p',status:'paid'};}
  });
  const run=h.purchase(); await started.promise;
  h.leavePending(); h.mounted.current=false; network.resolve(); await run;
  assert.deepEqual(h.events,[['plans','pending','p'],['paid',true,'pending','p']]);
});
test('account switch while loading an order prevents opening it under another identity',async()=>{
  const network=deferred(),started=deferred(),h=checkoutHarness();
  h.ctx.payments.startFresh=()=>{started.resolve();return network.promise;};
  const running=h.purchase();
  await started.promise; h.ctx.auth.currentUser={uid:'other'}; network.resolve(h.order); await running;
  assert.deepEqual(h.events,[]);
});
test('price-load network errors display refresh-price guidance before Pay',async()=>{
  const src=read('src/pages/Subscription/CheckoutModal.jsx').replace(/\r/g,'');
  const load=src.slice(src.indexOf('  const loadQuote ='),src.indexOf('  useEffect(() => {\n    if (isAppWebView()'));
  const messages=[];
  const ctx={useCallback:fn=>fn,version:{current:0},setLoading:()=>{},setQuote:()=>{},setMessage:m=>messages.push(m),
    plan:{planId:'p'},payments:{quote:async()=>{throw Object.assign(Error('network'),{code:'functions/unavailable'});}}};
  await new Function(...Object.keys(ctx),load+'\nreturn loadQuote;')(...Object.values(ctx))('');
  assert.match(messages.at(-1),/Could not load the price/);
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
