import { getFunctions, httpsCallable } from 'firebase/functions';
import { browserSessionPersistence,setPersistence,signInWithCustomToken } from 'firebase/auth';
import { app,auth } from '@firebase-config';
import { clearManualLogoutMarker,isManualLogoutMarked,clearCachedPii,removeUser } from '../utils/authStorage';
import { bindMembershipAccount } from './membershipAccount.mjs';
import { getSessionExpiresAt,isSessionExpired } from "../utils/sessionPolicy";
import { isAppWebView,MEMBERSHIP_WEB_PATH } from './membershipMode.mjs';
import { membershipBridgeError, requestMembershipBrowser, hasMembershipNativeBridge, openMembershipUrl } from './membershipBrowserBridge.mjs';
const call=()=>httpsCallable(getFunctions(app,'asia-south1'),'membershipHandoff',{timeout:15000});
export function canOpenMembership(env=window) {
  return !membershipBridgeError(import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED==='true', env, isAppWebView(env));
}
export async function openMembershipBrowser(stillOpen = () => true) {
  const error = membershipBridgeError(import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED==='true', window, isAppWebView());
  if (error) throw new Error(error);
  const uid=auth.currentUser?.uid;
  if(!uid || isManualLogoutMarked()) throw new Error('Please sign in again.');
  const result = await auth.currentUser.getIdTokenResult();
  if(isSessionExpired(getSessionExpiresAt(result.claims)) || auth.currentUser?.uid!==uid || isManualLogoutMarked()) throw new Error('Please sign in again.');
  if (!stillOpen()) return;
  const issuedAt = Date.now();
  let data;
  try { ({data}=await call()({action:'issue'})); } catch (error) {
    if (error?.code === 'functions/failed-precondition') throw new Error('Secure membership access is disabled on the server.');
    if (error?.code === 'functions/not-found') throw new Error('Membership service is not deployed yet. Please contact support.');
    if (error?.code === 'functions/unauthenticated') throw new Error('Please sign in again.');
    if (error?.code === 'functions/resource-exhausted') throw new Error('Please wait before trying again.');
    throw new Error('Unable to connect to the membership service. Please try again.');
  }
  if(auth.currentUser?.uid!==uid || isManualLogoutMarked()) throw new Error('Your account changed. Please try again.');
  if (!stillOpen()) return;
  if (!data?.uid) throw new Error('Membership service needs the account-switch update. Please contact support.');
  if(data.uid !== uid) throw new Error('Your account changed. Please try again.');
  if(!/^[A-Za-z0-9_-]{43}$/.test(data?.token||'')) throw new Error('Unable to open membership. Please try again.');
  // The fallback must be invoked synchronously by a fresh user gesture.
  const openFromTap = () => {
    if (!stillOpen() || auth.currentUser?.uid !== uid || isManualLogoutMarked() || Date.now() - issuedAt >= 55000)
      throw new Error('Open Access Membership again for a fresh secure link.');
    return openMembershipUrl(window,data.token);
  };
  if (!hasMembershipNativeBridge(window)) return { openFromTap };
  try {
    const launch = await requestMembershipBrowser(window,data.token);
    return launch.acknowledged ? launch : { openFromTap };
  } catch {
    return { openFromTap };
  }
}
// Runs before React/auth routing and after index.html strips the fragment.
export async function completeMembershipHandoff(token) {
  if(isAppWebView() || import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED!=='true' || !/^[A-Za-z0-9_-]{43}$/.test(token||'')) throw new Error('This login link is unavailable.');
  await auth.authStateReady();
  const before=auth.currentUser?.uid||null;
  const {data}=await call()({action:'redeem',token});
  if((auth.currentUser?.uid||null)!==before) throw new Error('Browser account changed. Open a new link.');
  if(!/^mobile_\d{10}$/.test(data?.uid || '') || typeof data?.customToken!=='string')
    throw new Error('Secure account verification is unavailable. Open a new link from the app.');
  // Keep this browser tab bound to the app account even if sign-in fails.
  bindMembershipAccount(data.uid);
  await setPersistence(auth,browserSessionPersistence);
  if((auth.currentUser?.uid||null)!==before) throw new Error('Browser account changed. Open a new link.');
  if(before !== data.uid) { removeUser(); clearCachedPii(); }
  const credential = await signInWithCustomToken(auth,data.customToken);
  if(credential?.user?.uid !== data.uid || auth.currentUser?.uid !== data.uid)
    throw new Error('Browser account changed. Open a new link.');
  clearManualLogoutMarker();
}
export function finishHandoffNavigation(){window.history.replaceState(null,'',MEMBERSHIP_WEB_PATH);}
