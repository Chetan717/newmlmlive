import { getFunctions, httpsCallable } from 'firebase/functions';
import { browserLocalPersistence,setPersistence,signInWithCustomToken } from 'firebase/auth';
import { app,auth } from '@firebase-config';
import { clearManualLogoutMarker,isManualLogoutMarked } from '../utils/authStorage';
import { getSessionExpiresAt,isSessionExpired } from "../utils/sessionPolicy";
import { isAppWebView,MEMBERSHIP_WEB_PATH } from './membershipMode.mjs';
import { membershipBridgeError, requestMembershipBrowser } from './membershipBrowserBridge.mjs';
const call=()=>httpsCallable(getFunctions(app,'asia-south1'),'membershipHandoff');
export function canOpenMembership(env=window) {
  return !membershipBridgeError(import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED==='true', env, isAppWebView(env));
}
export async function openMembershipBrowser() {
  const error = membershipBridgeError(import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED==='true', window, isAppWebView());
  if (error) throw new Error(error);
  const uid=auth.currentUser?.uid;
  if(!uid || isManualLogoutMarked()) throw new Error('Please sign in again.');
  const result = await auth.currentUser.getIdTokenResult();
  if(isSessionExpired(getSessionExpiresAt(result.claims)) || auth.currentUser?.uid!==uid || isManualLogoutMarked()) throw new Error('Please sign in again.');
  let data;
  try { ({data}=await call()({action:'issue'})); } catch (error) {
    if (error?.code === 'functions/failed-precondition') throw new Error('Secure membership access is disabled on the server.');
    if (error?.code === 'functions/not-found') throw new Error('Membership service is not deployed yet. Please contact support.');
    if (error?.code === 'functions/unauthenticated') throw new Error('Please sign in again.');
    if (error?.code === 'functions/resource-exhausted') throw new Error('Please wait before trying again.');
    throw new Error('Unable to connect to the membership service. Please try again.');
  }
  if(auth.currentUser?.uid!==uid || isManualLogoutMarked()) throw new Error('Your account changed. Please try again.');
  if(!/^[A-Za-z0-9_-]{43}$/.test(data?.token||'')) throw new Error('Unable to open membership. Please try again.');
  return await requestMembershipBrowser(window,data.token);
}
// Runs before React/auth routing and after index.html strips the fragment.
export async function completeMembershipHandoff(token) {
  if(isAppWebView() || import.meta.env.VITE_MEMBERSHIP_HANDOFF_ENABLED!=='true' || !/^[A-Za-z0-9_-]{43}$/.test(token||'')) throw new Error('This login link is unavailable.');
  await auth.authStateReady();
  const before=auth.currentUser?.uid||null;
  const {data}=await call()({action:'redeem',token});
  if((auth.currentUser?.uid||null)!==before) throw new Error('Browser account changed. Open a new link.');
  if(data?.reuse && !isManualLogoutMarked()) return;
  if(typeof data?.customToken!=='string') throw new Error('Sign in on the website and try again.');
  // The explicit Access Membership click in the app starts the one-time handoff.
  // Never replace a different signed-in account; the server also enforces this.
  await setPersistence(auth,browserLocalPersistence);
  if((auth.currentUser?.uid||null)!==before) throw new Error('Browser account changed. Open a new link.');
  await signInWithCustomToken(auth,data.customToken);
  clearManualLogoutMarker();
}
export function finishHandoffNavigation(){window.history.replaceState(null,'',MEMBERSHIP_WEB_PATH);}
