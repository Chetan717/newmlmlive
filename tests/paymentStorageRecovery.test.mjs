import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaymentClient } from '../src/services/paymentClientCore.mjs';

const plan = { planId:'plan-test' };
const quote = { mode:'live', plan, price:{ totalPaise:1000 }, couponCode:'', quoteId:'q1' };
const checkout = { ...quote, purchaseId:'p1', orderId:'o1', status:'created' };
const denied = () => { throw new Error('storage blocked'); };

function fixture(storage, response) {
  let user = 'a';
  const calls = [];
  const c = createPaymentClient({
    getUid:() => user, storage, newId:() => 'request1',
    call: async (name, data) => { calls.push(name); return response(name, data); }
  });
  return { c, calls, switchUser:uid => { user = uid; } };
}

test('blocked storage keeps catalog and authenticated recovery usable; paying fails before a new order', async () => {
  let status = 'created';
  const { c, calls, switchUser } = fixture({ keys:denied, getItem:denied, removeItem:denied, setItem:denied },
    name => name === 'paymentCatalog' ? {mode:'live',plans:[plan],pendingCheckout:checkout} : {...checkout,status,retryAllowed:true});
  const catalog = await c.catalog();
  assert.deepEqual(catalog.plans,[plan]);
  c.syncCatalog(catalog);
  assert.equal(c.readPending().purchaseId,'p1');
  assert.equal((await c.check()).purchaseId,'p1');
  await assert.rejects(c.startFresh(quote),/Allow site storage/);
  assert(!calls.includes('paymentCreateOrder'));
  switchUser('b');
  assert.equal(c.readPending(),null);
  switchUser('a');
  status = 'paid';
  assert.equal((await c.verify('p1',{})).status,'paid');
  assert.equal(c.readPending(),null);
});

test('blocked enumeration or write-only failure keeps plans readable and blocks unsaved checkouts', async () => {
  for (const storage of [
    {keys:denied,getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
    {getItem:()=>null,setItem:denied,removeItem:()=>{}},
    {getItem:()=>null,setItem:()=>{},removeItem:()=>{}}
  ]) {
    const {c,calls}=fixture(storage,()=>({mode:'live',plans:[plan]}));
    assert.deepEqual((await c.catalog()).plans,[plan]);
    await assert.rejects(c.startFresh(quote),/Allow site storage/);
    assert.equal(c.readPending(),null);
    assert.deepEqual(calls,['paymentCatalog']);
  }
});

test('storage lost after reservation preserves order for status, prevents entry to the payment gateway', async () => {
  let blocked=false;
  const store=new Map();
  const storage={
    getItem:k=>blocked?denied():store.get(k),
    setItem:(k,v)=>blocked?denied():store.set(k,v),
    removeItem:k=>blocked?denied():store.delete(k)
  };
  const {c,calls}=fixture(storage,name=>{
    if (name==='paymentCreateOrder') { blocked=true; return checkout; }
    return {...checkout,status:'paid'};
  });
  await assert.rejects(c.startFresh(quote),/Allow site storage/);
  assert.equal(c.readPending().purchaseId,'p1');
  assert.equal((await c.check()).status,'paid');
  assert.equal(c.readPending(),null);
  assert.deepEqual(calls,['paymentCreateOrder','paymentStatus']);
});

test('a completed server result cannot resurrect after denied or silently ignored removal', async () => {
  for (const removeItem of [denied, ()=>{}]) {
    const store = new Map();
    const storage = { getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v), removeItem };
    const {c,switchUser}=fixture(storage,()=>({...checkout,status:'paid'}));
    c.remember(checkout);
    assert.equal(c.readPending().purchaseId,'p1');
    assert.equal((await c.statusFor('p1')).status,'paid');
    assert.equal(c.readPending(),null);
    switchUser('b');
    assert.equal(c.readPending(),null);
    c.remember({...checkout,purchaseId:'b-order'});
    assert.equal(c.readPending().purchaseId,'b-order');
    switchUser('a');
    assert.equal(c.readPending(),null);
  }
});
