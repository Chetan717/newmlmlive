import { isAppWebView } from './membershipMode.mjs';

export const MIN_MEMBERSHIP_BUILD = 53;
export const MEMBERSHIP_UPDATE_URL = 'https://play.google.com/store/apps/details?id=com.mlmbooster.mlmbooster';
export function membershipUpdateRequired(env = globalThis.window) {
  if (!isAppWebView(env)) return false;
  const metadata = env.MLMLIVE_NATIVE_APP;
  // Android versionCode is not an iOS build number. Leave iOS handling unchanged.
  if (metadata?.platform === 'ios') return false;
  const raw = metadata?.buildCode;
  const code = typeof raw === 'number' || (typeof raw === 'string' && /^\d+$/.test(raw)) ? Number(raw) : NaN;
  // An old WebView without metadata cannot safely open the membership handoff.
  return !Number.isSafeInteger(code) || code < MIN_MEMBERSHIP_BUILD;
}
export function openMembershipUpdate(event, env = globalThis.window) {
  if (typeof env?.ReactNativeWebView?.postMessage !== 'function') return;
  // V11+ native bridge supports this exact store action. If metadata is absent,
  // leave the official HTTPS store link enabled instead of assuming support.
  if (env.MLMLIVE_NATIVE_APP?.storeUpdate !== true) return;
  try {
    env.ReactNativeWebView.postMessage(JSON.stringify({type: 'OPEN_APP_UPDATE'}));
    event.preventDefault();
  } catch { /* official store link remains available */ }
}
