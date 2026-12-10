import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../src/services/membershipHandoff.js',import.meta.url),'utf8')
  .replace(/^import .*;\r?$/gm,'')
  .replace(/import\.meta\.env\.VITE_MEMBERSHIP_HANDOFF_ENABLED/g,'handoffEnabled')
  .replace(/export (?=(?:async )?function)/g,'');
const token='A'.repeat(43), A='mobile_9999999999', B='mobile_8888888888';
function setup({uid=null,data={uid:B,customToken:'firebase-token'},failure,changeDuringRedeem=false,changeDuringPersistence=false,webview=false,enabled='true',signInFailure=false,wrongCredential=false}={}) {
  const events=[];
  const auth={currentUser:uid?{uid}:null,authStateReady:async()=>events.push('ready')};
  const ctx={auth,app:{},handoffEnabled:enabled,isAppWebView:()=>webview,
    getFunctions:()=>({}),httpsCallable:()=>async payload=>{events.push('redeem');if(failure)throw Error(failure);if(changeDuringRedeem)auth.currentUser={uid:A};return {data}},
    bindMembershipAccount:uid=>events.push('bind:'+uid),
    browserSessionPersistence:{},setPersistence:async()=>{events.push('persistence');if(changeDuringPersistence)auth.currentUser={uid:A}},
    removeUser:()=>events.push('clearUser'),clearCachedPii:()=>events.push('clearPii'),
    signInWithCustomToken:async(a,t)=>{events.push('signIn');if(signInFailure)throw Error('sign-in failed');a.currentUser={uid:wrongCredential?A:B};return {user:a.currentUser}},
    clearManualLogoutMarker:()=>events.push('clearLogout'),isManualLogoutMarked:()=>false,
    MEMBERSHIP_WEB_PATH:'/subscription?showMembership=1',window:{history:{replaceState:()=>events.push('navigate')}},
  };
  vm.createContext(ctx);vm.runInContext(source,ctx);
  return {events,ctx};
}
test('friend A browser switches to app account B, only then navigates',async()=>{
 const {events,ctx}=setup({uid:A});await ctx.completeMembershipHandoff(token);ctx.finishHandoffNavigation();
 assert.equal(ctx.auth.currentUser.uid,B);
 assert.deepEqual(events,['ready','redeem','bind:'+B,'persistence','clearUser','clearPii','signIn','clearLogout','navigate']);
});
test('fresh or same-account browser uses fresh source-bound session',async()=>{
 for(const uid of [null,B]){const {events,ctx}=setup({uid});await ctx.completeMembershipHandoff(token);assert.equal(ctx.auth.currentUser.uid,B);assert(events.includes('signIn'));}
});
test('old server reuse response, bad link, wrong credential and failed sign in cannot continue',async()=>{
 for(const options of [{data:{reuse:true}},{failure:'expired'},{wrongCredential:true},{signInFailure:true},{changeDuringRedeem:true},{changeDuringPersistence:true}]){
 const {events,ctx}=setup(options);await assert.rejects(ctx.completeMembershipHandoff(token));assert(!events.includes('clearLogout'));
 }
});
test('invalid token, disabled handoff and WebView fail before using token',async()=>{
 for(const [options,t] of [[{},'bad'],[{enabled:'false'},token],[{webview:true},token]]){const {events,ctx}=setup(options);await assert.rejects(ctx.completeMembershipHandoff(t));assert.equal(events.length,0)}
});
test('pinned tab rejects a different UID, clears only at explicit login',async()=>{
 const rows=new Map();globalThis.sessionStorage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
 const {bindMembershipAccount,membershipAccountMatches,clearMembershipAccount}=await import('../src/services/membershipAccount.mjs');
 bindMembershipAccount(B);assert(membershipAccountMatches(B));assert(!membershipAccountMatches(A));assert(!membershipAccountMatches(null));clearMembershipAccount();assert(membershipAccountMatches(A));delete globalThis.sessionStorage;
});
