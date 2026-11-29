import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isAppWebView,assertBrowserPurchase,membershipFlag,MEMBERSHIP_WEB_PATH,membershipLoginPath,membershipDestination} from '../src/services/membershipMode.mjs';
import {createPaymentClient} from '../src/services/paymentClientCore.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('legacy and new app runtime never expose checkout, even if bridge property disappears',()=>{
 for(const w of [{ReactNativeWebView:{}},{MLMLIVE_NATIVE_APP:{buildCode:'51'}},{MLMLIVE_NATIVE_PAYMENT:true},{MLMLIVE_CONSUMPTION_ONLY:true},{navigator:{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel; wv)'}},{navigator:{userAgent:'Mozilla/5.0 MLMLiveApp'}}]){
  assert(isAppWebView(w)); assert.throws(()=>assertBrowserPurchase(w),/independent website/); assert.equal(membershipFlag('?showMembership=1',w),false);
 }
 const old={ReactNativeWebView:{}};assert(isAppWebView(old));delete old.ReactNativeWebView;assert(isAppWebView(old));
});
test('ordinary mobile and desktop Chrome can purchase; flag is explicit and fixed, no auth credentials',()=>{
 for(const ua of ['Mozilla/5.0 (Linux; Android 15; Pixel) Chrome/140.0 Mobile Safari/537.36','Mozilla/5.0 Chrome/140.0 Safari/537.36']) {
 const w={navigator:{userAgent:ua}};assert.equal(isAppWebView(w),false);assert.doesNotThrow(()=>assertBrowserPurchase(w));assert(membershipFlag('?showMembership=1',w));for(const s of ['', '?showMembership=0','?showMembership=true'])assert.equal(membershipFlag(s,w),false);}
 assert.equal(MEMBERSHIP_WEB_PATH,'/subscription?showMembership=1');
});
test('real payment checkout module rejects both SDK loading and open in app; browser flow opens provider with verified order',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window');
 try {
  let opened=0,options;
  class Gateway {constructor(o){options=o;} on(){} open(){opened++;options.handler({razorpay_payment_id:'pay_test'});} }
  globalThis.window={ReactNativeWebView:{},Razorpay:Gateway};
  const {ensurePaymentCheckout,openPaymentCheckout}=await import('../src/services/paymentCheckout.js');
  const order={keyId:'rzp_live_test',orderId:'order_abc',plan:{PlanName:'Single'},price:{totalPaise:118}};
  await assert.rejects(ensurePaymentCheckout(),/independent website/);await assert.rejects(openPaymentCheckout(order),/independent website/);assert.equal(opened,0);
  globalThis.window={Razorpay:Gateway};assert.equal((await openPaymentCheckout(order)).status,'verify');assert.equal(opened,1);assert.equal(options.amount,118);assert.equal(options.order_id,'order_abc');
 }finally{if(original)Object.defineProperty(globalThis,'window',original);else delete globalThis.window;}
});
test('forced entitlement refresh bypasses old cache and coalesces in-flight requests',async()=>{
 let calls=0,active=false;
 const client=createPaymentClient({getUid:()=> 'u',storage:{getItem:()=>null},call:async()=>{calls++;return {entitlement:{grants:active?[{purchaseId:'p1'}]:[]}};}});
 assert.equal((await client.entitlement()).grants.length,0);active=true;
 assert.equal((await client.entitlement()).grants.length,0);
 const results=await Promise.all([client.entitlement(true),client.entitlement(true)]);assert.equal(calls,2);assert.equal(results[0].grants.length,1);assert.equal((await client.entitlement()).grants.length,1);
});
test('purchase APIs are blocked centrally before Firebase invocation; app status path never creates or closes website checkout',()=>{
 const service=read('src/services/paymentService.js');assert.match(service,/\["paymentQuote", "paymentCreateOrder", "paymentVerify"\]\.includes\(name\)\) assertBrowserPurchase\(\)/);
 const main=read('src/pages/Subscription/MainSubscription.jsx');assert.match(main,/isAppWebView\(\) \? \(payments\.readPending\(\)\?\.purchaseId \? await payments\.recover\(false\)/);assert.match(main,/!appOnly && <><PlanModal/);assert.match(main,/: appOnly \? \(/);assert.match(main,/membershipFlag\(location.search\)/);
 const prompt=read('src/pages/Subscription/MembershipPrompt.jsx');assert.match(prompt,/className="mlm-membership-address" dir="ltr">\{"app\.mlmlive\.in" \+ MEMBERSHIP_WEB_PATH\}/);assert.doesNotMatch(prompt,/href=|window\.open|location\.(assign|replace)|OPEN_MEMBERSHIP/);
 const editor=read('src/pages/Editor/GenralEditPage.jsx');assert.match(editor,/if \(!allowed\) \{ if \(isAppWebView\(\)\) setMembershipOpen\(true\)/);assert.match(editor,/canExportPoster\(selected.templateAccess/);
});

test('independent website visit returns to subscription after login without showing a popup unless explicitly flagged',()=>{
 const web={navigator:{userAgent:'Chrome'}};
 const plain=membershipLoginPath('/subscription','',web);assert.equal(plain,'/login?returnTo=subscription');assert.equal(membershipDestination(new URL(plain,'https://app.mlmlive.in').search,web),'/subscription');
 const flag=membershipLoginPath('/subscription','?showMembership=1',web);assert.equal(membershipDestination(new URL(flag,'https://app.mlmlive.in').search,web),MEMBERSHIP_WEB_PATH);
 assert.equal(membershipDestination('?returnTo=https://evil.example',web),'/');assert.equal(membershipDestination('',web),'/');assert.equal(membershipLoginPath('/subscription','?showMembership=1',{ReactNativeWebView:{}}),'/login');
});

test('membership prompt uses one themed access action and safe disabled-mode fallback',()=>{
 const prompt=read('src/pages/Subscription/MembershipPrompt.jsx');
 const css=read('src/pages/Subscription/membership.css');
 assert.match(prompt,/webWelcome \? <button[^>]+onClick=\{onAccess\}/);
 assert.match(prompt,/aria-expanded=\{showInstructions\} onClick=\{access\}/); assert.match(prompt,/if \(!canOpenMembership\(\)\) \{ setShowInstructions/);
 assert.match(prompt,/!webWelcome && showInstructions \? <div className="mlm-membership-instructions"/);
 assert.match(prompt,/heading\?\.scrollIntoView/);
 assert.match(prompt,/showInstructions \? "Back to Membership" : "Access Membership"/);
 assert.match(prompt,/className="mlm-secondary" disabled=\{busy\} onClick=\{refresh\}/);
 assert.match(prompt,/setShowInstructions\(false\)/);
 assert.doesNotMatch(prompt,/href=|window\.open|location\.(assign|replace)|OPEN_MEMBERSHIP/);
 assert.match(css,/\.mlm-plans \.mlm-membership-access\{background:#2f80ea;color:#fff/);
});

test('native video capability and Android alternate WebView UA identify legacy app',()=>{
 for(const env of [{MLMLIVE_NATIVE_VIDEO_LINKS:true},{navigator:{userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36'}},{navigator:{userAgent:'Mozilla/5.0 (Linux; Android 14; wv)'}}]){assert(isAppWebView(env));assert.throws(()=>assertBrowserPurchase(env));}
 const store=new Map();const sessionStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};assert(isAppWebView({ReactNativeWebView:{},sessionStorage}));assert(isAppWebView({sessionStorage}));assert(!isAppWebView({}));
});
test('direct subscription route observes late native markers and suppresses purchase controls',()=>{
 const main=read('src/pages/Subscription/MainSubscription.jsx');assert.match(main,/const appOnly = useAppWebView\(\)/);assert.match(main,/const available = !appOnly/);assert.match(main,/!appOnly && <><PlanModal/);assert.match(main,/if \(!appOnly\) return;\s*setDetails\(false\);\s*setCheckout\(false\)/);
 const hook=read('src/services/useAppWebView.js');assert.match(hook,/timers.forEach\(clearTimeout\)/);assert.doesNotMatch(hook,/setInterval|fetch\(|httpsCallable/);
});
test('Razorpay is checked again after asynchronous SDK preparation',async()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');try{let opens=0;globalThis.window={Razorpay:class{constructor(){opens++;}}};const {openPaymentCheckout}=await import('../src/services/paymentCheckout.js');const promise=openPaymentCheckout({});globalThis.window.ReactNativeWebView={};await assert.rejects(promise,/independent website/);assert.equal(opens,0);}finally{if(old)Object.defineProperty(globalThis,'window',old);else delete globalThis.window;}
});

test('membership guide displays fixed plain-text flagged address without a login credential or navigation',()=>{
 const prompt=read('src/pages/Subscription/MembershipPrompt.jsx');
 assert.match(prompt,/<span className="mlm-membership-address" dir="ltr">\{"app\.mlmlive\.in" \+ MEMBERSHIP_WEB_PATH\}<\/span>/);
 assert.equal('app.mlmlive.in'+MEMBERSHIP_WEB_PATH,'app.mlmlive.in/subscription?showMembership=1');
 assert.doesNotMatch(prompt,/token=|password=|href=|window\.open|location\.(assign|replace)|OPEN_MEMBERSHIP/);
});
