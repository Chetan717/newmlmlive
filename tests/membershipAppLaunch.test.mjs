import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../src/services/membershipHandoff.js',import.meta.url),'utf8').replace(/^import .*;\r?$/gm,'').replace(/import\.meta\.env\.VITE_MEMBERSHIP_HANDOFF_ENABLED/g,'"true"').replace(/export (?=(?:async )?function)/g,'');
function fixture(bridge, ack) {
 const uid='mobile_8888888888';let launches=0;
 const ctx={window:{},auth:{currentUser:{uid,getIdTokenResult:async()=>({claims:{}})}},
   membershipBridgeError:()=>'',isAppWebView:()=>true,isManualLogoutMarked:()=>false,
   isSessionExpired:()=>false,getSessionExpiresAt:()=>1,app:{},getFunctions:()=>({}),
   httpsCallable:()=>async()=>({data:{uid,token:'Z'.repeat(43)}}),hasMembershipNativeBridge:()=>bridge,
   requestMembershipBrowser:async()=>{if(ack==='timeout')throw Error();return {acknowledged:ack}},
   openMembershipUrl:()=>{launches++}};
 vm.runInNewContext(src,ctx);return {ctx,get launches(){return launches}};
}
test('without bridge, takeover tap launches synchronously; stale UID cannot launch',async()=>{
 const f=fixture(false);const r=await f.ctx.openMembershipBrowser();
 assert.equal(f.launches,0);r.openFromTap();assert.equal(f.launches,1);
 f.ctx.auth.currentUser.uid='mobile_9999999999';assert.throws(r.openFromTap);assert.equal(f.launches,1);
});
test('native acknowledgement, missed ACK, legacy bridge and closed prompt',async()=>{
 for(const ack of [true,false,'timeout']) {
 const f=fixture(true,ack);const r=await f.ctx.openMembershipBrowser();
 if(ack===true)assert.equal(r.acknowledged,true);else assert.equal(typeof r.openFromTap,'function');
 assert.equal(await f.ctx.openMembershipBrowser(()=>false),undefined);
 }
});
