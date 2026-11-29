// The native bridge sends an acknowledgement only after asking the OS to open
// the fixed membership URL. Never expose the handoff token in UI or events.
const MEMBERSHIP_BROWSER_ORIGIN = 'https://app.mlmlive.in';
const validToken = token => /^[A-Za-z0-9_-]{43}$/.test(token || '');
export function buildMembershipBrowserUrl(token) {
  if (!validToken(token)) throw new Error('Unable to generate a secure login. Please try again.');
  return `${MEMBERSHIP_BROWSER_ORIGIN}/auth/continue?showMembership=1#token=${encodeURIComponent(token)}`;
}
export function hasMembershipNativeBridge(env) {
  return env.MLMLIVE_MEMBERSHIP_HANDOFF === true && typeof env.ReactNativeWebView?.postMessage === 'function';
}
export function membershipBridgeError(enabled, env, appWebView) {
  if (!enabled) return 'Membership browser access is disabled by the website configuration.';
  if (!appWebView) return 'Open this action inside the MLM LIVE app.';
  return '';
}
// A new window is a request to the WebView host, not a guaranteed OS launch.
// Do not navigate the current WebView or weaken the native allowlist.
export function openMembershipUrl(env, token) {
  const url = buildMembershipBrowserUrl(token);
  if (typeof env.open !== 'function') throw new Error('Browser opening is unavailable in this app.');
  try { env.open(url, '_blank', 'noopener,noreferrer'); }
  catch { throw new Error('Unable to open your browser. Please try again.'); }
  return { acknowledged: false };
}
export function requestMembershipBrowser(env, token, timeoutMs = 15000) {
  if (!validToken(token)) return Promise.reject(new Error('Unable to generate a secure login. Please try again.'));
  if (!hasMembershipNativeBridge(env)) {
    try { return Promise.resolve(openMembershipUrl(env, token)); }
    catch (error) { return Promise.reject(error); }
  }
  // V17 native bridge already supports opening the fixed URL. V18 adds ACK.
  if (env.MLMLIVE_MEMBERSHIP_HANDOFF_ACK !== true) {
    env.ReactNativeWebView.postMessage(JSON.stringify({type:'OPEN_MEMBERSHIP_BROWSER', token}));
    return Promise.resolve({ acknowledged: false });
  }
  const requestId = env.crypto.randomUUID ? env.crypto.randomUUID() : Array.from(env.crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2,'0')).join('');
  return new Promise((resolve, reject) => {
    const eventName = 'mlmlive-membership-browser-result';
    let timer;
    const cleanup = () => { clearTimeout(timer); env.removeEventListener(eventName, onResult); };
    const onResult = event => {
      if (event.detail?.requestId !== requestId) return;
      cleanup();
      if (event.detail.ok === true) resolve({ acknowledged: true });
      else reject(new Error('Unable to open your browser. Please try again.'));
    };
    env.addEventListener(eventName, onResult);
    timer = setTimeout(() => { cleanup(); reject(new Error('No response from the app. Reopen or update MLM LIVE and try again.')); }, timeoutMs);
    try { env.ReactNativeWebView.postMessage(JSON.stringify({type:'OPEN_MEMBERSHIP_BROWSER', token, requestId})); }
    catch { cleanup(); reject(new Error('Unable to contact the app. Please try again.')); }
  });
}
