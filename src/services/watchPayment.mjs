// At most one request at a time. Resume after UPI/background or a lost connection.
export function watchPayment(check, env = window) {
  const delays = [5000, 12000, 30000, 60000, 120000, 300000];
  const doc = env.document;
  let timer, active = true, running = false, step = 0, last = -Infinity;
  const schedule = delay => {
    env.clearTimeout(timer);
    if (active) timer = env.setTimeout(run, delay);
  };
  async function run() {
    if (!active || running || doc.visibilityState === "hidden" || env.navigator?.onLine === false) return;
    running = true;
    last = Date.now();
    try { if (await check()) { stop(); return; } }
    catch { /* A transient outage does not change a payment's outcome. */ }
    finally { running = false; }
    schedule(delays[Math.min(++step, delays.length - 1)]);
  }
  function resume() {
    if (!running && active && doc.visibilityState !== "hidden") schedule(Math.max(0, 5000 - (Date.now() - last)));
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
  schedule(delays[0]);
  return stop;
}
