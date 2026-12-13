// Run a bounded number of independent category reads. A slow type should not
// hold the next type or the already usable rows. Callers merge by catalog order.
export async function loadInWindows(keys, load, publish, active = () => true, size = 4) {
  const failed = [];
  let next = 0;
  async function worker() {
    while (active() && next < keys.length) {
      const key = keys[next++];
      let value;
      try {
        value = await load(key);
      } catch {
        if (active()) failed.push(key);
        continue;
      }
      if (active()) publish([value]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(keys.length, Math.max(1, size)) }, worker));
  return failed;
}

// Firestore reads cannot be cancelled. Ignore late completions and let the user
// retry a failed category explicitly. No automatic network retry is scheduled.
export async function readWithDeadline(read, ms = 12000) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Template request timed out")), ms);
  });
  try {
    return await Promise.race([read(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export function mergeRows(previous, incoming, order) {
  const byType = new Map(previous.map(row => [row.type, row]));
  for (const row of incoming) byType.set(row.type, row);
  return order.filter(type => byType.has(type)).map(type => byType.get(type));
}
