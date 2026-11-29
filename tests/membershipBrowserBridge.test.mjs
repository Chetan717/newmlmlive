import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {membershipBridgeError, buildMembershipBrowserUrl, requestMembershipBrowser} from '../src/services/membershipBrowserBridge.mjs';
const token='a'.repeat(43);
function environment(ack, respond) {
 const env=new EventTarget(); Object.assign(env,{crypto:webcrypto,MLMLIVE_MEMBERSHIP_HANDOFF:true,MLMLIVE_MEMBERSHIP_HANDOFF_ACK:ack});
 env.ReactNativeWebView={postMessage(raw){const data=JSON.parse(raw);env.last=data;respond?.(data,env);}};
 return env;
}
const event=(env,detail)=>env.dispatchEvent(new CustomEvent('mlmlive-membership-browser-result',{detail}));
test('disabled config and browser are rejected; WebView does not require a new bridge',()=>{const env=environment(true);assert.match(membershipBridgeError(false,env,true),/disabled/);assert.equal(membershipBridgeError(true,{},true),'');assert.match(membershipBridgeError(true,env,false),/inside/);assert.equal(membershipBridgeError(true,env,true),'');});
test('V17 native stays compatible, no URL or PIN sent in message',async()=>{const env=environment(false);await requestMembershipBrowser(env,token);assert.deepEqual(env.last,{type:'OPEN_MEMBERSHIP_BROWSER',token});});
test('V18 waits for matching success response, ignores unrelated events',async()=>{const env=environment(true,(data,e)=>{event(e,{requestId:'wrong',ok:false});event(e,{requestId:data.requestId,ok:true});});await requestMembershipBrowser(env,token);assert.equal(env.last.token,token);assert.match(env.last.requestId,/^[a-f0-9-]+$/);});
test('native failure gives visible error',async()=>{const env=environment(true,(data,e)=>event(e,{requestId:data.requestId,ok:false}));await assert.rejects(requestMembershipBrowser(env,token),/Unable to open/);});
test('no response produces timeout and can retry',async()=>{const env=environment(true);await assert.rejects(requestMembershipBrowser(env,token,10),/No response/);env.ReactNativeWebView.postMessage=raw=>event(env,{requestId:JSON.parse(raw).requestId,ok:true});await requestMembershipBrowser(env,token,10);});
test('malformed token rejected before bridge invocation',async()=>{const env=environment(true);await assert.rejects(requestMembershipBrowser(env,'invalid'),/secure login/);assert.equal(env.last,undefined);});
test('bridge exception clears wait and returns explicit error',async()=>{const env=environment(true,()=>{throw Error('bridge gone')});await assert.rejects(requestMembershipBrowser(env,token),/contact the app/);});

test('legacy WebView requests the exact token URL in a new window without native capability',async()=>{
 const calls=[];const env={ReactNativeWebView:{postMessage(){throw Error('must not use unsupported native action');}},open(...args){calls.push(args);return null;}};
 assert.deepEqual(await requestMembershipBrowser(env,token),{acknowledged:false});
 assert.deepEqual(calls,[[`https://app.mlmlive.in/auth/continue?showMembership=1#token=${token}`,'_blank','noopener,noreferrer']]);
});
test('legacy window request errors are explicit; there is no same-WebView redirect',async()=>{
 await assert.rejects(requestMembershipBrowser({},token),/unavailable/);
 await assert.rejects(requestMembershipBrowser({open(){throw Error('blocked');}},token),/Unable to open/);
});
test('URL builder rejects injected destination and malformed tokens',()=>{
 const u=new URL(buildMembershipBrowserUrl(token));assert.equal(u.origin,'https://app.mlmlive.in');assert.equal(u.pathname,'/auth/continue');assert.equal(u.search,'?showMembership=1');assert.equal(u.hash,`#token=${token}`);
 for(const t of ['https://evil.example','a'.repeat(43)+'&next=evil','']) assert.throws(()=>buildMembershipBrowserUrl(t));
});
test('V17 result is unacknowledged, V18 success is acknowledged',async()=>{
 assert.deepEqual(await requestMembershipBrowser(environment(false),token),{acknowledged:false});
 assert.deepEqual(await requestMembershipBrowser(environment(true,(d,e)=>event(e,{requestId:d.requestId,ok:true})),token),{acknowledged:true});
});
