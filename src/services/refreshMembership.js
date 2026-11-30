import { auth } from "@firebase-config";
import { payments } from "./paymentService";
import { plansTabVisibility } from "./plansTabVisibility.mjs";
// Deduplicate repeated clicks and foreground events for the same account.
const recent = new Map();
export async function refreshMembership({ fresh = false } = {}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Please sign in to check your membership.");
  const old = recent.get(uid);
  if (old && (old.running || (!fresh && Date.now() - old.at < 15000))) return old.promise;
  const entry = { running: true, at: Date.now(), promise: null };
  entry.promise = Promise.resolve().then(() => fresh ? payments.refreshEntitlement() : payments.entitlement(true)).then(value => {
    if (auth.currentUser?.uid !== uid) throw new Error("Your account changed. Please try again.");
    plansTabVisibility.fromEntitlement(uid, value);
    entry.at = Date.now();
    return value;
  }).catch(error => { if (recent.get(uid) === entry) recent.delete(uid); throw error; }).finally(() => { entry.running = false; });
  recent.set(uid, entry);
  return entry.promise;
}
