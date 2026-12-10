// At most one request at a time. Resume after UPI/background or a lost connection.
export function watchPayment(check, env = window, { fast = false, initialDelay } = {}) {
  // Fast first two minutes, then bounded backoff to protect production quotas.
  const delays = fast ? [0, 5000, 5000, 8000, 8000, 10000, 15000, 20000, 30000, 60000, 120000, 300000] : [5000, 12000, 30000, 60000, 120000, 300000];
  const doc = env.document;
  let timer, active = true, running = false, step = 0, last = -Infinity, blockedUntil = 0;
  const schedule = delay => {
    env.clearTimeout(timer);
    if (active) timer = env.setTimeout(run, delay);
  };
  async function run() {
    if (!active || running || doc.visibilityState === "hidden" || env.navigator?.onLine === false) return;
    running = true;
    last = Date.now();
    try { if (await check()) { stop(); return; } }
    catch (error) {
      // Rate-limit responses should not cause a burst of retries.
      if (String(error?.code || "").replace(/^functions\//, "") === "resource-exhausted") {
        step = delays.length - 1;
        const seconds = Number(error?.details?.retryAfterSeconds);
        const wait = Number.isFinite(seconds) && seconds > 0
          ? Math.min(86400000, Math.ceil(seconds * 1000)) : 300000;
        blockedUntil = Date.now() + wait;
      }
    }
    finally { running = false; }
    schedule(Math.max(delays[Math.min(++step, delays.length - 1)], blockedUntil - Date.now()));
  }
  function resume() {
    if (!running && active && doc.visibilityState !== "hidden" && env.navigator?.onLine !== false) schedule(Math.max(0, 5000 - (Date.now() - last), blockedUntil - Date.now()));
  }
  function stop() {
    active = false;
    env.clearTimeout(timer);
    doc.removeEventListener("visibilitychange", resume);
    env.removeEventListener("online", resume);
    env.removeEventListener("focus", resume);
  }
  doc.addEventListener("visibilitychange", resume);
  env.addEventListener("online", resume);
  env.addEventListener("focus", resume);
  schedule(initialDelay ?? delays[0]);
  return stop;
}
