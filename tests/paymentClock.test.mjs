import test from 'node:test';
import assert from 'node:assert/strict';
import { observePaymentTime, paymentNow } from '../src/services/paymentClock.mjs';
import { isVerifiedActivePurchase } from '../src/services/membershipReturn.mjs';
import { canExportPoster, eligiblePlans } from '../src/pages/Subscription/planState.mjs';
import { createPaymentClient } from '../src/services/paymentClientCore.mjs';

test('a cached catalog advances in server time despite clock skew and late responses', async t => {
  let tick = 100;
  const server = 2_000_000_000_000;
  const wallClock = t.mock.method(Date, 'now', () => server - 60_000);
  t.mock.method(globalThis.performance, 'now', () => tick);
  assert.equal(paymentNow(), server - 60_000);
  const result = {status:'paid',mode:'live',purchaseId:'p'};
  const grant = {purchaseId:'p', serviceType:'poster', startsAtMs:server, expiresAtMs:server + 2000, unlimitedDownloads:true};
  const entitlement = {mode:'live',grants:[grant],services:{poster:{status:'active',currentPurchaseId:'p'}}};
  const plans = [{planId:'plan',serviceType:'poster'}];
  const response = {serverTimeMs:server,mode:'live',entitlement,plans};
  let calls = 0;
  const payments = createPaymentClient({
    getUid: () => 'u',
    now: () => tick,
    storage: {getItem:() => null},
    call: async () => { calls++; observePaymentTime(response.serverTimeMs); return response; }
  });
  await payments.catalog();
  assert.equal(isVerifiedActivePurchase(result, entitlement), true);
  assert.deepEqual(eligiblePlans(plans,entitlement),[]);
  assert.equal(await canExportPoster('premium',true,() => payments.entitlement()),true);

  wallClock.mock.mockImplementation(() => server + 86400000);
  tick += 2001;
  await payments.catalog();
  observePaymentTime(server - 80); // Slower earlier response.
  observePaymentTime(server + 50); // Newer stamp, already overtaken in transit.
  observePaymentTime(undefined);
  assert.equal(calls,1);
  assert.equal(paymentNow(),server + 2001);
  assert.equal(isVerifiedActivePurchase(result, entitlement), false);
  assert.deepEqual(eligiblePlans(plans,entitlement),plans);
  assert.equal(await canExportPoster('premium',true,() => payments.entitlement()),false);
});
