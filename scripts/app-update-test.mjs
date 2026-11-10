// Tests for GET /api/agent/app-update (api/_lib/appUpdate.js + its wiring in agentApi.js). No network, no real database.   Run: node scripts/app-update-test.mjs
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { appUpdate, isNewer, versionParts, SIGN_SECONDS } from '../api/_lib/appUpdate.js';

let failed = 0;
const test = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { failed += 1; console.log('FAIL', name, '-', e.message); } };

// a minimal stand-in for the supabase client: from('app_releases').select().eq().order().limit().maybeSingle() + storage.createSignedUrl
function fakeDb(rows, { signFails = false, queryFails = false } = {}) {
  const calls = { signed: [] };
  const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, maybeSingle: async () => (queryFails ? { data: null, error: { message: 'db down' } } : { data: rows.find((r) => r.is_latest) || null, error: null }) };
  return {
    calls,
    from: (t) => { assert.equal(t, 'app_releases'); return q; },
    storage: { from: (b) => { assert.equal(b, 'app-releases'); return { createSignedUrl: async (path, secs) => { calls.signed.push([path, secs]); return signFails ? { data: null, error: { message: 'x' } } : { data: { signedUrl: `https://files.example/sign/${path}?token=abc` }, error: null }; } }; } },
  };
}
const row = { version: '1.2.0', file_path: 'installers/YienoStudio-Setup-1.2.0.exe', file_name: 'YienoStudio-Setup-1.2.0.exe', sha256: createHash('sha256').update('x').digest('hex'), size_bytes: 123, changelog: '- faster', min_version: null, is_latest: true };

await test('version compare is numeric', () => {
  assert.deepEqual(versionParts('1.10.2-dev'), [1, 10, 2]);
  assert.ok(isNewer('1.10.0', '1.9.0'));
  assert.ok(isNewer('2.0', '1.9.9'));
  assert.ok(!isNewer('1.0.0', '1.0.0'));
  assert.ok(!isNewer('1.0', '1.0.1'));
});
await test('newer release: version, changelog, sha256 and a short-lived signed URL; the bucket path is never exposed', async () => {
  const db = fakeDb([row]);
  const r = await appUpdate({ current: '1.1.0', db });
  assert.equal(r.status, 200);
  assert.equal(r.body.update_available, true);
  assert.equal(r.body.version, '1.2.0');
  assert.equal(r.body.sha256, row.sha256);
  assert.equal(r.body.expires_in, SIGN_SECONDS);
  assert.ok(r.body.url.startsWith('https://'));
  assert.deepEqual(db.calls.signed, [[row.file_path, SIGN_SECONDS]]);
  assert.ok(!JSON.stringify(r.body).includes('file_path'));
  assert.ok(!('file_path' in r.body));
});
await test('already up to date: no URL is signed', async () => {
  const db = fakeDb([row]);
  const r = await appUpdate({ current: '1.2.0', db });
  assert.equal(r.status, 200);
  assert.equal(r.body.update_available, false);
  assert.equal(r.body.url, undefined);
  assert.equal(db.calls.signed.length, 0);
});
await test('no release yet -> 404; database error -> 503 without details; signing error -> 503', async () => {
  assert.equal((await appUpdate({ db: fakeDb([]) })).status, 404);
  const e = await appUpdate({ db: fakeDb([row], { queryFails: true }) });
  assert.equal(e.status, 503);
  assert.ok(!JSON.stringify(e.body).includes('db down'));
  assert.equal((await appUpdate({ current: '0.1.0', db: fakeDb([row], { signFails: true }) })).status, 503);
});

// ---- through the real entry point: same Bearer auth as every other agent route
const KEY = randomBytes(32).toString('hex');
Object.assign(process.env, { SUPABASE_URL: 'https://fake.supabase.test', SUPABASE_SERVICE_KEY: 'fake', AGENT_API_KEY: KEY, AGENT_USER_ID: '11111111-1111-4111-8111-111111111111' });
const { setSupabaseForTests } = await import('../api/_lib/supabase.js');
setSupabaseForTests(fakeDb([row]));
const handleAgent = (await import('../api/_lib/agentApi.js')).default;
const call = async (headers, query = {}, method = 'GET') => {
  const out = { status: 0, body: null, headers: {} };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; } };
  await handleAgent({ method, headers, query: { agent: 'app-update', ...query }, socket: {} }, res);
  return out;
};
await test('entry point: no key -> 401, wrong method -> 405, right key -> the release', async () => {
  assert.equal((await call({})).status, 401);
  assert.equal((await call({ authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await call({ authorization: `Bearer ${KEY}` }, {}, 'POST')).status, 405);
  const ok = await call({ authorization: `Bearer ${KEY}` }, { current: '1.0.0' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.version, '1.2.0');
  assert.equal(ok.body.update_available, true);
  assert.equal(ok.headers['Cache-Control'], 'no-store');
});

if (failed) { console.log(`${failed} FAILED`); process.exit(1); }
console.log('all app-update tests passed');
process.exit(0);
