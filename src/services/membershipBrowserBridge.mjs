// The native bridge sends an acknowledgement only after asking the OS to open
// the fixed membership URL. Never expose the handoff token in UI or events.
export function membershipBridgeError(enabled, env, appWebView) {
  if (!enabled) return 'Membership browser access is disabled by the website configuration.';
  if (!appWebView) return 'Open this action inside the MLM LIVE app.';
  if (env.MLMLIVE_MEMBERSHIP_HANDOFF !== true || typeof env.ReactNativeWebView?.postMessage !== 'function') return 'This installed app does not support opening membership in your browser. Browser handoff requires the V17 or newer app bridge.';
  return '';
}
// Wait only on an explicit tap. No network request or token issuance occurs
// until the installed app has advertised its existing handoff capability.
export async function waitForMembershipBridge(enabled, env, detectApp, timeoutMs = 2000, intervalMs = 50) {
  if (!enabled) throw new Error(membershipBridgeError(false, env, false));
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const error = membershipBridgeError(true, env, detectApp(env));
    if (!error) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error(error);
    await new Promise(resolve => setTimeout(resolve, Math.min(intervalMs, remaining)));
  }
}
export function requestMembershipBrowser(env, token, timeoutMs = 15000) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token || '')) return Promise.reject(new Error('Unable to generate a secure login. Please try again.'));
  if (env.MLMLIVE_MEMBERSHIP_HANDOFF !== true || typeof env.ReactNativeWebView?.postMessage !== 'function') return Promise.reject(new Error('Browser handoff is not available in this installed app.'));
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
