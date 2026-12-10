export function newPaymentRequestId() {
  const api = globalThis.crypto;
  if (typeof api?.randomUUID === "function") return api.randomUUID();
  if (typeof api?.getRandomValues === "function") {
    const bytes = api.getRandomValues(new Uint8Array(16));
    return `req_${Array.from(bytes, (v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  throw new Error("Secure checkout is unavailable in this browser. Open MLM LIVE using HTTPS or update your browser.");
}

// The browser keeps recovery IDs, never payment authority or gateway secrets.
export const serviceLabel = (kind = "poster") => ({
  poster: "Poster Design", video: "Video Editing", combo: "Poster + Video Editing",
})[kind] || "Poster Design";
// Reject mismatched frozen quotes before any browser/native gateway opens.
export function matchesCheckout(order, quote) {
  return Boolean(order?.orderId && (order.status === "created" || (order.status === "pending" && order.retryAllowed === true)) &&
    order.plan?.planId === quote?.plan?.planId && order.quoteId === quote?.quoteId &&
    order.mode === quote?.mode && Number.isSafeInteger(quote?.price?.totalPaise) &&
    order.price?.totalPaise === quote.price.totalPaise && order.couponCode === (quote.couponCode || ""));
}
export const isPaid = (result) => result?.status === "paid" && Boolean(result?.purchaseId);
export const terminalPaymentStatus = new Set(["paid", "refunded", "partially_refunded", "disputed", "failed", "expired"]);

// An exception before the payment gateway opens is not evidence of a pending bank payment.
// Preserve the recovery ID; only a server-confirmed order state can clear it.
export function checkoutErrorPresentation(error, gatewayAttempted, recovery, fallback) {
  const code = String(error?.code || "").replace(/^functions\//, "");
  if (!gatewayAttempted) {
    let message = fallback || "Checkout could not be opened. Please try again.";
    if (code === "not-found") message = "We could not find the earlier checkout. No new payment was opened. If money was debited, contact support before paying again.";
    else if (["unavailable", "deadline-exceeded", "internal"].includes(code)) message = "Payment service is temporarily unavailable. No new payment screen was opened. Your earlier payment will update automatically.";
    else if (code === "failed-precondition" && /mode|original payment key/i.test(error?.message || "")) message = "Payment configuration is unavailable. No new payment was opened. Please contact support.";
    return { message, result: null };
  }
  return { message: fallback, result: recovery ? { ...recovery.checkout, plan: recovery.plan, purchaseId: recovery.purchaseId || recovery.checkout?.purchaseId, status: "pending" } : null };
}

export function createPaymentClient({ call, getUid, storage, readSavedStatus, now = Date.now, newId = newPaymentRequestId }) {
  const cache = new Map();
  const inflight = new Map();
  const checks = new Map();
  const modes = new Map();
  const revisions = new Map();
  const scope = () => {
    const uid = getUid();
    if (!uid) throw new Error("Please sign in again to manage your plan.");
    return `${uid}:app`;
  };
  const storageKey = () => `mlmlive.payment.pending.v2:${scope()}:${modes.get(scope()) || "default"}`;
  const assertOwner = (owner) => {
    if (scope() !== owner) throw new Error("Your account changed. Open the subscription page again.");
  };
  // An existing order can still be observed using its authenticated server record.
  // A new payable checkout requires a recovery reference that survives a reload.
  const observedDrafts = new Map();
  let storageAvailable = true;
  function requireCheckoutStorage() {
    if (!storageAvailable) throw new Error("Allow site storage in this browser and reload Plans before paying. You can still view your plans and payment status.");
  }
  function readPending() {
    if (!getUid()) return null;
    const key = storageKey();
    if (storageAvailable) {
      try {
        const value = JSON.parse(storage.getItem(key) || "null");
        if (value) observedDrafts.set(key, value);
        else observedDrafts.delete(key);
        return value;
      } catch { storageAvailable = false; }
    }
    return observedDrafts.get(key) || null;
  }
  function writePending(value, requireDurable = false) {
    const key = storageKey();
    if (storageAvailable) {
      try {
        const raw = JSON.stringify(value);
        storage.setItem(key, raw);
        if (storage.getItem(key) !== raw) storageAvailable = false;
      } catch { storageAvailable = false; }
    }
    if (requireDurable) requireCheckoutStorage();
    observedDrafts.set(key, value);
  }
  function clearPending() {
    const key = storageKey();
    if (storageAvailable) {
      try {
        const previous = storage.getItem(key);
        storage.removeItem(key);
        // A storage adapter can silently ignore removal. Keep using the
        // session view rather than restoring the same completed draft.
        if (previous != null && storage.getItem(key) === previous) storageAvailable = false;
      } catch { storageAvailable = false; }
    }
    observedDrafts.delete(key);
  }
  function checkPayableResult(result) {
    if (result?.orderId && !result.previousCheckout && !terminalPaymentStatus.has(result.status) &&
        (result.status === "created" || result.retryAllowed)) requireCheckoutStorage();
    return result;
  }
  function invalidate() {
    revisions.set(scope(), (revisions.get(scope()) || 0) + 1);
    const prefix = `${scope()}:`;
    for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
  }
  function rememberMode(value) {
    if (["test", "live"].includes(value?.mode)) {
      const key = scope();
      if (modes.get(key) && modes.get(key) !== value.mode) invalidate();
      modes.set(key, value.mode);
      // Carry over a persisted checkout from the company-based release without
      // creating a second provider order. Only this account/mode is considered.
      if (!readPending() && storageAvailable) {
        const prefix = `mlmlive.payment.pending.v1:${getUid()}:`;
        let keys;
        try { keys = storage.keys?.() || []; }
        catch { storageAvailable = false; return value; }
        for (const oldKey of keys) {
          if (!oldKey.startsWith(prefix) || !oldKey.endsWith(`:${value.mode}`)) continue;
          try {
            const old = JSON.parse(storage.getItem(oldKey));
            if (old && (old.purchaseId || old.requestId)) {
              writePending({ ...old, scope: "app" });
              if (storageAvailable) storage.removeItem(oldKey);
              break;
            }
          } catch { /* A corrupt old draft is never payment authority. */ }
        }
      }
    }
    return value;
  }
  function accept(result) {
    if (!result?.purchaseId) throw new Error("Payment confirmation is pending. Your status will update automatically.");
    if (terminalPaymentStatus.has(result.status)) {
      clearPending();
      checks.delete(storageKey());
      invalidate();
    } else {
      writePending({ ...readPending(), purchaseId: result.purchaseId, checkout: result });
    }
    return result;
  }
  async function cached(action, ttl, data = {}, force = false) {
    const owner = scope();
    const revision = revisions.get(owner) || 0;
    const key = `${owner}:${revision}:${action}:${JSON.stringify(data)}`;
    if (!force && cache.get(key)?.until > now()) return cache.get(key).value;
    if (inflight.has(key)) return inflight.get(key);
    const promise = call(action, { ...data }).then((value) => {
      assertOwner(owner);
      if ((revisions.get(owner) || 0) === revision) {
        cache.set(key, { until: now() + ttl, value });
        // Catalog and history already return this account's server-verified ledger.
        if ((action === "paymentCatalog" || action === "paymentHistory") && value.entitlement) {
          cache.set(`${owner}:${revision}:paymentEntitlement:{}`, {
            until: now() + 30000, value: { entitlement: value.entitlement },
          });
        }
      }
      return value;
    }).finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }
  async function create(quote) {
    rememberMode(quote);
    let pending = readPending();
    if (pending && (pending.planId !== quote.plan.planId || pending.quoteId !== quote.quoteId)) {
      throw new Error("An earlier payment is pending. Its status updates automatically.");
    }
    if (!pending) {
      checks.delete(storageKey());
      pending = { planId: quote.plan.planId, couponCode: quote.couponCode || "", quoteId: quote.quoteId, requestId: newId(), plan: quote.plan };
      writePending(pending, true);
    }
    return checkPayableResult(await recover());
  }
  async function recover(closeUnpaid = false) {
    const owner = scope();
    const draftKey = storageKey();
    const pending = readPending();
    if (!pending) return null;
    if (!pending.purchaseId) requireCheckoutStorage();
    const key = `${draftKey}:recover:${pending.purchaseId || pending.requestId}:${closeUnpaid}`;
    if (inflight.has(key)) return inflight.get(key);
    const promise = (async () => {
      const result = pending.purchaseId
        ? await call("paymentStatus", { purchaseId: pending.purchaseId, closeUnpaid })
        : await call("paymentCreateOrder", {
          planId: pending.planId, couponCode: pending.couponCode,
          quoteId: pending.quoteId, requestId: pending.requestId,
        });
      assertOwner(owner);
      if (storageKey() !== draftKey) throw new Error("Payment mode changed. Reopen your plans to see the current checkout.");
      const current = readPending();
      if (!current || (pending.purchaseId ? current.purchaseId !== pending.purchaseId : current.requestId !== pending.requestId))
        throw new Error("Your checkout changed in another tab. Payment confirmation continues automatically.");
      return accept(result);
    })().catch((error) => {
      if (getUid() && scope() === owner && !pending.purchaseId && error?.details?.checkoutNotCreated === true) {
        if (storageKey() === draftKey && readPending()?.requestId === pending.requestId) {
          clearPending();
          invalidate();
          if (error.details.pendingCheckout?.purchaseId) remember(error.details.pendingCheckout);
        }
      }
      throw error;
    }).finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }
  function observeStatus(purchaseId) {
    return statusFor(purchaseId, false, Boolean(readSavedStatus));
  }
  async function statusFor(purchaseId, closeUnpaid = false, passive = false) {
    if (!purchaseId) return null;
    const owner = scope(), draftKey = storageKey();
    const key = `${draftKey}:status:${purchaseId}:${closeUnpaid}:${passive}`;
    if (inflight.has(key)) return inflight.get(key);
    const promise = (async () => {
      const result = passive && !closeUnpaid && readSavedStatus
        ? await readSavedStatus({ purchaseId }) : await call("paymentStatus", { purchaseId, closeUnpaid });
      assertOwner(owner);
      if (storageKey() !== draftKey) throw new Error("Payment mode changed. Refresh your plans.");
      if (result?.purchaseId !== purchaseId) throw new Error("Could not confirm this payment. Please try again.");
      if (readPending()?.purchaseId === purchaseId) return accept(result);
      if (terminalPaymentStatus.has(result.status)) invalidate();
      return result;
    })().finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }
  // The catalog already reads the current checkout lock. Clear only a matching
  // terminal server record, never a different or unresolved payment draft.
  function syncCatalog(value) {
    const local = readPending();
    const latest = value?.latestCheckout;
    if (local?.purchaseId && latest?.purchaseId === local.purchaseId &&
        latest.mode === value.mode && terminalPaymentStatus.has(latest.status)) {
      return accept(latest);
    }
    if ((!local || (!local.purchaseId && local.planId === value.pendingCheckout?.plan?.planId &&
        local.quoteId === value.pendingCheckout?.quoteId)) && value?.pendingCheckout) remember(value.pendingCheckout);
    return null;
  }
  async function closePrevious() {
    // If the original create response was lost, recover exactly that request ID
    // first. Never silently create another provider order while it is unknown.
    const hadPurchase = Boolean(readPending()?.purchaseId);
    let result = await recover(true);
    if (!hadPurchase && result?.status === "created" && result.orderId) result = await recover(true);
    return result;
  }
  async function startFresh(quote) {
    rememberMode(quote);
    const owner = scope(), key = `${storageKey()}:fresh`;
    if (inflight.has(key)) return inflight.get(key);
    const promise = (async () => {
      const draft = readPending();
      if (draft) {
        let prior;
        try {
          // Only an explicit Pay click may replay an ambiguous create request.
          prior = draft.purchaseId ? await statusFor(draft.purchaseId) : await recover(false);
          if (!draft.purchaseId && prior?.orderId && !terminalPaymentStatus.has(prior.status))
            prior = await statusFor(prior.purchaseId);
          assertOwner(owner);
          if (prior?.retryAllowed && matchesCheckout(prior, quote)) return prior;
          // A changed price requires explicit acceptance of a fresh quote.
          if (prior?.retryAllowed && prior.quoteId !== quote.quoteId)
            prior = await statusFor(prior.purchaseId, true);
        } catch (error) {
          assertOwner(owner);
          if (error?.details?.checkoutNotCreated !== true || readPending()) throw error;
          prior = { status: "failed" };
        }
        if (!["failed", "expired"].includes(prior?.status)) return { ...prior, previousCheckout: true };
      }
      try { return await create(quote); }
      catch (error) {
        const other = error?.details?.pendingCheckout;
        if (!other) throw error;
        const current = await statusFor(other.purchaseId);
        return current.retryAllowed && matchesCheckout(current, quote) ? current : { ...current, previousCheckout: true };
      }
    })().then(checkPayableResult).finally(() => inflight.delete(key));
    inflight.set(key, promise);
    return promise;
  }
  function remember(checkout) {
    rememberMode(checkout);
    if (!checkout?.purchaseId || terminalPaymentStatus.has(checkout.status)) return;
    if (readPending()?.purchaseId !== checkout.purchaseId) checks.delete(storageKey());
    writePending({ planId: checkout.plan.planId, plan: checkout.plan, purchaseId: checkout.purchaseId, checkout,
      quoteId: checkout.quoteId, couponCode: checkout.couponCode || "" });
  }
  async function check(minimumInterval = 15000) {
    const key = storageKey();
    const pending = readPending();
    if (!pending) { checks.delete(key); return null; }
    const identity = pending.purchaseId || pending.requestId;
    const previous = checks.get(key);
    if (previous?.identity === identity && (!previous.done || now() - previous.at < minimumInterval)) return previous.promise;
    const entry = { identity, at: now(), done: false, promise: null };
    const owner = scope();
    const lookup = { requestId: pending.requestId };
    entry.promise = (pending.purchaseId ? observeStatus(pending.purchaseId) :
      (readSavedStatus ? readSavedStatus(lookup) : call("paymentStatus", lookup)).then(result => {
        assertOwner(owner);
        if (key !== storageKey() || pending.requestId !== readPending()?.requestId) return null;
        return accept(result);
      }).catch(error => {
        if (String(error.code).replace(/^functions\//, "") !== "not-found") throw error;
        // The reservation may still be in transit. Keep its request ID for the next explicit Pay click.
        return { status: "awaiting_order", plan: pending.plan, retryDraft: true };
      })).finally(() => { entry.done = true; });
    checks.set(key, entry);
    entry.promise.catch(() => { if (checks.get(key) === entry) checks.delete(key); });
    return entry.promise;
  }
  return {
    entitlement: async (force = false) => (await cached("paymentEntitlement", 30000, {}, force)).entitlement,
    refreshEntitlement: async () => {
      invalidate();
      return (await cached("paymentEntitlement", 0, { reconcilePending: true }, true)).entitlement;
    },
    catalog: async (force = false) => rememberMode(await cached("paymentCatalog", 5 * 60000, {}, force)),
    history: async (cursor = null, force = false) => rememberMode(await cached("paymentHistory", 30000, { ...(cursor ? { cursor } : {}) }, force)),
    legacyHistory: (cursor = null) => cached("paymentLegacyHistory", 60000, { ...(cursor ? { cursor } : {}) }),
    quote: async (planId, couponCode = "") => {
      const owner = scope();
      const value = await call("paymentQuote", { planId, couponCode });
      assertOwner(owner);
      return rememberMode(value);
    },
    savedStatusEnabled: Boolean(readSavedStatus),
    create, recover, check, readPending, invalidate, statusFor, observeStatus, syncCatalog,
    receipt: async (purchaseId) => {
      const owner = scope();
      const result = await call("paymentReceipt", { purchaseId });
      assertOwner(owner);
      return result.invoice;
    },
    remember, startFresh, closePrevious,
    verify: async (purchaseId, response) => {
      const owner = scope();
      const draftKey = storageKey();
      // Deliberately select only provider IDs/signature; no client money/identity.
      const result = await call("paymentVerify", {
        purchaseId, razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
      });
      assertOwner(owner);
      if (storageKey() !== draftKey) throw new Error("Payment mode changed. Reopen your plans to see the current checkout.");
      if (readPending()?.purchaseId !== purchaseId) {
        // Payment was still verified on the server. Do not overwrite another
        // tab's recovery record or silently clear a different active checkout.
        invalidate();
        return result;
      }
      return accept(result);
    },
  };
}

// A gateway success callback can precede capture/order API convergence. Retry
// read-only status a bounded number of times; never initiate another checkout.
export async function confirmGatewayPayment({ verify, status, purchaseId, response, wait = ms => new Promise(r => setTimeout(r, ms)), stillCurrent = () => true }) {
  let result = null, error = null;
  try { result = await verify(purchaseId, response); }
  catch (e) {
    if (["permission-denied", "unauthenticated", "invalid-argument"].includes(String(e?.code || "").replace(/^functions\//, ""))) throw e;
    error = e;
  }
  if (terminalPaymentStatus.has(result?.status)) return result;
  for (const delay of [800, 1600, 3200]) {
    if (!stillCurrent()) throw new Error("Payment session changed. Confirmation continues automatically.");
    await wait(delay);
    if (!stillCurrent()) throw new Error("Payment session changed. Confirmation continues automatically.");
    try { result = await status(purchaseId, false); error = null; }
    catch (e) {
      if (["permission-denied", "unauthenticated", "invalid-argument", "not-found"].includes(String(e?.code || "").replace(/^functions\//, ""))) throw e;
      error = e; continue;
    }
    if (terminalPaymentStatus.has(result?.status)) return result;
  }
  if (result) return result;
  throw error || new Error("Payment confirmation is pending and will update automatically.");
}
