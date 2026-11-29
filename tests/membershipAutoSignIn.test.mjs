import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
// Execute the actual service with Firebase/browser dependencies stubbed.
const source = readFileSync(new URL('../src/services/membershipHandoff.js',import.meta.url),'utf8')
  .replace(/^import .*;\r?$/gm,'')
  .replace(/import\.meta\.env\.VITE_MEMBERSHIP_HANDOFF_ENABLED/g,'handoffEnabled')
  .replace(/export (?=(?:async )?function)/g,'');
const token='A'.repeat(43);
function setup({uid=null, data={customToken:'firebase-token'}, failure, changeDuringRedeem=false, changeDuringPersistence=false, webview=false, enabled='true', manualLogout=false, signInFailure=false}={}) {
  const events=[];
  const auth={currentUser:uid?{uid}:null,authStateReady:async()=>{events.push('ready')}};
  const ctx={auth,app:{},handoffEnabled:enabled,isAppWebView:()=>webview,
    getFunctions:()=>({}),httpsCallable:()=>async payload=>{events.push(['redeem',payload.action,payload.token]);if(failure)throw Error(failure);if(changeDuringRedeem)auth.currentUser={uid:'other'};return {data}},
    browserLocalPersistence:{},setPersistence:async()=>{events.push('persistence');if(changeDuringPersistence)auth.currentUser={uid:'other'}},
    signInWithCustomToken:async(a,t)=>{events.push(['signIn',t]);if(signInFailure)throw Error('sign-in failed');a.currentUser={uid:'customer'}},
    clearManualLogoutMarker:()=>events.push('clearLogout'),isManualLogoutMarked:()=>manualLogout,
    MEMBERSHIP_WEB_PATH:'/subscription?showMembership=1',window:{history:{replaceState:(...args)=>events.push(['navigate',args[2]])}},
  };
  vm.createContext(ctx);vm.runInContext(source,ctx);
  return {events,ctx};
}
test('fresh browser signs in immediately without rendering confirmation',async()=>{
  const {events,ctx}=setup();await ctx.completeMembershipHandoff(token);ctx.finishHandoffNavigation();
  assert.deepEqual(events,['ready',['redeem','redeem',token],'persistence',['signIn','firebase-token'],'clearLogout',['navigate','/subscription?showMembership=1']]);
});
test('existing valid session is reused',async()=>{const {events,ctx}=setup({uid:'customer',data:{reuse:true}});await ctx.completeMembershipHandoff(token);assert.deepEqual(events,['ready',['redeem','redeem',token]])});
test('server rejects a different signed-in account',async()=>{const {events,ctx}=setup({uid:'other',failure:'different account'});await assert.rejects(ctx.completeMembershipHandoff(token),/different account/);assert.equal(events.length,2)});
test('expired or reused token is rejected without signing in',async()=>{const {events,ctx}=setup({failure:'expired or unavailable'});await assert.rejects(ctx.completeMembershipHandoff(token),/expired/);assert.equal(events.length,2)});
test('account change while redeeming is rejected',async()=>{const {events,ctx}=setup({changeDuringRedeem:true});await assert.rejects(ctx.completeMembershipHandoff(token),/Browser account changed/);assert.equal(events.length,2)});
test('account change during persistence is rejected',async()=>{const {events,ctx}=setup({changeDuringPersistence:true});await assert.rejects(ctx.completeMembershipHandoff(token),/Browser account changed/);assert.equal(events.length,3)});
test('invalid tokens, disabled handoff and WebViews fail before redeem',async()=>{for(const [options,t] of [[{},'bad'],[{enabled:'false'},token],[{webview:true},token]]){const {events,ctx}=setup(options);await assert.rejects(ctx.completeMembershipHandoff(t),/unavailable/);assert.equal(events.length,0)}});
test('failed Firebase sign-in does not clear logout marker',async()=>{const {events,ctx}=setup({signInFailure:true,manualLogout:true});await assert.rejects(ctx.completeMembershipHandoff(token),/sign-in failed/);assert(!events.includes('clearLogout'))});
