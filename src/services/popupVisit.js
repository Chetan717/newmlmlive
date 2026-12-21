// This state belongs to the running app, so a Home remount is still the same visit.
// A new document starts fresh. Warm opens use the existing native AppState signal.
export function createPopupVisit(host, doc = host?.document) {
  let visit = 0;
  const seen = new Map();
  const listeners = new Set();
  const reopen = () => {
    seen.clear();
    visit++;
    for (const notify of listeners) notify();
  };
  const standalone = !host?.ReactNativeWebView && (
    host?.navigator?.standalone === true ||
    host?.matchMedia?.("(display-mode: standalone)")?.matches
  );
  let hidden = doc?.visibilityState === "hidden";
  const visibilityChanged = () => {
    const wasHidden = hidden;
    hidden = doc.visibilityState === "hidden";
    if (wasHidden && doc.visibilityState === "visible") reopen();
  };
  // Browser tab switches and ordinary focus changes are not new app opens.
  if (standalone) doc?.addEventListener("visibilitychange", visibilityChanged);
  else host?.addEventListener("mlmlive-membership-resume", reopen);
  return {
    current: () => visit,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read: (uid) => seen.get(uid) || new Set(),
    dismiss(version, uid, id) {
      if (version !== visit || !uid || !id || seen.get(uid)?.has(id)) return false;
      if (!seen.has(uid)) seen.set(uid, new Set());
      seen.get(uid).add(id);
      return true;
    },
    dispose() {
      listeners.clear();
      doc?.removeEventListener("visibilitychange", visibilityChanged);
      host?.removeEventListener("mlmlive-membership-resume", reopen);
    },
  };
}

export const popupVisit = createPopupVisit(typeof window === "undefined" ? null : window);
if (import.meta.hot) import.meta.hot.dispose(() => popupVisit.dispose());
