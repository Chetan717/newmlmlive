import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scheduleAutomaticAppReturn, APP_RETURN_URL, shouldShowActivationPopup} from '../src/services/membershipReturn.mjs';
function fake(visibility='visible', ua='Android Chrome') {
  const w=new EventTarget(), d=new EventTarget(), calls=[], timers=new Map(); let i=0;
  Object.assign(d,{visibilityState:visibility});
  Object.assign(w,{document:d,navigator:{userAgent:ua},location:{assign:url=>calls.push(url)},setTimeout:fn=>{timers.set(++i,fn);return i},clearTimeout:id=>timers.delete(id)});
  return {w,d,calls,flush(){for(const [id,fn] of [...timers]){timers.delete(id);fn();}},show(){d.visibilityState='visible';d.dispatchEvent(new Event('visibilitychange'));}};
}
test('visible Android attempts once after render',()=>{const x=fake();scheduleAutomaticAppReturn(x.w);assert.equal(x.calls.length,0);x.flush();assert.deepEqual(x.calls,[APP_RETURN_URL]);x.w.dispatchEvent(new Event('focus'));x.flush();assert.equal(x.calls.length,1);});
test('hidden UPI browser waits for foreground',()=>{const x=fake('hidden');scheduleAutomaticAppReturn(x.w);x.flush();assert.equal(x.calls.length,0);x.show();x.flush();assert.deepEqual(x.calls,[APP_RETURN_URL]);});
test('visibility race before queued attempt recovers on return',()=>{const x=fake();scheduleAutomaticAppReturn(x.w);x.d.visibilityState='hidden';x.flush();assert.equal(x.calls.length,0);x.show();x.flush();assert.equal(x.calls.length,1);});
test('dismissal cancels pending foreground return',()=>{const x=fake('hidden');const cancel=scheduleAutomaticAppReturn(x.w);cancel();x.show();x.flush();assert.equal(x.calls.length,0);});
test('strict mode effect cleanup cancels first queued attempt',()=>{const x=fake();scheduleAutomaticAppReturn(x.w)();scheduleAutomaticAppReturn(x.w);x.flush();assert.equal(x.calls.length,1);});
test('desktop unaffected',()=>{const x=fake('visible','Windows Chrome');scheduleAutomaticAppReturn(x.w);x.flush();assert.equal(x.calls.length,0);});
test('browser failure remains nonfatal with no retry loop',()=>{const x=fake();x.w.location.assign=()=>{throw Error('blocked')};scheduleAutomaticAppReturn(x.w);assert.doesNotThrow(()=>x.flush());x.show();x.flush();});
test('verified activation gate and manual fallback remain intact',()=>{const main=readFileSync(new URL('../src/pages/Subscription/MainSubscription.jsx',import.meta.url),'utf8');const popup=readFileSync(new URL('../src/pages/Subscription/MembershipActivated.jsx',import.meta.url),'utf8');assert.match(main,/if \(!shouldShowActivationPopup\([\s\S]*?setReturnSuccess\(outcome\)/);assert.doesNotMatch(main,/attemptAutomaticAppReturn\(window\)/);assert.match(popup,/if \(!open \|\| !result\?\.purchaseId\) return;/);assert.match(popup,/href=\{APP_RETURN_URL\}/);assert.match(popup,/Stay On Web Version/);assert.equal(shouldShowActivationPopup({uid:'u',candidate:{uid:'u',purchaseId:'p'},result:{status:'pending',purchaseId:'p'}}),false);});
