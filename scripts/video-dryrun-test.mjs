// Dry-run harness for api/_lib/videoJobs.js. NO network, NO real database:
// FAL_DRY_RUN=1 is forced, the generations table is an in-memory fake, and
// credits are a fake ledger. Run: node scripts/video-dryrun-test.mjs
process.env.FAL_DRY_RUN = '1';
process.env.VIDEO_MUSIC_ENABLED = '1'; // harness exercises the (hidden) music path too
// Belt and braces: any real HTTP call from this process is a bug — fail loudly.
globalThis.fetch = () => { throw new Error('REAL NETWORK CALL ATTEMPTED IN DRY-RUN HARNESS'); };

const { startVideo, settleVideo, JOB_COLUMNS } = await import('../api/_lib/videoJobs.js');
const falai = await import('../api/_lib/falai.js');
const { VIDEO_MODELS, videoCreditBreakdown } = await import('../api/_lib/credits.js');

import { makeDb } from './fake-generations-db.mjs';

function makeDeps(over = {}) {
  const db = makeDb();
  const ledger = { balance: 100, refunds: [], deductions: [] };
  const calls = { video: 0, sound: 0, music: 0, merge: 0 };
  const deps = {
    db,
    deduct: async (_u, amount, action) => {
      if (ledger.balance < amount) return { success: false, amount };
      ledger.balance -= amount; ledger.deductions.push({ amount, action });
      return { success: true, amount };
    },
    refund: async (_u, amount) => { ledger.balance += amount; ledger.refunds.push(amount); },
    startVideo: async (e, i) => { calls.video++; return falai.startVideoJob(e, i); },
    startSound: async (a) => { calls.sound++; return falai.startSoundEffectsJob(a); },
    startMusic: async (a) => { calls.music++; return falai.startMiniMaxMusic(a); },
    startMerge: async (a) => { calls.merge++; return falai.startMergeAudioVideo(a); },
    checkVideo: falai.checkFalVideoJob,
    checkAudio: falai.checkFalAudioJob,
    cancel: async () => {},
    rehost: async (u) => u,
    now: () => Date.now(),
    log: () => {},
    info: (l) => infoLines.push(l),
    ...over,
  };
  return { deps, db, ledger, calls };
}

const results = [];
const infoLines = [];
function check(name, ok, detail = '') { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); }
const U = 'user-1';
const base = { userId: U, prompt: 'a cloud drifting over mountains at sunrise', aspectRatio: '16:9' };

async function runToEnd(row, deps, max = 8) {
  let r;
  for (let i = 0; i < max; i++) {
    r = await settleVideo(row, deps);
    if (r.status !== 'pending') return r;
    row = (await deps.db.from('generations').select(JOB_COLUMNS).eq('id', row.id).maybeSingle()).data;
  }
  return r;
}
const fetchRow = async (deps, id) => (await deps.db.from('generations').select(JOB_COLUMNS).eq('id', id).maybeSingle()).data;

console.log('\n=== credit map ===');
for (const id of Object.keys(VIDEO_MODELS)) {
  const m = VIDEO_MODELS[id];
  console.log(`${id.padEnd(17)} ${m.audioMode.padEnd(13)} ${m.duration}s ${m.resolution.padEnd(5)} no-audio=${videoCreditBreakdown(id, false).total}  with-audio=${videoCreditBreakdown(id, true).total}` +
    (m.audioMode === 'sound-feature' ? `  (music: ${videoCreditBreakdown(id, true, 'music').total})` : ''));
}

console.log('\n=== 1. Kling (toggle) with audio ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'kling-3-standard', withAudio: true }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('kling+audio: complete, audio=included, 18 credits, 1 fal call', s.ok && r.status === 'complete' && r.audio === 'included' && ledger.deductions[0].amount === 18 && calls.video === 1 && calls.sound === 0);
}

console.log('\n=== 2. Seedance 2.0 (always) without audio ===');
{
  const { deps, ledger } = makeDeps();
  const s = await startVideo({ ...base, model: 'seedance-2', withAudio: false }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('seedance no-audio: complete, muted player, same 40 credits', r.status === 'complete' && r.muted === true && r.audio === 'included' && ledger.deductions[0].amount === 40);
}

console.log('\n=== 3. Wan 3.0 (sound-feature) + Sound Effects ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'effects', soundPrompt: 'soft wind over mountains' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('wan+effects: video→sound→merge→complete, audio=added, 8 credits', r.status === 'complete' && r.audio === 'added' && ledger.deductions[0].amount === 8 && calls.video === 1 && calls.sound === 1 && calls.merge === 1 && ledger.refunds.length === 0);
}

console.log('\n=== 4. MiniMax H3 + Music ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'minimax-h3', withAudio: true, soundType: 'music', soundPrompt: 'calm ambient pads' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('minimax+music: audio=added, 9 credits, music submitted not SFX', r.audio === 'added' && ledger.deductions[0].amount === 9 && calls.music === 1 && calls.sound === 0);
}

console.log('\n=== 5. Sound-feature model WITHOUT audio ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: false }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('wan no-audio: 7 credits, no sound/merge calls, audio=none', r.audio === 'none' && ledger.deductions[0].amount === 7 && calls.sound === 0 && calls.merge === 0);
}

console.log('\n=== 6. Sound step fails → silent video delivered, only sound credits refunded ===');
{
  const { deps, ledger } = makeDeps({ startSound: async () => { throw new Error('boom'); } });
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'effects' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('sound fail: complete, audio=failed + audioError, refund exactly 1', r.status === 'complete' && r.audio === 'failed' && !!r.audioError && ledger.refunds.length === 1 && ledger.refunds[0] === 1);
}

console.log('\n=== 7. Merge step fails → silent video delivered, only sound credits refunded ===');
{
  let first = true;
  const { deps, ledger } = makeDeps({
    checkVideo: async (h) => { const r = await falai.checkFalVideoJob(h); if (!first || !h.requestId) return r; return r; },
    startMerge: async () => { throw new Error('merge boom'); },
  });
  const s = await startVideo({ ...base, model: 'minimax-h3', withAudio: true, soundType: 'music' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('merge fail: complete, audio=failed, refund exactly 2', r.status === 'complete' && r.audio === 'failed' && ledger.refunds.length === 1 && ledger.refunds[0] === 2);
}

console.log('\n=== 8. Video step fails → failed + FULL refund ===');
{
  const { deps, ledger } = makeDeps({ checkVideo: async () => ({ state: 'failed', error: new Error('model crashed') }) });
  const s = await startVideo({ ...base, model: 'kling-3-standard', withAudio: true }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('video fail: status failed, full 18 refunded, balance restored', r.status === 'failed' && ledger.refunds[0] === 18 && ledger.balance === 100);
  const r2 = await settleVideo(await fetchRow(deps, s.generationId), deps);
  check('settling a failed job again does not refund twice', r2.status === 'failed' && ledger.refunds.length === 1);
}

console.log('\n=== 9. fal submit fails on start → full refund, row failed ===');
{
  const { deps, ledger, db } = makeDeps({ startVideo: async () => { throw new Error('fal 500'); } });
  const s = await startVideo({ ...base, model: 'seedance-2-5' }, deps);
  check('submit fail: 502, 70 deducted then 70 refunded, row failed', !s.ok && s.httpStatus === 502 && ledger.refunds[0] === 70 && ledger.balance === 100 && db.rows[0].status === 'failed');
}

console.log('\n=== 10. Not enough credits → no fal call, row failed ===');
{
  const { deps, ledger, calls, db } = makeDeps();
  ledger.balance = 5;
  const s = await startVideo({ ...base, model: 'kling-3-standard' }, deps);
  check('402, nothing charged, 0 fal calls, row failed', !s.ok && s.httpStatus === 402 && calls.video === 0 && ledger.balance === 5 && db.rows[0].status === 'failed');
}

console.log('\n=== 11. Two polls race at the video→sound hand-off ===');
{
  const { deps, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'effects' }, deps);
  const rowA = await fetchRow(deps, s.generationId);
  const rowB = await fetchRow(deps, s.generationId);
  await Promise.all([settleVideo(rowA, deps), settleVideo(rowB, deps)]);
  check('exactly one sound submit despite two concurrent polls', calls.sound === 1, `sound calls = ${calls.sound}`);
}

console.log('\n=== 12. Orphan: deduct ok but never reached fal; swept when stale ===');
{
  const { deps, ledger, db } = makeDeps();
  const s = await startVideo({ ...base, model: 'kling-3-standard' }, deps);
  const row = await fetchRow(deps, s.generationId);
  db.rows[0].provider_job.handle = null; db.rows[0].provider_job.stage = 'starting';
  const r = await settleVideo({ ...row, provider_job: db.rows[0].provider_job }, { ...deps, now: () => Date.now() + 25 * 60 * 1000 });
  check('stale handle-less job: failed + full refund', r.status === 'failed' && ledger.refunds[0] === 12);
}

console.log('\n=== 13. Invalid input ===');
{
  const { deps, calls } = makeDeps();
  const a = await startVideo({ ...base, model: 'nope' }, deps);
  const b = await startVideo({ ...base, model: 'wan-3', aspectRatio: '5:4' }, deps);
  const c = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'voiceover' }, deps);
  check('unknown model / ratio / sound type → 400, no row, no fal call', !a.ok && !b.ok && !c.ok && a.httpStatus === 400 && b.httpStatus === 400 && c.httpStatus === 400 && calls.video === 0);
}

console.log('\n=== 14. Real fal path is blocked under the flag ===');
{
  let threw = false;
  try { await falai.generateElevenLabsSoundEffects({ text: 'x', durationSeconds: 3 }); } catch (e) { threw = /FAL_DRY_RUN/.test(e.message); }
  check('legacy blocking helper refuses a dry handle (no network)', threw);
}

console.log('\n=== 15. Music flag off → rejected ===');
{
  process.env.VIDEO_MUSIC_ENABLED = '0';
  const { deps, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'music' }, deps);
  check('music disabled: 400, no row charged, no fal call', !s.ok && s.httpStatus === 400 && calls.video === 0);
  process.env.VIDEO_MUSIC_ENABLED = '1';
}

console.log('\n=== 16. request_id logged right after each submit ===');
check('video/sound/merge submits each logged with request_id + job + model', infoLines.some((l) => /step=video/.test(l)) && infoLines.some((l) => /step=sound/.test(l)) && infoLines.some((l) => /step=merge/.test(l)), infoLines[0]);

console.log('\n=== 17. Per-model kill switch (VIDEO_DISABLED_MODELS) ===');
{
  process.env.VIDEO_DISABLED_MODELS = 'veo-3-1, seedance-2-5';
  const { deps, calls, ledger, db } = makeDeps();
  const a = await startVideo({ ...base, model: 'veo-3-1' }, deps);
  const b = await startVideo({ ...base, model: 'seedance-2-5' }, deps);
  const c = await startVideo({ ...base, model: 'grok-imagine' }, deps);
  check('disabled models: 400, no row, no charge, no fal call; others still work',
    !a.ok && a.httpStatus === 400 && !b.ok && b.httpStatus === 400 && c.ok && calls.video === 1 && db.rows.length === 1 && ledger.deductions.length === 1);
  const { publicVideoModel } = await import('../api/_lib/videoJobs.js');
  check('price table reports available=false for disabled ids', publicVideoModel('veo-3-1').available === false && publicVideoModel('grok-imagine').available === true);
  delete process.env.VIDEO_DISABLED_MODELS;
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
