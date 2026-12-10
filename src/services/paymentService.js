import { membershipAccountMatches } from "./membershipAccount.mjs";
import { observePaymentTime } from "./paymentClock.mjs";
import { assertBrowserPurchase } from "./membershipMode.mjs";
import { getFunctions, httpsCallable } from "firebase/functions";
import { app, auth } from "@firebase-config";
import { createPaymentClient } from "./paymentClientCore.mjs";

import { customerServiceRead } from "./customerServiceRead";

const functions = getFunctions(app, "asia-south1");
const callables = new Map();
export const payments = createPaymentClient({
  getUid: () => membershipAccountMatches(auth.currentUser?.uid) ? auth.currentUser?.uid : null,
  readSavedStatus: import.meta.env.VITE_SAVED_PAYMENT_STATUS === "true"
    ? data => customerServiceRead("savedPaymentStatus", data) : undefined,
  storage: {
    keys: () => Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)),
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
    removeItem: (key) => window.localStorage.removeItem(key),
  },
  call: async (name, data) => {
    if (["paymentQuote", "paymentCreateOrder", "paymentVerify"].includes(name)) assertBrowserPurchase();
    if (!membershipAccountMatches(auth.currentUser?.uid)) throw new Error("Your browser account changed. Open Access Membership again from the app.");
    if (!auth.currentUser) throw new Error("Please sign in again to manage your plan.");
    if (!callables.has(name)) callables.set(name, httpsCallable(functions, name, { timeout: 65000 }));
    const result = (await callables.get(name)(data)).data;
    observePaymentTime(result?.serverTimeMs);
    return result;
  },
});

export function paymentMessage(error) {
  const code = String(error?.code || "").replace("functions/", "");
  if (["unavailable", "deadline-exceeded", "internal"].includes(code))
    return "Confirmation is pending. Your payment status will update automatically.";
  if (code === "unauthenticated") return "Your session has expired. Please sign in again.";
  if (code === "resource-exhausted") {
    if (/Contact support|support-assisted|pending payment history/i.test(error?.message || "")) return error.message;
    const seconds = error?.details?.retryAfterSeconds;
    if (Number.isFinite(seconds) && seconds > 0) {
      const minutes = Math.ceil(seconds / 60);
      return `Too many requests. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
    }
    return "Too many requests. Please try again later.";
  }
  return error?.message?.replace(/^Firebase:\s*/i, "") || "Unable to confirm payment. Your payment status will update when the connection returns.";
}
