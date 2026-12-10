import { paymentNow } from "./paymentClock.mjs";

// Navigation hints only. Never treat URL flags or stored markers as authorization.
export const APP_RETURN_URL = 'expomlm:///';
const BROWSER_KEY = 'mlmlive.membership.browser-return.v24';
const VIDEO_KEY = 'mlmlive.membership.video-return.v24';
const MAX_AGE = 2 * 60 * 60 * 1000;
function put(storage, key, uid, now) {
  if (!uid) return;
  try { storage?.setItem(key, JSON.stringify({ uid, until: now + MAX_AGE })); } catch {}
}
function matches(storage, key, uid, now) {
  if (!uid) return false;
  try { const value = JSON.parse(storage?.getItem(key) || 'null'); return value?.uid === uid && value.until > now; } catch { return false; }
}
function clear(storage, key, uid) {
  try { const value = JSON.parse(storage?.getItem(key) || 'null'); if (value?.uid === uid) storage?.removeItem(key); } catch {}
}
export const markBrowserReturn = (storage, uid, now = Date.now()) => put(storage, BROWSER_KEY, uid, now);
export const hasBrowserReturn = (storage, uid, now = Date.now()) => matches(storage, BROWSER_KEY, uid, now);
export const clearBrowserReturn = (storage, uid) => clear(storage, BROWSER_KEY, uid);
export const markVideoReturn = (storage, uid, now = Date.now()) => put(storage, VIDEO_KEY, uid, now);
export const hasVideoReturn = (storage, uid, now = Date.now()) => matches(storage, VIDEO_KEY, uid, now);
export const clearVideoReturn = (storage, uid) => clear(storage, VIDEO_KEY, uid);
export function isUsableGrant(g, service, now = paymentNow()) {
  if (!g || g.revoked || !(g.startsAtMs <= now && now < g.expiresAtMs)) return false;
  const kind = g.serviceType || 'poster';
  if (service && kind !== service) return false;
  if (kind === 'poster') return g.unlimitedDownloads === true || Number(g.remainingDownloads) > 0;
  if (kind === 'video') return Number(g.remainingCredits) - Number(g.reservedVideoCredits || 0) > 0;
  return false;
}
export function hasActiveService(entitlement, service, now = paymentNow()) {
  if (!entitlement || !Array.isArray(entitlement.grants)) return false;
  return entitlement.grants.some(g => isUsableGrant(g, service === 'premium' ? null : service, now));
}
export function isVerifiedActivePurchase(result, entitlement, now = paymentNow()) {
  return result?.status === 'paid' && result.mode === 'live' && Boolean(result.purchaseId) &&
    entitlement?.mode === 'live' && Array.isArray(entitlement.grants) &&
    entitlement.grants.some(g => g.purchaseId === result.purchaseId && isUsableGrant(g, null, now));
}
export function membershipCheckResult(value, service) {
  if (value && typeof value.active === 'boolean') return value;
  if (!Array.isArray(value?.grants)) throw new Error('Could not verify your membership. Please try again.');
  return { active: hasActiveService(value, service), message: 'You need to activate Premium Service first.' };
}
export function videoMembershipResult(balance) {
  if (!balance || typeof balance.eligible !== 'boolean' || !Number.isFinite(balance.available)) throw new Error('Could not verify your video membership. Please try again.');
  return { active: balance.eligible && balance.available > 0, message: balance.eligible ? 'No video credits available. Please activate a plan with available video credits.' : 'You need to activate Premium Service first.' };
}

// A successful website purchase is eligible whether or not it originated in the app.
// Neither a URL flag nor a storage marker is required or trusted for activation.
export function shouldShowActivationPopup({ uid, candidate, result, ledger, shown }, now = paymentNow()) {
  if (!uid || candidate?.uid !== uid || candidate.purchaseId !== result?.purchaseId ||
      ledger?.entitlementOwner !== uid || !Number.isSafeInteger(ledger.entitlementEpoch) ||
      ledger.entitlementEpoch < candidate.minEpoch ||
      (ledger.entitlement?.uid && ledger.entitlement.uid !== uid) ||
      shown?.has(JSON.stringify([uid, result?.purchaseId]))) return false;
  return isVerifiedActivePurchase(result, ledger.entitlement, now);
}

// Automatic navigation is best-effort on Android; browsers may require a tap.
// Called only after the current account's live grant has been verified.
export function attemptAutomaticAppReturn(env = globalThis.window) {
  if (!env || !/Android/i.test(String(env.navigator?.userAgent || "")) ||
      env.document?.visibilityState === "hidden") return false;
  try { env.location.assign(APP_RETURN_URL); return true; }
  catch { return false; }
}

// Wait for the success sheet to mount and for the browser to return to the foreground
// after UPI. Attempt only once, never loop or override a dismissed popup.
export function scheduleAutomaticAppReturn(env = globalThis.window) {
  if (!env || !/Android/i.test(String(env.navigator?.userAgent || "")) || !env.document) return () => {};
  const doc = env.document;
  let timer = null, finished = false;
  const cleanup = () => {
    finished = true;
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
    doc.removeEventListener("visibilitychange", queue);
    env.removeEventListener("focus", queue);
  };
  function queue() {
    if (finished || timer !== null || doc.visibilityState === "hidden") return;
    timer = env.setTimeout(() => {
      timer = null;
      if (finished || doc.visibilityState === "hidden") return;
      cleanup();
      attemptAutomaticAppReturn(env);
    }, 0);
  }
  doc.addEventListener("visibilitychange", queue);
  env.addEventListener("focus", queue);
  queue();
  return cleanup;
}
