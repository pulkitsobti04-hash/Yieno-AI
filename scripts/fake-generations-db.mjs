// In-memory stand-in for the Supabase `generations` table — just the query shapes
// api/_lib/videoJobs.js uses. Shared by the dry-run harness and the dev mock server.
// NO network, NO real database.
export function makeDb() {
  const rows = [];
  let n = 0;
  const get = (r, col) => (col.includes('->>') ? r[col.split('->>')[0]]?.[col.split('->>')[1]] : r[col]);
  function query(table) {
    let mode = 'select', patch = null, filters = [], single = false, headCount = false;
    const q = {
      insert(v) { mode = 'insert'; patch = v; return q; },
      update(v) { mode = 'update'; patch = v; return q; },
      select(_cols, opts) { if (opts?.head) headCount = true; return q; },
      eq(c, v) { filters.push([c, v, 'eq']); return q; },
      neq(c, v) { filters.push([c, v, 'neq']); return q; },
      gte(c, v) { filters.push([c, v, 'gte']); return q; },
      single() { single = true; return q; },
      maybeSingle() { single = true; return q; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      if (mode === 'insert') {
        const row = { id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, status: 'pending', output_url: null, created_at: new Date().toISOString(), ...structuredClone(patch) };
        rows.push(row);
      return { data: single ? { id: row.id } : [{ id: row.id }], error: null };
      }
      const hit = rows.filter((r) => filters.every(([c, v, op = 'eq']) => op === 'neq' ? get(r, c) !== v : op === 'gte' ? String(get(r, c)) >= String(v) : get(r, c) === v));
      if (mode === 'update') { hit.forEach((r) => Object.assign(r, structuredClone(patch))); return { data: hit.map((r) => ({ id: r.id })), error: null }; }
      if (headCount) return { data: null, count: hit.length, error: null };
      return { data: single ? (hit[0] ? structuredClone(hit[0]) : null) : hit.map((r) => structuredClone(r)), error: null };
    }
    return q;
  }
  return { rows, from: query };
}
