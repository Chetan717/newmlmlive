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
  // Confirm identity on a new browser to prevent login CSRF / accidental account mix-ups.
  await confirmAccount(data.maskedMobile);
  if((auth.currentUser?.uid||null)!==before) throw new Error('Browser account changed. Open a new link.');
  await setPersistence(auth,browserLocalPersistence);
  clearManualLogoutMarker();
  await signInWithCustomToken(auth,data.customToken);
}
function confirmAccount(maskedMobile) {
  return new Promise((resolve,reject)=>{
    const root=document.getElementById('root');
    root.replaceChildren();
    const panel=document.createElement('main');panel.style.cssText='max-width:420px;margin:12vh auto;padding:24px;font:16px system-ui;text-align:center';
    const title=document.createElement('h2');title.textContent='Continue to MLM LIVE';
    const text=document.createElement('p');text.textContent='Confirm your account '+String(maskedMobile||'')+' to continue securely without entering your PIN.';
    const button=document.createElement('button');button.textContent='Continue securely';button.style.cssText='background:#2f80ea;color:#fff;padding:14px 24px;border:0;border-radius:10px;font-weight:bold';
    const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.style.cssText='display:block;margin:16px auto;padding:10px';
    button.onclick=()=>{button.disabled=true;resolve();};cancel.onclick=()=>reject(new Error('Login cancelled. Open a new link or sign in normally.'));
    panel.append(title,text,button,cancel);root.append(panel);
    setTimeout(()=>reject(new Error('Confirmation expired. Open a new link.')),60_000);
  });
}
export function finishHandoffNavigation(){window.history.replaceState(null,'',MEMBERSHIP_WEB_PATH);}
