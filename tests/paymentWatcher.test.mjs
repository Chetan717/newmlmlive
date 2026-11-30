import test from "node:test";
import assert from "node:assert/strict";
import {watchPayment} from "../src/services/watchPayment.mjs";
function harness() {
  const env = new EventTarget();
  const doc = new EventTarget();
  const timers = new Map();
  let id=0;
  Object.assign(env,{document:doc,navigator:{onLine:true},setTimeout(fn,ms){timers.set(++id,{fn,ms});return id;},clearTimeout(n){timers.delete(n);}});
  doc.visibilityState="visible";
  async function tick() {
    const entry=timers.entries().next().value;
    if (!entry) return;
    timers.delete(entry[0]); await entry[1].fn();
  }
  return {env,doc,timers,tick};
}
test("automatic watcher retries a temporary outage, pauses in background and stops on payment",async()=>{
  const h=harness(); let calls=0;
  watchPayment(async()=>{if(++calls===1) throw Error("offline"); return calls===2;},h.env);
  await h.tick(); assert.equal(calls,1);
  h.doc.visibilityState="hidden"; await h.tick();assert.equal(calls,1);
  h.doc.visibilityState="visible"; h.doc.dispatchEvent(new Event("visibilitychange"));
  await h.tick();assert.equal(calls,2);assert.equal(h.timers.size,0);
  h.env.dispatchEvent(new Event("focus"));assert.equal(h.timers.size,0);
});
test("cleanup cannot rearm an in-flight check",async()=>{
  const h=harness(); let resolve;
  const stop=watchPayment(()=>new Promise(r=>{resolve=r;}),h.env);
  const waiting=h.tick();h.env.dispatchEvent(new Event("focus"));assert.equal(h.timers.size,0);
  stop();resolve(false);await waiting;assert.equal(h.timers.size,0);
});
