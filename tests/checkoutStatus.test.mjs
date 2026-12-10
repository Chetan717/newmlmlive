import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutExitNotice, checkoutStatus } from '../src/services/checkoutStatus.mjs';
import { watchPayment } from '../src/services/watchPayment.mjs';

test('unknown provider order, failed attempt, pending payment and verified capture have distinct statuses', () => {
  for (const status of ['awaiting_order', 'creation_unknown', 'creating']) {
    assert.equal(checkoutStatus({status, retryDraft:true}).title, 'Checking checkout creation');
  }
  assert.equal(checkoutStatus({status:'pending', attemptState:'failed'}).title,'Payment attempt failed');
  assert.equal(checkoutStatus({status:'created', retryAllowed:true}).title,'Payment not completed');
  assert.equal(checkoutStatus({status:'pending'}).title,'Payment confirmation pending');
  assert.equal(checkoutStatus({}, {activating:true}).title,'Payment verified');
  assert.match(checkoutExitNotice('cancelled'), /Checkout cancelled/);
});

test('automatic watcher respects the server retry delay including after focus', async () => {
  const env = new EventTarget(), doc = new EventTarget();
  let task, delay;
  Object.assign(env, {document:doc, navigator:{onLine:true},
    setTimeout(fn, ms) { task=fn; delay=ms; return 1; }, clearTimeout() {}});
  const stop = watchPayment(async () => {
    throw Object.assign(Error('rate limit'), {code:'functions/resource-exhausted',details:{retryAfterSeconds:1800}});
  },env,{fast:true});
  await task();
  assert(delay >= 1799000 && delay <= 1800000);
  env.dispatchEvent(new Event('focus'));
  assert(delay >= 1799000 && delay <= 1800000);
  stop();
});
