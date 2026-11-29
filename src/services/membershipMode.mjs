// UX/policy separation, not payment authorization. Treat legacy WebViews as app too.
const detected = new WeakSet();
const APP_SESSION_KEY = "mlmlive.webview.detected.v14";
export function isAppWebView(env = globalThis.window) {
  if (!env || typeof env !== "object") return false;
  if (detected.has(env)) return true;
  const ua = String(env.navigator?.userAgent || "");
  // The WebView bridge may arrive after React first renders (Android injection timing).
  // Session storage is local to the WebView and survives same-tab reloads.
  let previous = false;
  try { previous = env.sessionStorage?.getItem(APP_SESSION_KEY) === "1"; } catch {}
  const androidWebView = /Android/i.test(ua) && (/\bwv\b/i.test(ua) || /Version\/4\.0/i.test(ua));
  const app = Boolean(previous || env.ReactNativeWebView || env.MLMLIVE_NATIVE_APP || env.MLMLIVE_NATIVE_PAYMENT || env.MLMLIVE_CONSUMPTION_ONLY || env.MLMLIVE_NATIVE_VIDEO_LINKS || /\bMLMLiveApp\b/i.test(ua) || androidWebView);
  if (app) {
    detected.add(env);
    try { env.sessionStorage?.setItem(APP_SESSION_KEY, "1"); } catch {}
  }
  return app;
}
export function assertBrowserPurchase(env = globalThis.window) {
  if (isAppWebView(env)) throw new Error("Purchases are available on our independent website. Refresh your membership after purchasing.");
}
export function membershipFlag(search, env = globalThis.window) {
  return !isAppWebView(env) && new URLSearchParams(search || "").get("showMembership") === "1";
}
export const MEMBERSHIP_WEB_PATH = "/subscription?showMembership=1";
// Fixed return destination only. Never accept arbitrary URL or credentials.
export function wantsMembership(pathname, search, env = globalThis.window) {
  if (isAppWebView(env)) return false;
  return pathname === "/subscription" || (pathname === "/login" && (membershipFlag(search, env) || new URLSearchParams(search || "").get("returnTo") === "subscription"));
}
export function membershipLoginPath(pathname, search, env = globalThis.window) {
  if (!wantsMembership(pathname, search, env)) return "/login";
  return "/login?returnTo=subscription" + (membershipFlag(search, env) ? "&showMembership=1" : "");
}
export function membershipDestination(search, env = globalThis.window) {
  return wantsMembership("/login", search, env) ? (membershipFlag(search, env) ? MEMBERSHIP_WEB_PATH : "/subscription") : "/";
}

// Resolve at interaction time, never from a possibly stale render snapshot.
export function activateVideoMembership({ showPrompt, navigate }, env = globalThis.window) {
  if (isAppWebView(env)) { showPrompt(); return "membership"; }
  navigate("/subscription");
  return "plans";
}
