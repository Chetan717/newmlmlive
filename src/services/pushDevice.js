import {getFunctions, httpsCallable} from "firebase/functions";
import { app, auth } from "@firebase-config";
import { getUser } from "../utils/authStorage";
import { isAppWebView } from "./membershipMode.mjs";

const KEY = "mlmlive.push.v1";
const WEB = "mlmlive.push.browser";
const VAPID = import.meta.env.VITE_VAPID_KEY;
export const webPushEnabled = () => localStorage.getItem(WEB) === "yes";
export const supportsWebPush = () => !!(VAPID && !isAppWebView() && window.isSecureContext &&
  "Notification" in window && "PushManager" in window && "serviceWorker" in navigator);
let pending = Promise.resolve();
function serialize(work) {
  pending = pending.catch(() => {}).then(work);
  return pending;
}
function read() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
let bridgeCheck, lastAuthRetry = 0;
function checkBridge(user) {
  clearTimeout(bridgeCheck);
  bridgeCheck=setTimeout(async()=>{
    if(auth.currentUser?.uid!==user.uid || window.MLMLIVE_PUSH_DEVICE?.token || !isAppWebView() || !navigator.onLine) return;
    try {
      const key="mlmlive.push.missing.v32";
      if(Number(sessionStorage.getItem(key))>Date.now()-900000) return;
      await call({noBridge:true});
      sessionStorage.setItem(key,String(Date.now()));
    } catch { /* Retry on next session. */ }
  },12000);
}
async function call(data) {
  return httpsCallable(getFunctions(app, "asia-south1"),"syncCustomerPushDevice", { timeout: 40000 })(data);
}
async function unbind(previous) {
  if (!previous?.binding) return;
  const { binding, token, platform } = previous;
  await call({ remove: true, binding, token, platform });
  if (read()?.binding === binding) localStorage.removeItem(KEY);
}
export function releasePushDevice() {
  return serialize(() => unbind(read()));
}
async function browserToken() {
  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  if (!await isSupported()) throw Error("This browser does not support push notifications.");
  const reg = await navigator.serviceWorker.register("/mlmlive-push-sw.js", { scope: "/mlmlive-push/" });
  return getToken(getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: reg });
}
async function signature(user, companyId, deadline) {
  const data = JSON.stringify([user.uid, companyId, deadline, getUser()?.name || "", "firebase-v4", app.options.projectId]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest)).join("-");
}
export function refreshPushDevice(companyId, deadline, force = false) {
  return serialize(async () => {
    const user = auth.currentUser;
    let previous = read();
    if (!user) return unbind(previous);
    clearTimeout(bridgeCheck);
    let device = window.MLMLIVE_PUSH_DEVICE;
    if (!device?.token && isAppWebView()) {
      checkBridge(user);
      return;
    }
    if (!device && !isAppWebView()) {
      if (!supportsWebPush() || !webPushEnabled() || Notification.permission !== "granted") {
        if (previous?.platform === "web") await unbind(previous);
        return;
      }
      if (!force && previous?.platform === "web" && previous.synced > Date.now() - 86400000)
        device = previous;
      else device = { platform: "web", token: await browserToken() };
    }
    if (!device?.token || !crypto.subtle) return;
    const { token, platform } = device;
    const identity = await signature(user, companyId, deadline);
    if (auth.currentUser?.uid !== user.uid) return;
    if (!force && previous?.identity === identity && previous?.token === token &&
        previous.synced > Date.now() - 86400000) return;
    if (previous?.token && previous.token !== token) {
      try { await unbind(previous); }
      catch (err) {
        if (err?.code!=="functions/invalid-argument") throw err;
      }
    }
    if (auth.currentUser?.uid !== user.uid) return;
    const binding = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
    try {
      await call({ token, platform, binding, companyId });
    } catch (err) {
      if (err?.code!=="functions/unauthenticated" || auth.currentUser?.uid!==user.uid || Date.now()-lastAuthRetry<60000) throw err;
      lastAuthRetry = Date.now();
      await user.getIdToken(true);
      if (auth.currentUser?.uid!==user.uid) return;
      await call({ token, platform, binding, companyId });
    }
    const next = { token, platform, binding, identity, synced: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(next));
    if (auth.currentUser?.uid !== user.uid) await unbind(next);
  });
}
export async function toggleWebPush(companyId, deadline) {
  if (webPushEnabled()) {
    await releasePushDevice();
    localStorage.removeItem(WEB);
    return false;
  }
  if (await Notification.requestPermission() !== "granted") throw Error("Allow notifications in browser settings first.");
  localStorage.setItem(WEB, "yes");
  try { await refreshPushDevice(companyId, deadline, true); }
  catch (error) { localStorage.removeItem(WEB); throw error; }
  return true;
}
