import test from "node:test";
import assert from "node:assert/strict";
import { createPaymentClient } from "../src/services/paymentClientCore.mjs";

const pending = { purchaseId: "p_test", status: "created", plan: { planId: "video" },
  quoteId: "q", mode: "test", price: { totalPaise: 100 }, orderId: "order_x", couponCode: "" };
function client(readSavedStatus, call) {
  const entries = new Map();
  let uid = "first-user";
  const payments = createPaymentClient({ readSavedStatus, call, getUid: () => uid,
    storage: { getItem: key => entries.get(key), setItem:(k,v)=>entries.set(k,v), removeItem:k=>entries.delete(k) } });
  return { payments, switchUser:()=>{ uid="other-user"; } };
}
test("two passive observers share one read; an explicit retry check still uses the gateway-backed contract",async()=>{
  let observations=0, resolve;
  const active=[];
  const {payments} = client(()=>{observations++;return new Promise(r=>{resolve=r;});},
    async(name,data)=>{active.push([name,data]);return {...pending,retryAllowed:true};});
  payments.remember(pending);
  const a=payments.check(5000), b=payments.observeStatus(pending.purchaseId);
  assert.equal((await payments.statusFor(pending.purchaseId)).retryAllowed,true);
  resolve({...pending,canCheckRetry:true});
  assert.equal((await a).retryAllowed,undefined);
  assert.equal((await b).canCheckRetry,true);
  assert.equal(observations,1);
  assert.deepEqual(active,[["paymentStatus",{purchaseId:pending.purchaseId,closeUnpaid:false}]]);
});
test("a late response cannot clear another account's draft",async()=>{
  let resolve;
  const {payments,switchUser}=client(()=>new Promise(r=>{resolve=r;}),()=>assert.fail());
  payments.remember(pending);
  const observed=payments.observeStatus(pending.purchaseId);
  switchUser();
  payments.remember({...pending,purchaseId:"second"});
  resolve({...pending,status:"paid"});
  await assert.rejects(observed,/account changed/i);
  assert.equal(payments.readPending().purchaseId,"second");
});
test("a failed passive read never replays order creation or erases the recovery pointer",async()=>{
  const {payments}=client(async()=>{throw Error("offline");},()=>assert.fail());
  payments.remember(pending);
  await assert.rejects(payments.check(),/offline/);
  assert.equal(payments.readPending().purchaseId,pending.purchaseId);
});
