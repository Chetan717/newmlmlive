// Bounded fan-out avoids 5 simultaneous queries per team member.
// Revert to individual reads only if compound membership cannot be queried.
export async function countTeamWork(memberIds, collections, read, inRange) {
  const ids = [...new Set(memberIds.filter(Boolean))];
  const result = new Map(ids.map(id => [id, {}]));
  const work = [];
  for (let i = 0; i < ids.length; i += 10) {
    for (const [name, col] of Object.entries(collections)) work.push([name, col, ids.slice(i,i+10)]);
  }
  async function load(name, col, group) {
    let rows;
    try {
      rows = await read(col,group);
    } catch (error) {
      if (group.length > 1 && ["invalid-argument","permission-denied","failed-precondition"].includes(error?.code)) {
        for (const id of group) await load(name,col,[id]);
        return;
      }
      throw error;
    }
    for (const row of rows) {
      if (!group.includes(row.memberId) || !inRange(row)) continue;
      const counts = result.get(row.memberId);
      counts[name] = (counts[name] || 0) + 1;
    }
  }
  let index = 0, stopped = false;
  async function run() {
    while (!stopped && index < work.length) {
      try { await load(...work[index++]); }
      catch (e) { stopped = true; throw e; }
    }
  }
  await Promise.all(Array.from({length: Math.min(work.length,4)},run));
  return result;
}
