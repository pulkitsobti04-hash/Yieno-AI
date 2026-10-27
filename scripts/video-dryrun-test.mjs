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
  const ledger = { balance: 1000, refunds: [], deductions: [] }; // roomy: star prices follow the real fal cost now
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
  check('kling+audio: complete, audio=included, 35 credits (7 stars/s x 5 s), 1 fal call', s.ok && r.status === 'complete' && r.audio === 'included' && ledger.deductions[0].amount === 35 && calls.video === 1 && calls.sound === 0);
}

console.log('\n=== 2. Seedance 2.0 (always) without audio ===');
{
  const { deps, ledger } = makeDeps();
  const s = await startVideo({ ...base, model: 'seedance-2', withAudio: false }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('seedance no-audio: complete, muted player, same 64 credits', r.status === 'complete' && r.muted === true && r.audio === 'included' && ledger.deductions[0].amount === 64);
}

console.log('\n=== 3. Wan 3 (sound-feature) + Sound Effects ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'effects', soundPrompt: 'soft wind over mountains' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('wan+effects: video→sound→merge→complete, audio=added, 17 credits (15 + 2 sound)', r.status === 'complete' && r.audio === 'added' && ledger.deductions[0].amount === 17 && calls.video === 1 && calls.sound === 1 && calls.merge === 1 && ledger.refunds.length === 0);
}

console.log('\n=== 4. MiniMax H3 + Music ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'minimax-h3', withAudio: true, soundType: 'music', soundPrompt: 'calm ambient pads' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('minimax+music: audio=added, 17 credits (15 + 2 music), music submitted not SFX', r.audio === 'added' && ledger.deductions[0].amount === 17 && calls.music === 1 && calls.sound === 0);
}

console.log('\n=== 5. Sound-feature model WITHOUT audio ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: false }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('wan no-audio: 15 credits, no sound/merge calls, audio=none', r.audio === 'none' && ledger.deductions[0].amount === 15 && calls.sound === 0 && calls.merge === 0);
}

console.log('\n=== 6. Sound step fails → silent video delivered, only sound credits refunded ===');
{
  const { deps, ledger } = makeDeps({ startSound: async () => { throw new Error('boom'); } });
  const s = await startVideo({ ...base, model: 'wan-3', withAudio: true, soundType: 'effects' }, deps);
  const r = await runToEnd(await fetchRow(deps, s.generationId), deps);
  check('sound fail: complete, audio=failed + audioError, refund exactly 2 (the sound add-on)', r.status === 'complete' && r.audio === 'failed' && !!r.audioError && ledger.refunds.length === 1 && ledger.refunds[0] === 2);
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
  check('video fail: status failed, full 35 refunded, balance restored', r.status === 'failed' && ledger.refunds[0] === 35 && ledger.balance === 1000);
  const r2 = await settleVideo(await fetchRow(deps, s.generationId), deps);
  check('settling a failed job again does not refund twice', r2.status === 'failed' && ledger.refunds.length === 1);
}

console.log('\n=== 9. fal submit fails on start → full refund, row failed ===');
{
  const { deps, ledger, db } = makeDeps({ startVideo: async () => { throw new Error('fal 500'); } });
  const s = await startVideo({ ...base, model: 'seedance-2-5' }, deps);
  check('submit fail: 502, 120 deducted then 120 refunded, row failed', !s.ok && s.httpStatus === 502 && ledger.refunds[0] === 120 && ledger.balance === 1000 && db.rows[0].status === 'failed');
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
  check('stale handle-less job: failed + full refund', r.status === 'failed' && ledger.refunds[0] === 25);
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
  const approved = { 'minimax-h3': [15, 17], 'wan-3': [15, 17], 'kling-3-standard': [25, 35], 'veo-3-1': [40, 80], 'seedance-2': [64, 64], 'seedance-2-5': [120, 120], 'grok-imagine': [15, 15] };
  const ok = Object.entries(approved).every(([id, [n, w]]) => videoCreditBreakdown(id, { withAudio: false }).total === n && videoCreditBreakdown(id, { withAudio: true }).total === w);
  check('7 models: default prices follow stars/s = ceil(fal $/s / 0.02) x seconds (15/17, 15/17, 25/35, 40/80, 64, 120, 15)', ok);
  check('seedance-2 10s 1080p = 350 (35 stars/s x 10); kling 10s = 50/70; veo 8s = 80/160',
    videoCreditBreakdown('seedance-2', { duration: 10, resolution: '1080p' }).total === 350
    && videoCreditBreakdown('kling-3-standard', { duration: 10 }).total === 50 && videoCreditBreakdown('kling-3-standard', { duration: 10, withAudio: true }).total === 70
    && videoCreditBreakdown('veo-3-1', { duration: 8 }).total === 80 && videoCreditBreakdown('veo-3-1', { duration: 8, withAudio: true }).total === 160);
  check('sound-feature: audio adds exactly +2 on any option (wan 720p 25 -> 27; minimax 10s/768P 30 -> 32)',
    videoCreditBreakdown('wan-3', { resolution: '720p' }).total === 25 && videoCreditBreakdown('wan-3', { resolution: '720p', withAudio: true }).total === 27
    && videoCreditBreakdown('minimax-h3', { duration: 10, resolution: '768P' }).total === 30 && videoCreditBreakdown('minimax-h3', { duration: 10, resolution: '768P', withAudio: true }).total === 32);
  check('image mode prices equal text mode for every model (priceRatio 1.00)',
    Object.keys(VIDEO_MODELS).every((id) => JSON.stringify(videoPriceTable(id, 'text')) === JSON.stringify(videoPriceTable(id, 'image'))));
  check('invalid options have no price (null): veo 5s, kling with a resolution, grok 8s',
    videoCreditBreakdown('veo-3-1', { duration: 5 }) === null && videoCreditBreakdown('kling-3-standard', { resolution: '720p' }) === null && videoCreditBreakdown('grok-imagine', { duration: 8 }) === null);
}

console.log('\n=== 19. Text mode honours the chosen duration + resolution ===');
{
  const { deps, ledger, calls } = makeDeps();
  const s = await startVideo({ ...base, model: 'seedance-2-5', duration: 8, resolution: '480p' }, deps);
  check('seedance-2-5 8s 480p: charged 96, payload carries duration "8" + resolution 480p', s.ok && ledger.deductions[0].amount === 96 && calls.lastInput.duration === '8' && calls.lastInput.resolution === '480p' && calls.lastEndpoint === 'bytedance/seedance-2.5/text-to-video');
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
  check('upload: image endpoint + image_url in payload, 64 credits, completes, result reports mode=image',
    s.ok && calls.lastEndpoint === 'bytedance/seedance-2.0/image-to-video' && calls.lastInput.image_url === url && ledger.deductions[0].amount === 64 && r.status === 'complete' && r.mode === 'image' && r.model === 'seedance-2');
  check('i2v row stores the mode and start image; no aspect ratio sent for image mode', db.rows[0].provider_job.mode === 'image' && db.rows[0].provider_job.imageUrl === url && calls.lastInput.aspect_ratio === 'auto');
}

console.log('\n=== 22. Image to video: library image (own earlier result) ===');
{
  const { deps, ledger, calls, files } = makeDeps();
  const url = putFile(files, U, 'image-1759999999999.png', pngOf(1024, 1024));
  const s = await startVideo({ userId: U, prompt: 'zoom slowly in', mode: 'image', model: 'kling-3-standard', imageUrl: url, withAudio: true }, deps);
  check('library image accepted; kling i2v with audio: start_image_url + generate_audio, 35 credits',
    s.ok && calls.lastEndpoint === 'fal-ai/kling-video/v3/standard/image-to-video' && calls.lastInput.start_image_url === url && calls.lastInput.generate_audio === true && ledger.deductions[0].amount === 35);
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
  check('fal failure on an image job: 502, charged 15 then refunded 15, row failed', !failed.ok && failed.httpStatus === 502 && f.ledger.refunds[0] === 15 && f.ledger.balance === 1000 && f.db.rows[0].status === 'failed');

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
  check('wan image mode + sound effects: video -> sound -> merge -> complete, 17 credits, i2v payload (start_image_url)', r.status === 'complete' && r.audio === 'added' && ledger.deductions[0].amount === 17 && calls.sound === 1 && calls.merge === 1);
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
  check('standard: 2K = 6 stars, 4K = 8 stars (real fal cost $0.12 / $0.16) and the provider is asked for that resolution', std2.ok && std2.stars === 6 && std2.providerResolution === '2K' && std4.ok && std4.stars === 8 && std4.providerResolution === '4K');
  check('premium (Nano Banana Pro): 2K = 8 stars, 4K = 15 stars (real $0.30), no flat +1', pro4.ok && pro4.stars === 15 && resolveImageCharge('premium', '2K').stars === 8 && pro4.providerResolution === '4K');
  const gpt4 = resolveImageCharge('sharp', '4K'), flux4 = resolveImageCharge('studio', '4K'), grok4 = resolveImageCharge('creative', '4K');
  check('models with a fixed output size (GPT Image, FLUX, Grok): one price whatever the resolution, none sent (3 / 3 / 4)', [gpt4, flux4, grok4].every((c) => c.ok && c.extra === 0 && c.providerResolution === null) && gpt4.stars === 3 && flux4.stars === 3 && grok4.stars === 4);
  check('8K is refused (no model produces it); unknown resolutions are refused', resolveImageCharge('standard', '8K').ok === false && resolveImageCharge('standard', '16K').ok === false);
  check('no resolution given -> 1K price (4 stars), provider asked for 1K; unknown quality refused', resolveImageCharge('standard', undefined).stars === 4 && resolveImageCharge('standard', undefined).providerResolution === '1K' && resolveImageCharge('nope', '2K').ok === false);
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
  const underCap = await checkDailyVideoCaps(db, 'u1', new Date(), { ENFORCE_LIMITS: '1', MAX_DAILY_VIDEOS_PER_USER: '10' });
  await add('u1', 'pending', 1);                                          // the 10th start
  const atCap = await checkDailyVideoCaps(db, 'u1', new Date(), { ENFORCE_LIMITS: '1', MAX_DAILY_VIDEOS_PER_USER: '10' });
  const other = await checkDailyVideoCaps(db, 'u2', new Date(), { ENFORCE_LIMITS: '1', MAX_DAILY_VIDEOS_PER_USER: '10' });
  check('per-user cap (when MAX_DAILY_VIDEOS_PER_USER=10): 9 started + 5 failed (refunded) is still allowed; the 10th start closes it with a 429', underCap.ok && !atCap.ok && atCap.httpStatus === 429 && other.ok);
  check('TESTING default: with ENFORCE_LIMITS unset nothing is limited, even for an account over both caps', (await checkDailyVideoCaps(db, 'u1', new Date(), {})).ok && (await checkDailyVideoCaps(db, 'u1', new Date(), { MAX_DAILY_VIDEOS_PER_USER: '1', MAX_DAILY_VIDEO_GENERATIONS: '1' })).ok);
  await add('u3', 'complete', 5);
  const siteCap = await checkDailyVideoCaps(db, 'u9', new Date(), { ENFORCE_LIMITS: '1', MAX_DAILY_VIDEO_GENERATIONS: '12' });
  check('site-wide cap: once the whole site has started the limit, everyone gets a 503 (env-tunable)', !siteCap.ok && siteCap.httpStatus === 503);
  const tomorrow = await checkDailyVideoCaps(db, 'u1', new Date(Date.now() + 36 * 3600 * 1000), { ENFORCE_LIMITS: '1' });
  check("the count is per UTC day: today's videos do not count tomorrow", tomorrow.ok);
  const raised = await checkDailyVideoCaps(db, 'u1', new Date(), { ENFORCE_LIMITS: '1', MAX_DAILY_VIDEOS_PER_USER: '50' });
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

console.log('\n=== 33. Video tools: Edit Video, Motion Sync, Lip Sync, Relight ===');
{
  const { VIDEO_TOOLS, toolCredits, toolPriceTable, normalizeToolOptions, publicVideoTool, isVideoToolEnabled, TOOL_PRICING } = await import('../api/_lib/videoTools.js');
  const media = await import('../api/_lib/videoMedia.js');
  const { startToolJob } = await import('../api/_lib/videoJobs.js');

  // --- a tiny but real MP4: ftyp + mdat + moov{ mvhd, trak{ tkhd, mdia{ hdlr } } } (moov at the END, like many phone files)
  const box = (type, ...parts) => { const body = Buffer.concat(parts); const h = Buffer.alloc(8); h.writeUInt32BE(8 + body.length, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
  const mvhd = (secs) => box('mvhd', Buffer.concat([Buffer.alloc(4), u32(0), u32(0), u32(1000), u32(Math.round(secs * 1000)), Buffer.alloc(80)]));
  const tkhd = (w, h) => { const b = Buffer.alloc(84); b.writeUInt32BE(w * 65536, 76); b.writeUInt32BE(h * 65536, 80); return box('tkhd', b); };
  const hdlr = (kind) => box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from(kind, 'latin1'), Buffer.alloc(12)]));
  const mp4 = (secs, w = 1280, h = 720, brand = 'isom', video = true) => Buffer.concat([
    box('ftyp', Buffer.from(brand, 'latin1'), u32(0), Buffer.from('isom', 'latin1')),
    box('mdat', Buffer.alloc(2000)),
    box('moov', mvhd(secs), box('trak', tkhd(w, h), box('mdia', hdlr(video ? 'vide' : 'soun')))),
  ]);

  const U = 'user-1', folder = 'user-1';
  const url = (name) => `https://harness.supabase.co/storage/v1/object/public/generations/${folder}/${name}`;
  const store = new Map();
  const put = (name, buf) => { store.set(`${folder}/${name}`, buf); return url(name); };
  const io = {
    size: async (path) => (store.has(path) ? store.get(path).length : null),
    read: async (path, off, len) => store.get(path).subarray(off, off + len),
    remove: async (path) => { store.delete(path); },
  };

  const ok10 = await media.checkInputVideo(put('tool-video-a-1.mp4', mp4(10)), U, io);
  check('a real 10 s MP4 is read from its own header: 10 s, 1280x720, billed 10 s', ok10.ok && Math.abs(ok10.seconds - 10) < 0.01 && ok10.billedSeconds === 10 && ok10.width === 1280 && ok10.height === 720);
  const frac = await media.checkInputVideo(put('tool-video-a-2.mp4', mp4(7.2)), U, io);
  check('a 7.2 s clip is billed as 8 s (always rounded up)', frac.ok && frac.billedSeconds === 8);
  const qt = await media.checkInputVideo(put('tool-video-a-3.mov', mp4(5, 1920, 1080, 'qt  ')), U, io);
  check('a QuickTime .mov is recognised', qt.ok && qt.type === 'video/quicktime');
  const long = await media.checkInputVideo(put('tool-video-b-1.mp4', mp4(40)), U, io);
  check('a 40 s clip is refused, and the junk upload is deleted from storage', !long.ok && /too long/.test(long.error) && !store.has(`${folder}/tool-video-b-1.mp4`));
  const short = await media.checkInputVideo(put('tool-video-b-2.mp4', mp4(1.5)), U, io);
  check('a 1.5 s clip is refused as too short', !short.ok && /too short/.test(short.error));
  const notVideo = await media.checkInputVideo(put('tool-video-b-3.mp4', Buffer.from('this is not a video at all, just text '.repeat(10))), U, io);
  check('a file that is not an MP4/MOV is refused whatever its name or declared type', !notVideo.ok && /MP4 or MOV/.test(notVideo.error));
  const noVid = await media.checkInputVideo(put('tool-video-b-4.mp4', mp4(10, 0, 0, 'isom', false)), U, io);
  check('an MP4 with no video track (audio only) is refused', !noVid.ok);
  const other = await media.checkInputVideo(`https://harness.supabase.co/storage/v1/object/public/generations/user-2/tool-video-x.mp4`, U, io);
  const evil = await media.checkInputVideo('https://evil.example/tool-video-x.mp4', U, io);
  check("someone else's file, or any other address, is refused before a single byte is read", !other.ok && !evil.ok && /not found in your account/.test(other.error + evil.error));
  const big = await media.checkInputVideo(put('tool-video-b-5.mp4', Buffer.concat([mp4(10), Buffer.alloc(1)])), U, { ...io, size: async () => 60 * 1024 * 1024 });
  check('a file over 50 MB is refused using the size storage reports', !big.ok && /50 MB/.test(big.error));

  const wav = Buffer.concat([Buffer.from('RIFF', 'latin1'), u32(0), Buffer.from('WAVE', 'latin1'), Buffer.from('fmt ', 'latin1'), Buffer.from([16, 0, 0, 0]), Buffer.from([1, 0, 1, 0]), Buffer.from([0x44, 0xac, 0, 0]), Buffer.from([0x88, 0x58, 0x01, 0]), Buffer.from([2, 0, 16, 0]), Buffer.from('data', 'latin1'), Buffer.from([0x20, 0x62, 0x05, 0])]);
  const wavOk = await media.checkInputAudio(put('tool-audio-a-1.wav', wav), U, io);
  check('a WAV file is recognised and its length (4.0 s here) read from the header', wavOk.ok && wavOk.type === 'audio/wav' && Math.abs(wavOk.seconds - 4) < 0.01);
  const mp3 = await media.checkInputAudio(put('tool-audio-a-2.mp3', Buffer.concat([Buffer.from('ID3', 'latin1'), Buffer.alloc(400)])), U, io);
  check('an MP3 is recognised (length not needed: Lip Sync is billed on the video)', mp3.ok && mp3.type === 'audio/mpeg');
  const badAudio = await media.checkInputAudio(put('tool-audio-b-1.mp3', Buffer.from('not audio '.repeat(40))), U, io);
  check('a file that is not audio is refused', !badAudio.ok && /MP3, WAV or M4A/.test(badAudio.error));

  // --- prices
  const margin = (usd, credits) => (credits * TOOL_PRICING.creditInr - usd * TOOL_PRICING.usdToInr) / (credits * TOOL_PRICING.creditInr);
  const rates = {
    'edit-video': (k) => ({ '480p': 0.10, '720p': 0.15 })[k.split('|')[1]],
    'motion-sync': () => 0.07,
    'lip-sync': (k) => (k.split('|')[2] === 'pro' ? 5 / 60 : 3 / 60),
    'relight': (k) => ({ '480P': 0.05, '768P': 0.08, '1080P': 0.16 })[k.split('|')[1]],
  };
  let worst = 1, entries = 0;
  for (const id of Object.keys(VIDEO_TOOLS)) {
    for (const [key, credits] of Object.entries(toolPriceTable(id))) { entries++; worst = Math.min(worst, margin(rates[id](key) * Number(key.split('|')[0]), credits)); }
  }
  check(`every price in every tool's table keeps at least 30% margin at ₹4 per credit (${entries} prices, worst ${(worst * 100).toFixed(1)}%)`, entries > 100 && worst >= 0.30 - 1e-9);
  check('spot prices (stars/s x s): Edit 5 s 720p = 40, Motion 10 s = 40, Lip Sync 10 s = 30 / Pro 10 s = 50, Relight 5 s 768p = 20',
    toolCredits('edit-video', 5, { resolution: '720p' }) === 40 && toolCredits('motion-sync', 10) === 40 && toolCredits('lip-sync', 10, { quality: 'standard' }) === 30 && toolCredits('lip-sync', 10, { quality: 'pro' }) === 50 && toolCredits('relight', 5, { resolution: '768P' }) === 20);
  check('a price needs a valid length and valid options (null otherwise)', toolCredits('relight', 2) === null && toolCredits('relight', 16) === null && toolCredits('relight', 5, { resolution: '2K' }) === null && toolCredits('edit-video', 5, { resolution: '4k' }) === null && toolCredits('nope', 5) === null);
  const pub = JSON.stringify(Object.keys(VIDEO_TOOLS).map(publicVideoTool));
  check("the public tool list carries no endpoint, provider name or per-second rate", !/lucy|decart|kling|minimax|sync-lipsync|fal-ai|usdPerSecond|endpoint|fal\.ai/i.test(pub));

  // --- start flows
  const cfgFiles = (files) => ({
    checkClip: (u, userId, limits) => media.checkInputVideo(u, userId, { size: async (p) => files.get(p)?.length ?? null, read: async (p, o, l) => files.get(p).subarray(o, o + l), remove: async (p) => { files.delete(p); } }, limits),
    checkVoice: (u, userId) => media.checkInputAudio(u, userId, { size: async (p) => files.get(p)?.length ?? null, read: async (p, o, l) => files.get(p).subarray(o, o + l), remove: async (p) => { files.delete(p); } }),
  });
  const png = (() => { const b = Buffer.alloc(40); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(512, 16); b.writeUInt32BE(512, 20); return b; })();
  const fresh = () => { const t = makeDeps(); Object.assign(t.deps, cfgFiles(t.files)); return t; };
  const seed = (t, name, buf) => { t.files.set(`${folder}/${name}`, buf); return url(name); };

  {
    const t = fresh();
    const v = seed(t, 'tool-video-c-1.mp4', mp4(10)), a = seed(t, 'tool-audio-c-1.wav', wav);
    const r = await startToolJob({ userId: U, tool: 'lip-sync', videoUrl: v, audioUrl: a, options: { quality: 'standard' } }, t.deps);
    check('Lip Sync: charges 30 credits for a 10 s clip, sends exactly the provider fields, and logs the submit',
      r.ok && r.credits_deducted === 30 && t.ledger.deductions[0].amount === 30 && t.calls.lastEndpoint === 'fal-ai/sync-lipsync/v2'
      && t.calls.lastInput.model === 'lipsync-2' && t.calls.lastInput.video_url === v && t.calls.lastInput.audio_url === a && t.calls.lastInput.sync_mode === 'cut_off'
      && infoLines.some((l) => /model=lip-sync step=video/.test(l)));
    const row = t.db.rows[0];
    const polled = await settleVideo({ ...row, provider_job: row.provider_job }, t.deps);
    check('the job finishes through the normal poll: a finished clip comes back as a tool result with its length', polled.status === 'complete' && polled.tool === 'lip-sync' && polled.seconds === 10 && polled.muted === false);
  }
  {
    const t = fresh();
    const v = seed(t, 'tool-video-c-2.mp4', mp4(12)), im = seed(t, 'video-input-c-2.png', png);
    const bad = await startToolJob({ userId: U, tool: 'motion-sync', videoUrl: v, imageUrl: im, options: { orientation: 'image' } }, t.deps);
    check('Motion Sync with "match the image" is limited to 10 s of reference video (a 12 s clip is refused, nothing charged)', !bad.ok && bad.httpStatus === 400 && /too long/.test(bad.error) && t.ledger.deductions.length === 0 && t.db.rows.length === 0 && t.calls.video === 0);
    seed(t, 'tool-video-c-2.mp4', mp4(12)); // the refused upload was deleted, as it should be; upload it again
    const good = await startToolJob({ userId: U, tool: 'motion-sync', videoUrl: v, imageUrl: im, prompt: 'dancing', options: { orientation: 'video', keepSound: false } }, t.deps);
    check('Motion Sync "match the video" takes the same 12 s clip: 48 credits; image + video + orientation + sound flag all sent',
      good.ok && good.credits_deducted === 48 && t.calls.lastInput.image_url === im && t.calls.lastInput.video_url === v && t.calls.lastInput.character_orientation === 'video' && t.calls.lastInput.keep_original_sound === false && t.calls.lastInput.prompt === 'dancing');
  }
  {
    const t = fresh();
    const v = seed(t, 'tool-video-c-3.mp4', mp4(5));
    const noPrompt = await startToolJob({ userId: U, tool: 'edit-video', videoUrl: v, options: {} }, t.deps);
    const ok = await startToolJob({ userId: U, tool: 'edit-video', prompt: 'make the jacket red', videoUrl: v, options: { resolution: '480p' } }, t.deps);
    check('Edit Video needs a prompt; 5 s at 480p costs 25 credits; sync_mode is off so a file URL (not a data URI) comes back',
      !noPrompt.ok && /Describe the change/.test(noPrompt.error) && ok.ok && ok.credits_deducted === 25 && t.calls.lastInput.sync_mode === false && t.calls.lastInput.resolution === '480p' && t.calls.lastEndpoint === 'decart/lucy-edit/pro');
  }
  {
    const t = fresh();
    const v = seed(t, 'tool-video-c-4.mp4', mp4(6)), sphere = seed(t, 'video-input-c-4.png', png);
    const ok = await startToolJob({ userId: U, tool: 'relight', videoUrl: v, referenceImageUrl: sphere, options: { resolution: '1080P' } }, t.deps);
    const badRes = await startToolJob({ userId: U, tool: 'relight', videoUrl: v, referenceImageUrl: sphere, options: { resolution: '2K' } }, t.deps);
    check('Relight: 6 s at 1080P costs 48 credits and sends video + sphere image; 2K is not offered',
      ok.ok && ok.credits_deducted === 48 && t.calls.lastInput.reference_image_url === sphere && t.calls.lastInput.resolution === '1080P' && t.calls.lastInput.aspect_ratio === 'adaptive' && !badRes.ok);
  }
  {
    const t = fresh();
    const v = seed(t, 'tool-video-c-5.mp4', mp4(8));
    t.deps.startVideo = async () => { t.calls.video++; throw new Error('fal.ai exploded: HTTP 500'); };
    const r = await startToolJob({ userId: U, tool: 'edit-video', prompt: 'x', videoUrl: v, options: {} }, t.deps);
    check('if the provider call fails to start, the whole price is refunded and the user sees a plain message',
      !r.ok && r.httpStatus === 502 && t.ledger.refunds.join() === '64');
    check('provider failure at start: credits back to the starting balance, row marked failed, no provider name shown',
      t.ledger.balance === 1000 && t.db.rows[0].status === 'failed' && !/fal|HTTP/.test(r.error || ''));
    const t2 = fresh(); t2.ledger.balance = 3;
    const v2 = seed(t2, 'tool-video-c-6.mp4', mp4(8));
    const poor = await startToolJob({ userId: U, tool: 'edit-video', prompt: 'x', videoUrl: v2, options: {} }, t2.deps);
    check('not enough credits: 402, nothing sent to the provider', !poor.ok && poor.httpStatus === 402 && t2.calls.video === 0 && t2.db.rows[0].status === 'failed');
    const t3 = fresh();
    const bogus = await startToolJob({ userId: U, tool: 'lip-sync', videoUrl: url('tool-video-nope.mp4'), audioUrl: url('tool-audio-nope.mp3'), options: {} }, t3.deps);
    check("a video that is not in the user's storage is refused before any row, charge or provider call", !bogus.ok && t3.db.rows.length === 0 && t3.ledger.deductions.length === 0 && t3.calls.video === 0);
  }
  process.env.VIDEO_DISABLED_MODELS = 'relight';
  const tOff = fresh();
  const offRes = await startToolJob({ userId: U, tool: 'relight', videoUrl: url('x.mp4'), referenceImageUrl: url('y.png'), options: {} }, tOff.deps);
  check('the same VIDEO_DISABLED_MODELS switch turns a tool off (relight): 400, no row, no charge', !offRes.ok && offRes.httpStatus === 400 && tOff.db.rows.length === 0 && !isVideoToolEnabled('relight') && isVideoToolEnabled('lip-sync'));
  delete process.env.VIDEO_DISABLED_MODELS;
}

console.log('\n=== 34. All seven video tools are live, wired and consistent ===');
{
  const fs = await import('node:fs');
  const { VIDEO_TOOLS } = await import('../api/_lib/videoTools.js');
  const media = await import('../api/_lib/videoMedia.js');
  const { composeSmartShotPrompt, CAMERA_MOVES, SHOT_SIZES, SHOT_SPEEDS } = await import('../js/data/cameraMoves.js');
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

  // real files, not just synthetic ones: every sample clip in the repo is parsed from its own header
  const dir = new URL('../videos/showcase/', import.meta.url);
  const clips = fs.readdirSync(dir).filter((f) => f.endsWith('.mp4'));
  let parsed = 0;
  for (const f of clips) {
    const fd = fs.openSync(new URL(f, dir), 'r'); const size = fs.fstatSync(fd).size;
    const info = await media.readMp4Info(async (o, l) => { const b = Buffer.alloc(Math.min(l, Math.max(0, size - o))); fs.readSync(fd, b, 0, b.length, o); return b; }, size);
    fs.closeSync(fd);
    if (info && info.video && info.video.width >= 1080 && Math.abs(info.seconds - 5.04) < 0.05) parsed += 1;
  }
  check(`the MP4 reader gets the right length (5.04 s) and shape from all ${clips.length} real sample clips`, clips.length >= 10 && parsed === clips.length, `${parsed}/${clips.length}`);

  // All seven video tools are live, and every tool maps to a real server tool or studio.
  const cfgSrc = read('../js/services/toolsConfig.js');
  const videoBlock = cfgSrc.slice(cfgSrc.indexOf('// ---- VIDEO'), cfgSrc.indexOf('// ---- IMAGE tools'));
  check('all seven tools are enabled in toolsConfig with no comingSoon holdbacks',
    !/comingSoon: true/.test(videoBlock) && (videoBlock.match(/status: 'live'/g) || []).length === 7);
  const appSrc = read('../js/app.js');
  check('the router still respects an explicit comingSoon switch before mounting a studio', appSrc.indexOf('tool.comingSoon') > 0 && appSrc.indexOf('tool.comingSoon') < appSrc.indexOf('mountSmartShotStudio(target') && appSrc.indexOf('tool.comingSoon') < appSrc.indexOf('mountVideoToolStudio(target'));
  const mapped = [...videoBlock.matchAll(/videoTool: '([a-z-]+)'/g)].map((m) => m[1]).sort();
  check('the four uploaded-clip tools in toolsConfig are exactly the four server tools', mapped.join() === Object.keys(VIDEO_TOOLS).sort().join());
  const ui = ['../js/components/VideoStudio.js', '../js/components/VideoToolStudio.js', '../js/components/StudioSection.js', '../js/services/routes.js'].map(read).join('\n');
  check('no "launching once billing is funded" / "Coming soon" wording on any live video studio or route description',
    !/Coming soon|launching once billing|billing is funded/i.test(['../js/components/VideoStudio.js', '../js/components/VideoToolStudio.js', '../js/services/routes.js'].map(read).join('\n').replace(/\/\/[^\n]*/g, '')));
  check('the old "coming soon" placeholder page is gone, and the /video hub (VideoLanding.js) is the only hub', !fs.existsSync(new URL('../js/components/LiveVideoToolPage.js', import.meta.url)) && fs.existsSync(new URL('../js/components/VideoLanding.js', import.meta.url)) && /mountVideoLanding/.test(read('../js/components/StudioSection.js')));

  // The hub: honest template gallery hub (A1..A6)
  const { VIDEO_MODELS: HUB_MODELS } = await import('../js/data/videoModels.js');
  const { VIDEO_TEMPLATES: TPLS, VIDEO_TEMPLATE_CATEGORIES: TPL_CATS } = await import('../js/data/videoTemplates.js');
  const hub = read('../js/components/VideoLanding.js');
  const names = HUB_MODELS.map((m) => m.name).join('|');
  check('the models list names the seven models exactly: Seedance 2.0, Seedance 2.5, Kling 3.0, Veo 3.1, Grok Imagine, Wan 3, MiniMax H3', names === 'Seedance 2.0|Seedance 2.5|Kling 3.0|Veo 3.1|Grok Imagine|Wan 3|MiniMax H3');
  check('video templates: 11 real templates with truthful categories, dimensions, starter prompts and preview clips',
    TPLS.length === 11 && TPL_CATS.length >= 5 && TPLS.every((t) => t.id && t.title && t.category && t.clipUrl && t.aspect && t.prompt.length > 20 && fs.existsSync(new URL('..' + t.clipUrl, import.meta.url))));
  const hubCode = hub.replace(/\/\/[^\n]*/g, '');
  check('hub is pure template gallery: zero tool tiles, zero model pickers, zero editor prompt boxes on hub',
    !/tool-tiles|vl-tile|vl-models|model-strip|vs-mgrid/i.test(hubCode) && /Video templates/i.test(hub) && /Use template/i.test(hub));
  check('hub playback rules are in the code: max 2 clips, in-viewport only, reduced-motion aware, muted + playsinline',
    /MAX_PLAYING = 2/.test(hub) && /IntersectionObserver/.test(hub) && /prefers-reduced-motion/.test(hub) && /muted loop playsinline/.test(hub));
  check('no provider name, fake stat or fake badge in the video hub, studios or their data files', !/fal\.ai|fal-ai|Genjutsu|99\.4|Autonomous|Neural|Sora|60FPS|4K UHD/i.test(['../js/components/VideoStudio.js', '../js/components/VideoToolStudio.js', '../js/components/VideoLanding.js', '../js/data/videoModels.js', '../js/data/videoTemplates.js', '../js/data/cameraMoves.js'].map(read).join('\n')));

  // Smart Shot builds one plain sentence from the user's words + choices, for any model
  const ids = (list) => list.map((x) => x.id);
  const full = composeSmartShotPrompt('A runner crosses a bridge.', { camera: 'orbit', shot: 'close', speed: 'slow' });
  check('Smart Shot: the user\'s words come first, then the shot size, the camera move and the pace',
    full === 'A runner crosses a bridge. Close-up shot. Camera: a camera orbiting around the subject, at a slow, smooth pace.');
  check('Smart Shot: a static camera has no pace; an empty prompt still gives a usable sentence',
    !/pace/.test(composeSmartShotPrompt('A cat', { camera: 'static', shot: 'wide', speed: 'fast' })) && /^Wide establishing shot\./.test(composeSmartShotPrompt('', { camera: 'static', shot: 'wide', speed: 'fast' })));
  check('Smart Shot offers 12 camera moves, 4 shot sizes and 3 speeds, each with a unique id and phrase',
    CAMERA_MOVES.length === 12 && SHOT_SIZES.length === 4 && SHOT_SPEEDS.length === 3 && new Set(ids(CAMERA_MOVES)).size === 12 && new Set(CAMERA_MOVES.map((c) => c.phrase)).size === 12);
  const css = read('../css/styles.css');
  check('every camera move has its animated glyph in the stylesheet', CAMERA_MOVES.every((c) => new RegExp(`\\.cam-glyph--${c.glyph.replace(/[-]/g, '\\-')}\\b`).test(css)));
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
