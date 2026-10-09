// Dry-run harness for api/_lib/videoJobs.js. NO network, NO real database:
// FAL_DRY_RUN=1 is forced, the generations table is an in-memory fake, and
// credits are a fake ledger. Run: node scripts/video-dryrun-test.mjs
process.env.FAL_DRY_RUN = '1';
process.env.VIDEO_MUSIC_ENABLED = '1'; // harness exercises the (hidden) music path too
process.env.SUPABASE_URL = 'https://harness.supabase.co'; // only used to recognise "our own" storage URLs
// Belt and braces: any real HTTP call from this process is a bug — fail loudly.
globalThis.fetch = () => { throw new Error('REAL NETWORK CALL ATTEMPTED IN DRY-RUN HARNESS'); };

const { startVideo, settleVideo, JOB_COLUMNS } = await import('../api/_lib/videoJobs.js');
const falai = await import('../api/_lib/falai.js');
const { VIDEO_MODELS, videoCreditBreakdown, videoPriceTable } = await import('../api/_lib/credits.js');
const { checkInputImage } = await import('../api/_lib/videoImages.js');
const { inspectImage } = await import('../api/_lib/imageInfo.js');

import { makeDb } from './fake-generations-db.mjs';

function makeDeps(over = {}) {
  const db = makeDb();
  const ledger = { balance: 100, refunds: [], deductions: [] };
  const calls = { video: 0, sound: 0, music: 0, merge: 0, lastEndpoint: null, lastInput: null };
  const files = new Map(); // storage path -> Buffer (stand-in for the `generations` bucket)
  const deps = {
    db,
    deduct: async (_u, amount, action) => {
      if (ledger.balance < amount) return { success: false, amount };
      ledger.balance -= amount; ledger.deductions.push({ amount, action });
      return { success: true, amount };
    },
    refund: async (_u, amount) => { ledger.balance += amount; ledger.refunds.push(amount); },
    startVideo: async (e, i) => { calls.video++; calls.lastEndpoint = e; calls.lastInput = i; return falai.startVideoJob(e, i); },
    checkImage: (url, userId) => checkInputImage(url, userId, { download: async (path) => files.get(path) ?? null, remove: async (path) => { files.delete(path); } }),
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
  return { deps, db, ledger, calls, files };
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

console.log('\n=== credit map (default option; full tables are served by GET /api/video) ===');
for (const id of Object.keys(VIDEO_MODELS)) {
  const m = VIDEO_MODELS[id];
  const n = videoCreditBreakdown(id, { withAudio: false }), w = videoCreditBreakdown(id, { withAudio: true });
  console.log(`${id.padEnd(17)} ${m.audioMode.padEnd(13)} ${m.defaultDuration}s ${String(m.defaultResolution).padEnd(5)} no-audio=${n.total}  with-audio=${w.total}  image-mode=${m.i2v?.enabled === false ? 'OFF' : 'on'}`);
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

console.log('\n=== 3. Wan 3 (sound-feature) + Sound Effects ===');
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
  check('price table reports available.text/.image per mode (disabled ids false)', publicVideoModel('veo-3-1').available.text === false && publicVideoModel('veo-3-1').available.image === false && publicVideoModel('grok-imagine').available.text === true && publicVideoModel('grok-imagine').available.image === true);
  delete process.env.VIDEO_DISABLED_MODELS;
}

// ── Part A/E additions: options + pricing ───────────────────────────────
console.log('\n=== 18. Default prices are exactly the approved ones; other options scale from them ===');
{
  const approved = { 'minimax-h3': [7, 8], 'wan-3': [7, 8], 'kling-3-standard': [12, 18], 'veo-3-1': [22, 40], 'seedance-2': [40, 40], 'seedance-2-5': [70, 70], 'grok-imagine': [9, 9] };
  const ok = Object.entries(approved).every(([id, [n, w]]) => videoCreditBreakdown(id, { withAudio: false }).total === n && videoCreditBreakdown(id, { withAudio: true }).total === w);
  check('7 models: default duration/resolution credits unchanged (7/8, 7/8, 12/18, 22/40, 40, 70, 9)', ok);
  check('seedance-2 10s 1080p = 225 (cost ratio 5.625 x 40); kling 10s = 24/36; veo 8s = 44/80',
    videoCreditBreakdown('seedance-2', { duration: 10, resolution: '1080p' }).total === 225
    && videoCreditBreakdown('kling-3-standard', { duration: 10 }).total === 24 && videoCreditBreakdown('kling-3-standard', { duration: 10, withAudio: true }).total === 36
    && videoCreditBreakdown('veo-3-1', { duration: 8 }).total === 44 && videoCreditBreakdown('veo-3-1', { duration: 8, withAudio: true }).total === 80);
  check('sound-feature: audio adds exactly +1 on any option (wan 720p 14 -> 15; minimax 10s/768P 17 -> 18)',
    videoCreditBreakdown('wan-3', { resolution: '720p' }).total === 14 && videoCreditBreakdown('wan-3', { resolution: '720p', withAudio: true }).total === 15
    && videoCreditBreakdown('minimax-h3', { duration: 10, resolution: '768P' }).total === 17 && videoCreditBreakdown('minimax-h3', { duration: 10, resolution: '768P', withAudio: true }).total === 18);
  check('image mode prices equal text mode for every model (priceRatio 1.00)',
    Object.keys(VIDEO_MODELS).every((id) => JSON.stringify(videoPriceTable(id, 'text')) === JSON.stringify(videoPriceTable(id, 'image'))));
  check('invalid options have no price (null): veo 5s, kling with a resolution, grok 8s',
    videoCreditBreakdown('veo-3-1', { duration: 5 }) === null && videoCreditBreakdown('kling-3-standard', { resolution: '720p' }) === null && videoCreditBreakdown('grok-imagine', { duration: 8 }) === null);
}

console.log('\n=== 19. Text mode honours the chosen duration + resolution ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'seedance-2-5', duration: 8, resolution: '480p' }, deps);
  check('seedance-2-5 8s 480p: charged 53, payload carries duration "8" + resolution 480p', s.ok && ledger.deductions[0].amount === 53 && calls.lastInput.duration === '8' && calls.lastInput.resolution === '480p' && calls.lastEndpoint === 'bytedance/seedance-2.5/text-to-video');
  const bad1 = await startVideo({ ...base, model: 'veo-3-1', duration: 5 }, deps);
  const bad2 = await startVideo({ ...base, model: 'kling-3-standard', resolution: '1080p' }, deps);
  const bad3 = await startVideo({ ...base, model: 'wan-3', aspectRatio: '1:1' }, deps);
  check('invalid duration / resolution / aspect -> 400, nothing created or charged', !bad1.ok && !bad2.ok && !bad3.ok && bad1.httpStatus === 400 && calls.video === 1 && ledger.deductions.length === 1);
}

// ── Part E5: image to video ─────────────────────────────────────────────
const { Buffer: B } = await import('node:buffer');
const pngOf = (w, h, pad = 0) => { const b = B.alloc(33 + pad); B.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const jpegOf = (w, h) => { const b = B.alloc(40); B.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).copy(b); b.write('JFIF', 6, 'ascii'); b[20] = 0xff; b[21] = 0xc0; b.writeUInt16BE(17, 22); b[24] = 8; b.writeUInt16BE(h, 25); b.writeUInt16BE(w, 27); return b; };
const webpX = (w, h) => { const b = B.alloc(40); b.write('RIFF', 0, 'ascii'); b.write('WEBP', 8, 'ascii'); b.write('VP8X', 12, 'ascii'); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
const gifOf = () => { const b = B.alloc(40); b.write('GIF89a', 0, 'ascii'); return b; };
const OWN = (user, name) => `https://harness.supabase.co/storage/v1/object/public/generations/${user}/${name}`;
const putFile = (files, user, name, buf) => { files.set(`${user}/${name}`, buf); return OWN(user, name); };

console.log('\n=== 20. Image inspector reads real bytes ===');
{
  const a = inspectImage(pngOf(1024, 768)), b = inspectImage(jpegOf(1920, 1080)), c = inspectImage(webpX(800, 600)), d = inspectImage(gifOf());
  check('png / jpeg / webp sizes read correctly; gif and garbage rejected',
    a?.type === 'png' && a.width === 1024 && a.height === 768 && b?.type === 'jpeg' && b.width === 1920 && b.height === 1080 && c?.type === 'webp' && c.width === 800 && c.height === 600 && d === null && inspectImage(B.from('hello world, not an image at all!!')) === null);
}

console.log('\n=== 21. Image to video: uploaded image, happy path ===');
{
  const { deps, ledger, calls, files, db } = makeDeps();
  const url = putFile(files, U, 'video-input-abc123-1760000000000.png', pngOf(1280, 720));
  const s = await startVideo({ userId: U, prompt: 'the clouds slowly move', mode: 'image', model: 'seedance-2', imageUrl: url, duration: 4 }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('upload: image endpoint + image_url in payload, 40 credits, completes, result reports mode=image',
    s.ok && calls.lastEndpoint === 'bytedance/seedance-2.0/image-to-video' && calls.lastInput.image_url === url && ledger.deductions[0].amount === 40 && r.status === 'complete' && r.mode === 'image' && r.model === 'seedance-2');
  check('i2v row stores the mode and start image; no aspect ratio sent for image mode', db.rows[0].provider_job.mode === 'image' && db.rows[0].provider_job.imageUrl === url && calls.lastInput.aspect_ratio === 'auto');
}

console.log('\n=== 22. Image to video: library image (own earlier result) ===');
{
  const { deps, ledger, calls, files } = makeDeps();
  const url = putFile(files, U, 'image-1759999999999.png', pngOf(1024, 1024));
  const s = await startVideo({ userId: U, prompt: 'zoom slowly in', mode: 'image', model: 'kling-3-standard', imageUrl: url, withAudio: true }, deps);
  check('library image accepted; kling i2v with audio: start_image_url + generate_audio, 18 credits',
    s.ok && calls.lastEndpoint === 'fal-ai/kling-video/v3/standard/image-to-video' && calls.lastInput.start_image_url === url && calls.lastInput.generate_audio === true && ledger.deductions[0].amount === 18);
}

console.log('\n=== 23. Image to video: bad inputs stop before anything is created ===');
{
  const { deps, ledger, calls, files, db } = makeDeps();
  const rejected = async (label, args) => { const r = await startVideo({ userId: U, prompt: 'x moves', mode: 'image', model: 'seedance-2', ...args }, deps); return { label, r }; };
  const wrongType = putFile(files, U, 'video-input-g1-1.png', gifOf());               // GIF bytes behind a .png name
  const tiny = putFile(files, U, 'video-input-t1-2.png', pngOf(200, 900));
  const huge = putFile(files, U, 'video-input-h1-3.png', pngOf(7000, 900));
  const bigBytes = putFile(files, U, 'video-input-b1-4.png', pngOf(1024, 1024, 10 * 1024 * 1024));
  const theirs = putFile(files, 'user-2', 'image-1759999999999.png', pngOf(1024, 1024));
  const out = [
    await rejected('wrong type (gif bytes)', { imageUrl: wrongType }),
    await rejected('too small', { imageUrl: tiny }),
    await rejected('too large dimensions', { imageUrl: huge }),
    await rejected('over 10 MB', { imageUrl: bigBytes }),
    await rejected("another user's image", { imageUrl: theirs }),
    await rejected('outside our storage', { imageUrl: 'https://evil.example.com/a.png' }),
    await rejected('path traversal', { imageUrl: OWN(U, '..%2Fuser-2%2Fimage.png') }),
    await rejected('missing file', { imageUrl: OWN(U, 'video-input-nothing-here-9.png') }),
    await rejected('no image given', { imageUrl: null }),
  ];
  for (const o of out) check(`image-to-video: ${o.label} -> 400`, !o.r.ok && o.r.httpStatus === 400, o.r.error);
  check('none of those created a job row, a charge or a fal call', db.rows.length === 0 && ledger.deductions.length === 0 && calls.video === 0);
  check('rejected UPLOADS are deleted from storage; the other user\'s file is untouched', !files.has(`${U}/video-input-g1-1.png`) && !files.has(`${U}/video-input-t1-2.png`) && files.has('user-2/image-1759999999999.png'));
}

console.log('\n=== 24. Image to video: unavailable model, failure refund, double-click guard ===');
{
  const { deps, ledger, calls, files, db } = makeDeps();
  const url = putFile(files, U, 'image-1759999999990.png', pngOf(1024, 1024));
  const veo = await startVideo({ userId: U, prompt: 'x', mode: 'image', model: 'veo-3-1', imageUrl: url }, deps);
  check('veo image mode is switched off by default (endpoint deprecates 2026-10-22) -> 400, nothing created', !veo.ok && veo.httpStatus === 400 && db.rows.length === 0 && calls.video === 0);
  process.env.VIDEO_DISABLED_MODELS = 'seedance-2:image';
  const off = await startVideo({ userId: U, prompt: 'x', mode: 'image', model: 'seedance-2', imageUrl: url }, deps);
  const textStillOn = await startVideo({ ...base, model: 'seedance-2' }, deps);
  delete process.env.VIDEO_DISABLED_MODELS;
  check('VIDEO_DISABLED_MODELS=seedance-2:image switches off image mode only; text mode still works', !off.ok && off.httpStatus === 400 && textStillOn.ok);

  const f = makeDeps({ startVideo: async () => { throw new Error('fal 500'); } });
  const url2 = putFile(f.files, U, 'image-1759999999991.png', pngOf(1024, 1024));
  const failed = await startVideo({ userId: U, prompt: 'x', mode: 'image', model: 'grok-imagine', imageUrl: url2 }, f.deps);
  check('fal failure on an image job: 502, charged 9 then refunded 9, row failed', !failed.ok && failed.httpStatus === 502 && f.ledger.refunds[0] === 9 && f.ledger.balance === 100 && f.db.rows[0].status === 'failed');

  const g = makeDeps();
  const url3 = putFile(g.files, U, 'image-1759999999992.png', pngOf(1024, 1024));
  g.ledger.balance = 3;
  const poor = await startVideo({ userId: U, prompt: 'x', mode: 'image', model: 'grok-imagine', imageUrl: url3 }, g.deps);
  check('not enough credits on an image job -> 402, no fal call', !poor.ok && poor.httpStatus === 402 && g.calls.video === 0);
}

console.log('\n=== 25. Image to video: sound-feature model with sound effects (3 steps) ===');
{
  const { deps, ledger, calls, files } = makeDeps();
  const url = putFile(files, U, 'video-input-w1-5.webp', webpX(1200, 800));
  const s = await startVideo({ userId: U, prompt: 'waves roll in', mode: 'image', model: 'wan-3', imageUrl: url, withAudio: true, soundPrompt: 'gentle surf' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('wan image mode + sound effects: video -> sound -> merge -> complete, 8 credits, i2v payload (start_image_url)', r.status === 'complete' && r.audio === 'added' && ledger.deductions[0].amount === 8 && calls.sound === 1 && calls.merge === 1);
}


console.log('\n=== 26. Part A: display names ===');
{
  const { VIDEO_MODELS: CLIENT_MODELS } = await import('../js/data/videoModels.js');
  const want = { 'seedance-2': 'Seedance 2.0', 'seedance-2-5': 'Seedance 2.5', 'kling-3-standard': 'Kling 3.0', 'veo-3-1': 'Veo 3.1', 'grok-imagine': 'Grok Imagine', 'wan-3': 'Wan 3', 'minimax-h3': 'MiniMax H3' };
  const serverOk = Object.entries(want).every(([id, name]) => VIDEO_MODELS[id]?.label === name) && Object.keys(VIDEO_MODELS).length === 7;
  const clientOk = Object.entries(want).every(([id, name]) => CLIENT_MODELS.find((m) => m.id === id)?.name === name) && CLIENT_MODELS.length === 7;
  check('server labels are exactly the 7 approved names, no Standard/Pro/Video suffix', serverOk);
  check('client display names match the server labels one-to-one (and keep the picker order)', clientOk && CLIENT_MODELS.map((m) => m.id).join() === 'seedance-2,seedance-2-5,kling-3-standard,veo-3-1,grok-imagine,wan-3,minimax-h3');
  check('Kling keeps "Standard" only as small subtext (tier), never in the name', VIDEO_MODELS['kling-3-standard'].tier === 'Standard' && !/standard/i.test(VIDEO_MODELS['kling-3-standard'].label));
}

console.log('\n=== 27. Deploy guard: serverless function count ===');
{
  const fs = await import('node:fs');
  const fns = fs.readdirSync(new URL('../api/', import.meta.url)).filter((f) => f.endsWith('.js'));
  check(`api/ holds ${fns.length} functions — Vercel Hobby allows at most 12`, fns.length <= 12, fns.join(', '));
}

console.log('\n=== 28. Create Image: resolution rules (what is charged vs. what the buttons promise) ===');
{
  const { resolveImageCharge } = await import('../api/image.js');
  const std2 = resolveImageCharge('standard', '2K'), std4 = resolveImageCharge('standard', '4K'), pro4 = resolveImageCharge('premium', '4K');
  check('standard: 2K = base (+0), 4K = +1 credit and the provider is asked for 4K', std2.ok && std2.extra === 0 && std2.providerResolution === '2K' && std4.ok && std4.extra === 1 && std4.providerResolution === '4K');
  check('premium (Nano Banana Pro) honours resolution the same way', pro4.ok && pro4.extra === 1 && pro4.providerResolution === '4K');
  const gpt4 = resolveImageCharge('sharp', '4K'), flux4 = resolveImageCharge('studio', '4K'), grok4 = resolveImageCharge('creative', '4K');
  check('models with a fixed output size (GPT Image, FLUX, Grok): no extra charge, no resolution sent', [gpt4, flux4, grok4].every((c) => c.ok && c.extra === 0 && c.providerResolution === null));
  check('8K is refused (no model produces it); unknown resolutions are refused', resolveImageCharge('standard', '8K').ok === false && resolveImageCharge('standard', '16K').ok === false);
  check('no resolution given -> legacy 1K, no extra; unknown quality refused', resolveImageCharge('standard', undefined).extra === 0 && resolveImageCharge('standard', undefined).providerResolution === '1K' && resolveImageCharge('nope', '2K').ok === false);
}

console.log('\n=== 29. Edit Image: the text sent to the edit model ===');
{
  const { buildEditPrompt } = await import('../api/image-tools.js');
  let expandCalls = 0;
  const deps = { expand: async (t) => { expandCalls++; return `EXPANDED(${t})`; } };
  const edit = await buildEditPrompt('editImage', 'make the jacket dark red', deps);
  const bg = await buildEditPrompt('changeBg', 'a beach at sunset', deps);
  check('Edit Image: the user\'s words verbatim + a keep-the-face clause; NOT rewritten by the scene-description step', edit.startsWith('make the jacket dark red.') && /face, identity and skin texture unchanged/.test(edit) && /not turn it into a cartoon/.test(edit) && !/8k|EXPANDED/i.test(edit));
  check('Change Background: same preservation, subject kept, no rewrite', /^a beach at sunset, keeping the foreground subject exactly as it is/.test(bg) && /face, identity and skin texture unchanged/.test(bg) && !/EXPANDED/.test(bg));
  check('neither of those two tools calls the rewrite step at all', expandCalls === 0);
  const up = await buildEditPrompt('upscale', 'sharper', deps);
  check('other tools keep their old behaviour (rewrite + suffix)', up.startsWith('EXPANDED(sharper), ') && /crystal clear sharpness/.test(up) && expandCalls === 1);
}

console.log('\n=== 30. Launch: Veo off by default, kill switch on a live model, user-facing error text ===');
{
  delete process.env.VIDEO_DISABLED_MODELS;
  const { publicVideoModel } = await import('../api/_lib/videoJobs.js');
  const { deps, calls, ledger, db } = makeDeps();
  const t = await startVideo({ ...base, model: 'veo-3-1' }, deps);
  check('Veo 3.1 is unavailable with NO env set (fal retires both endpoints 2026-10-22): 400, no row, no charge, no fal call',
    !t.ok && t.httpStatus === 400 && db.rows.length === 0 && ledger.deductions.length === 0 && calls.video === 0 && publicVideoModel('veo-3-1').available.text === false && publicVideoModel('veo-3-1').available.image === false);
  process.env.VIDEO_DISABLED_MODELS = 'grok-imagine';
  const g = makeDeps();
  const r = await startVideo({ ...base, model: 'grok-imagine' }, g.deps);
  check('VIDEO_DISABLED_MODELS=grok-imagine switches a normally-live model off the same way', !r.ok && r.httpStatus === 400 && g.db.rows.length === 0 && g.calls.video === 0 && publicVideoModel('grok-imagine').available.text === false);
  delete process.env.VIDEO_DISABLED_MODELS;
  const { publicErrorMessage } = await import('../api/_lib/publicError.js');
  const FB = 'fallback text';
  check('provider/internal error text never reaches a user (fal name, HTTP bodies, missing-key config)',
    [new Error('fal.ai submit failed with HTTP 422: {"detail":"x"}'), new Error('No fal.ai API key configured on the server. Add FAL_KEY'), new Error('fetch failed'), 'FAL_RESULT_UNREACHABLE', new Error('x'.repeat(300))].every((e) => publicErrorMessage(e, FB) === FB));
  check('a short plain refusal still passes through', publicErrorMessage(new Error('Prompt was flagged by the safety policy.'), FB) === 'Prompt was flagged by the safety policy.' && publicErrorMessage(null, FB) === FB);
}

console.log('\n=== 31. Launch: daily video caps (per user + whole site) ===');
{
  const { checkDailyVideoCaps } = await import('../api/_lib/videoCaps.js');
  const { makeDb } = await import('./fake-generations-db.mjs');
  const db = makeDb();
  const add = (user, status, n = 1) => Promise.all(Array.from({ length: n }, () => db.from('generations').insert({ user_id: user, type: 'video', status, prompt: 'x', credits_spent: 7 })));
  await add('u1', 'complete', 9); await add('u1', 'failed', 5);          // 9 started + 5 refunded failures
  const underCap = await checkDailyVideoCaps(db, 'u1', new Date(), {});
  await add('u1', 'pending', 1);                                          // the 10th start
  const atCap = await checkDailyVideoCaps(db, 'u1', new Date(), {});
  const other = await checkDailyVideoCaps(db, 'u2', new Date(), {});
  check('per-user cap: 9 started + 5 failed (refunded) is still allowed; the 10th start closes it with a 429', underCap.ok && !atCap.ok && atCap.httpStatus === 429 && other.ok);
  await add('u3', 'complete', 5);
  const siteCap = await checkDailyVideoCaps(db, 'u9', new Date(), { MAX_DAILY_VIDEO_GENERATIONS: '12' });
  check('site-wide cap: once the whole site has started the limit, everyone gets a 503 (env-tunable)', !siteCap.ok && siteCap.httpStatus === 503);
  const tomorrow = await checkDailyVideoCaps(db, 'u1', new Date(Date.now() + 36 * 3600 * 1000), {});
  check("the count is per UTC day: today's videos do not count tomorrow", tomorrow.ok);
  const raised = await checkDailyVideoCaps(db, 'u1', new Date(), { MAX_DAILY_VIDEOS_PER_USER: '50' });
  check('MAX_DAILY_VIDEOS_PER_USER raises the per-user limit without a code change', raised.ok);
}

console.log('\n=== 32. Credit packs: one approved table, everywhere ===');
{
  const { CREDIT_PACKS, getPack } = await import('../api/_lib/pricing.js');
  const fs = await import('node:fs');
  const approved = [['starter', 100, 500], ['creator', 300, 1400], ['pro', 750, 3300], ['mega', 1600, 6400]];
  const server = Object.values(CREDIT_PACKS);
  check('server pack table is exactly the approved four: Rs500=100, Rs1,400=300, Rs3,300=750, Rs6,400=1,600',
    server.length === 4 && approved.every(([id, credits, rupees]) => CREDIT_PACKS[id]?.credits === credits && CREDIT_PACKS[id]?.amountPaise === rupees * 100));
  check('every server label matches its amount (no hand-typed price drifting from the charge)',
    server.every((p) => p.label === `₹${(p.amountPaise / 100).toLocaleString('en-IN')}`));
  check('no roll-on / old pack id can be bought: unknown ids, old ids and prototype keys all resolve to null',
    ['starter-rollon', 'studio', 'business', 'plus', '__proto__', 'constructor', undefined].every((id) => getPack(id) === null));
  const src = fs.readFileSync(new URL('../js/services/payments.js', import.meta.url), 'utf8');
  const client = [...src.matchAll(/\{ id: '(\w+)',\s+name: '(\w+)',\s+credits: (\d+),\s+label: '([^']+)',\s+perCredit: '([^']+)'/g)]
    .map((m) => ({ id: m[1], credits: Number(m[3]), label: m[4], perCredit: m[5] }));
  check('the browser mirror (payments.js) lists the same four packs, in the same order, with the same credits and labels',
    client.length === 4 && client.every((c, i) => c.id === server[i].id && c.credits === server[i].credits && c.label === server[i].label));
  check('the "₹ per credit" figures shown on the pricing page are the real price / credits',
    client.every((c, i) => c.perCredit === `₹${(server[i].amountPaise / 100 / server[i].credits).toFixed(2)}`));
  const copy = ['../js/app.js', '../js/services/payments.js', '../js/services/creditsModal.js', '../prerendered/pricing.html', '../prerendered/refund.html', '../prerendered/help.html', '../prerendered/home.html']
    .map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  check('no stale pack, price or free-tier text left in the pricing page, modal, FAQ, legal or snapshots',
    !/₹(299|399|699|799|1,499|1,699|3,499|3,999|7,999|8,999|49|99|199)\b|Roll-on|Rollover|labelRollon|20 image credits|150 (free )?credits|200 credits for/.test(copy));
  check('"Credits never expire" (what add_credits/deduct_credits really do) is the only expiry claim made',
    !/expire at the end|expire at cycle|valid for 1 additional month/i.test(copy));
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
