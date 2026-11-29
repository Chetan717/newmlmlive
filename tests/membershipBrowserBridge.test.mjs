import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {membershipBridgeError, waitForMembershipBridge, requestMembershipBrowser} from '../src/services/membershipBrowserBridge.mjs';
const token='a'.repeat(43);
function environment(ack, respond) {
 const env=new EventTarget(); Object.assign(env,{crypto:webcrypto,MLMLIVE_MEMBERSHIP_HANDOFF:true,MLMLIVE_MEMBERSHIP_HANDOFF_ACK:ack});
 env.ReactNativeWebView={postMessage(raw){const data=JSON.parse(raw);env.last=data;respond?.(data,env);}};
 return env;
}
const event=(env,detail)=>env.dispatchEvent(new CustomEvent('mlmlive-membership-browser-result',{detail}));
test('disabled flags and old native builds report explicit errors before issuing a token',()=>{const env=environment(true);assert.match(membershipBridgeError(false,env,true),/disabled/);assert.match(membershipBridgeError(true,{},true),/V17/);assert.match(membershipBridgeError(true,env,false),/inside/);assert.equal(membershipBridgeError(true,env,true),'');});
test('V17 native stays compatible, no URL or PIN sent in message',async()=>{const env=environment(false);await requestMembershipBrowser(env,token);assert.deepEqual(env.last,{type:'OPEN_MEMBERSHIP_BROWSER',token});});
test('V18 waits for matching success response, ignores unrelated events',async()=>{const env=environment(true,(data,e)=>{event(e,{requestId:'wrong',ok:false});event(e,{requestId:data.requestId,ok:true});});await requestMembershipBrowser(env,token);assert.equal(env.last.token,token);assert.match(env.last.requestId,/^[a-f0-9-]+$/);});
test('native failure gives visible error',async()=>{const env=environment(true,(data,e)=>event(e,{requestId:data.requestId,ok:false}));await assert.rejects(requestMembershipBrowser(env,token),/Unable to open/);});
test('no response produces timeout and can retry',async()=>{const env=environment(true);await assert.rejects(requestMembershipBrowser(env,token,10),/No response/);env.ReactNativeWebView.postMessage=raw=>event(env,{requestId:JSON.parse(raw).requestId,ok:true});await requestMembershipBrowser(env,token,10);});
test('malformed token rejected before bridge invocation',async()=>{const env=environment(true);await assert.rejects(requestMembershipBrowser(env,'invalid'),/secure login/);assert.equal(env.last,undefined);});
test('bridge exception clears wait and returns explicit error',async()=>{const env=environment(true,()=>{throw Error('bridge gone')});await assert.rejects(requestMembershipBrowser(env,token),/contact the app/);});

test('late native injection is accepted without an Expo change',async()=>{
 const env={navigator:{userAgent:'MLMLiveApp'}};
 const detect=e=>Boolean(e.navigator?.userAgent.includes('MLMLiveApp'));
 setTimeout(()=>{env.MLMLIVE_MEMBERSHIP_HANDOFF=true;env.ReactNativeWebView={postMessage(){}};},10);
 await waitForMembershipBridge(true,env,detect,200,5);
});
test('old native build fails closed; no fake redirect or checkout navigation',async()=>{
 let sends=0;const env={ReactNativeWebView:{postMessage(){sends++;}}};
 await assert.rejects(waitForMembershipBridge(true,env,()=>true,10,2),/V17/);
 await assert.rejects(requestMembershipBrowser(env,token),/not available/);assert.equal(sends,0);
});
test('disabled feature fails immediately and normal browser does not use native handoff',async()=>{
 await assert.rejects(waitForMembershipBridge(false,{},()=>true,100,5),/disabled/);
 await assert.rejects(waitForMembershipBridge(true,{},()=>false,10,2),/inside/);
});
test('V17 result is unacknowledged, V18 success is acknowledged',async()=>{
 assert.deepEqual(await requestMembershipBrowser(environment(false),token),{acknowledged:false});
 assert.deepEqual(await requestMembershipBrowser(environment(true,(d,e)=>event(e,{requestId:d.requestId,ok:true})),token),{acknowledged:true});
});
