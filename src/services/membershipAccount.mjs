// A browser handoff pins this tab to the server-confirmed customer. The pin is
// a denial-only UI guard; Firebase authentication remains the payment authority.
const KEY = "mlmlive.membership.expectedUid.v1";
let expected = null;
function pinnedAccount() {
  if (expected) return expected;
  try { return globalThis.sessionStorage?.getItem(KEY) || null; }
  catch { return null; }
}
export function bindMembershipAccount(uid) {
  if (!/^mobile_\d{10}$/.test(uid)) throw new Error("Invalid membership account.");
  expected = uid;
  // Fail the handoff if the tab cannot preserve the identity through reload.
  globalThis.sessionStorage.setItem(KEY, uid);
  if (globalThis.sessionStorage.getItem(KEY) !== uid) throw new Error("Browser session storage is unavailable.");
}
export function membershipAccountMatches(uid) {
  const pinned = pinnedAccount();
  return !pinned || pinned === uid;
}
export function clearMembershipAccount() {
  try { globalThis.sessionStorage?.removeItem(KEY); } catch { return; }
  expected = null;
}
