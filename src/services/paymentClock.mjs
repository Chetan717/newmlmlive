// Server timestamps come from fresh callable responses. Cached ledger reads keep
// advancing from the last sample, even if the customer changes their phone clock.
const elapsedMs = () => globalThis.performance?.now?.() ?? Date.now();
let serverAtSample = 0;
let elapsedAtSample = 0;

export function observePaymentTime(serverTimeMs) {
  if (!Number.isSafeInteger(serverTimeMs) || serverTimeMs <= serverAtSample) return;
  if (serverAtSample && serverTimeMs < paymentNow()) return;
  serverAtSample = serverTimeMs;
  elapsedAtSample = elapsedMs();
}

export function paymentNow() {
  if (!serverAtSample) return Date.now();
  return serverAtSample + Math.max(0, elapsedMs() - elapsedAtSample);
}
