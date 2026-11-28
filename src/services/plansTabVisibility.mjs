// UI discovery only. Payment and service authorization remain on the backend.
export const hasPurchasedPlan = (entitlement) => Boolean(
  entitlement?.lastPurchaseId ||
  (Array.isArray(entitlement?.grants) && entitlement.grants.some(g => Boolean(g?.purchaseId)))
);

// Kept in memory for this web session, never in shared/local device storage.
// Multiple mounted Layouts, including the kept-alive Home, share the same check.
export function createPlansTabVisibility() {
  const records = new Map();
  const listeners = new Set();
  const record = (uid) => {
    if (!records.has(uid)) records.set(uid, { known: false, visible: false, revision: 0, pending: null });
    return records.get(uid);
  };
  function publish(uid, visible) {
    if (!uid) return;
    const entry = record(uid);
    entry.revision++;
    entry.known = true;
    entry.visible = visible;
    for (const listener of listeners) listener();
  }
  return {
    visible: uid => Boolean(uid && records.get(uid)?.visible),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    fromEntitlement(uid, entitlement) {
      if (entitlement && Array.isArray(entitlement.grants)) publish(uid, hasPurchasedPlan(entitlement));
    },
    fromPayment(uid, result) {
      if (result?.status === 'paid' && result.purchaseId) publish(uid, true);
    },
    ensure(uid, readEntitlement) {
      if (!uid) return Promise.resolve();
      const entry = record(uid);
      if (entry.known) return Promise.resolve();
      if (entry.pending) return entry.pending;
      const revision = entry.revision;
      const pending = Promise.resolve().then(readEntitlement).then(entitlement => {
        // A newer verified payment or catalog response wins over a slow startup check.
        if (entry.revision === revision && entitlement && Array.isArray(entitlement.grants)) {
          publish(uid, hasPurchasedPlan(entitlement));
        }
      }).catch(() => {
        // Hide on unknown/error; a later route mount or catalog refresh can retry.
      }).finally(() => { if (entry.pending === pending) entry.pending = null; });
      entry.pending = pending;
      return pending;
    },
  };
}
export const plansTabVisibility = createPlansTabVisibility();
