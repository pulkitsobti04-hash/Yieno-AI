// In-memory stand-in for the Supabase client, covering exactly the query shapes the Agent API and the handlers it reuses
// use: tables (with a unique-key error like Postgres), the credit/quota/rate-limit RPCs, and storage. NO network, NO real database.
// Used by scripts/agent-api-test.mjs.
import { randomUUID } from 'node:crypto';

export function makeFakeSupabase({ publicUrl = 'https://fake.supabase.test' } = {}) {
  const tables = {};
  const files = new Map();                 // "bucket/path" -> Buffer
  const rate = new Map();                  // key -> { window, hits }
  const rpcCalls = [];
  let serial = 0;
  const UNIQUE = { agent_idempotency: 'idempotency_key' };
  const T = (name) => (tables[name] ||= []);
  const col = (r, c) => (c.includes('->>') ? r[c.split('->>')[0]]?.[c.split('->>')[1]] : r[c]);
  const matches = (r, filters) => filters.every(([c, v, op]) => {
    const x = col(r, c);
    if (op === 'neq') return x !== v;
    if (op === 'gte') return String(x) >= String(v);
    if (op === 'lte') return String(x) <= String(v);
    if (op === 'in') return v.includes(x);
    return x === v;
  });

  function from(name) {
    let mode = 'select', payload = null, single = false, head = false, order = null, lim = null;
    const filters = [];
    const q = {
      insert(v) { mode = 'insert'; payload = v; return q; },
      update(v) { mode = 'update'; payload = v; return q; },
      delete() { mode = 'delete'; return q; },
      select(_cols, opts) { if (opts?.head) head = true; return q; },
      eq(c, v) { filters.push([c, v, 'eq']); return q; },
      neq(c, v) { filters.push([c, v, 'neq']); return q; },
      gte(c, v) { filters.push([c, v, 'gte']); return q; },
      lte(c, v) { filters.push([c, v, 'lte']); return q; },
      in(c, v) { filters.push([c, v, 'in']); return q; },
      order(c, o = {}) { order = [c, o.ascending !== false]; return q; },
      limit(n) { lim = n; return q; },
      single() { single = true; return q; },
      maybeSingle() { single = true; return q; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      const rows = T(name);
      if (mode === 'insert') {
        const list = (Array.isArray(payload) ? payload : [payload]).map((v) => structuredClone(v));
        const out = [];
        for (const v of list) {
          const uk = UNIQUE[name];
          if (uk && rows.some((r) => r[uk] === v[uk])) return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint (${uk})` } };
          const row = { created_at: new Date().toISOString(), ...v };
          if (name === 'generations') Object.assign(row, { id: randomUUID(), status: 'pending', output_url: null, ...v });
          if (name === 'agent_calls') row.id = ++serial;
          rows.push(row);
          out.push(row);
        }
        return { data: single ? structuredClone(out[0]) : structuredClone(out), error: null };
      }
      let hit = rows.filter((r) => matches(r, filters));
      if (mode === 'update') { hit.forEach((r) => Object.assign(r, structuredClone(payload))); return { data: hit.map((r) => ({ id: r.id })), error: null }; }
      if (mode === 'delete') { tables[name] = rows.filter((r) => !hit.includes(r)); return { data: hit.map((r) => ({ id: r.id })), error: null }; }
      if (order) hit = [...hit].sort((a, b) => (a[order[0]] < b[order[0]] ? -1 : 1) * (order[1] ? 1 : -1));
      if (lim) hit = hit.slice(0, lim);
      if (head) return { data: null, count: hit.length, error: null };
      return { data: single ? (hit[0] ? structuredClone(hit[0]) : null) : hit.map((r) => structuredClone(r)), error: null };
    }
    return q;
  }

  async function rpc(name, args) {
    rpcCalls.push({ name, args });
    const users = T('users');
    if (name === 'deduct_credits') {
      const u = users.find((x) => x.id === args.p_user_id);
      if (!u || u.image_credits_daily < args.p_cost) return { data: false, error: null };
      u.image_credits_daily -= args.p_cost;
      T('transactions').push({ user_id: u.id, kind: 'debit', amount: args.p_cost, action: args.p_action });
      return { data: true, error: null };
    }
    if (name === 'refund_credits' || name === 'add_credits') {
      const u = users.find((x) => x.id === args.p_user_id);
      if (u) u.image_credits_daily += args.p_amount;
      T('transactions').push({ user_id: args.p_user_id, kind: name === 'refund_credits' ? 'refund' : 'grant', amount: args.p_amount });
      return { data: null, error: null };
    }
    if (name === 'rate_limit_hit') {
      const window = Math.floor(Date.now() / 1000 / args.p_window_seconds);
      const cur = rate.get(args.p_key);
      const hits = cur && cur.window === window ? cur.hits + 1 : 1;
      rate.set(args.p_key, { window, hits });
      return { data: hits <= args.p_max, error: null };
    }
    if (name === 'reserve_daily_quota') return { data: true, error: null };
    if (name === 'release_daily_quota') return { data: null, error: null };
    return { data: null, error: { message: `fake rpc: unknown function ${name}` } };
  }

  const storage = {
    from(bucket) {
      return {
        async upload(path, buf) {
          const k = `${bucket}/${path}`;
          if (files.has(k)) return { data: null, error: { message: 'The resource already exists' } };
          files.set(k, Buffer.from(buf));
          return { data: { path }, error: null };
        },
        getPublicUrl(path) { return { data: { publicUrl: `${publicUrl}/storage/v1/object/public/${bucket}/${path}` } }; },
        async download(path) {
          const b = files.get(`${bucket}/${path}`);
          return b ? { data: new Blob([b]), error: null } : { data: null, error: { message: 'Object not found' } };
        },
        async remove(paths) { paths.forEach((p) => files.delete(`${bucket}/${p}`)); return { data: null, error: null }; },
      };
    },
  };

  return {
    from, rpc, storage, tables, files, rpcCalls,
    seedUser(id, stars, plan = 'free') { T('users').push({ id, image_credits_daily: stars, plan }); },
    balance(id) { return T('users').find((u) => u.id === id)?.image_credits_daily; },
    resetRate() { rate.clear(); },
    seedFile(bucket, path, buf) { files.set(`${bucket}/${path}`, Buffer.from(buf)); },
  };
}
