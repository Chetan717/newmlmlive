import { signOut } from "firebase/auth";
import { auth } from "@firebase-config";
import { deleteAccount } from "./authService";
import { clearCachedPii, getUser, markManualLogout, removeUser } from "../utils/authStorage";
import { clearCompanyScopedStorage } from "../utils/companyStorage";
import { clearPendingCompanySelection } from "../utils/companySelectionStorage";
import { invalidateVerifiedMlmProfileCache } from "../utils/mlmProfileVerification";

// Only a successful server response can start this transition. Nothing in
// browser storage, URL parameters or company-profile deletion can trigger it.
let pendingExit = null;
let submitting = false;

export async function confirmAccountDeletion(uid, pin) {
  if (submitting || pendingExit) return false;
  const user = getUser();
  const mobile = String(user?.mobileNo || "");
  if (!uid || user?.uid !== uid || uid !== "mobile_" + mobile || !/^\d{10}$/.test(mobile)) {
    throw new Error("Account changed");
  }
  if (!/^\d{4}$/.test(pin)) throw new Error("Invalid PIN");

  submitting = true;
  try {
    const result = await deleteAccount(mobile, pin);
    if (result?.status !== "ok") throw new Error("Deletion unconfirmed");
    clearPendingCompanySelection(uid);
    // A response from an old tab/session must never sign out another account.
    if (auth.currentUser && auth.currentUser.uid !== uid) return false;
    pendingExit = { uid, signOutPromise: null };
    return true;
  } finally {
    submitting = false;
  }
}

export function getDeletedAccountExit() {
  return pendingExit;
}

// Sign out only after leaving the company-protected page. Clearing its React
// selection first would send a still-signed-in customer to Select Company.
export function finishDeletedAccountExit(exit) {
  if (!exit || pendingExit !== exit) return Promise.resolve();
  if (!exit.signOutPromise) {
    exit.signOutPromise = (async () => {
      if (auth.currentUser && auth.currentUser.uid !== exit.uid) return;
      markManualLogout();
      invalidateVerifiedMlmProfileCache();
      clearCachedPii();
      removeUser();
      try { clearCompanyScopedStorage(); } catch { /* Restricted WebView storage. */ }
      if (auth.currentUser?.uid === exit.uid) await signOut(auth);
    })().then(() => {
      if (pendingExit === exit) pendingExit = null;
    }).catch(error => {
      exit.signOutPromise = null;
      throw error;
    });
  }
  return exit.signOutPromise;
}
