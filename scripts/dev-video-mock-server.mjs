// Local preview server for the video studios. DRY-RUN ONLY:
//   - refuses to start unless FAL_DRY_RUN=1 is already set in the environment
//   - serves the static site, plus /api/video, /api/video-status, /api/video-upload
//     and stub /api/site + auth + library endpoints, all backed by the REAL job state
//     machine (api/_lib/videoJobs.js) and the REAL start-image check
//     (api/_lib/videoImages.js) with an in-memory database, an in-memory "storage
//     bucket" and a fake credit ledger. No fal.ai call, no Supabase call, no spend.
//   - clips are produced by the sample files in /videos/showcase, after short
//     artificial delays so every stage (queued → rendering → sound → merging)
//     is visible in the UI.
// Prompt tricks for demoing failures: include FAIL_VIDEO or FAIL_SOUND.
// Usage:  FAL_DRY_RUN=1 node scripts/dev-video-mock-server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.FAL_DRY_RUN !== '1') {
  console.error('Refusing to start: FAL_DRY_RUN=1 is not set.');
  process.exit(1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2]) || 4173;
// Sample clips by shape, so a 9:16 or square request comes back looking right.
const SAMPLE_LANDSCAPE = '/videos/showcase/video_01_tokyo_drone.mp4';
const SAMPLE_PORTRAIT = '/videos/showcase/video_03_cyberpunk_portrait.mp4';
const SAMPLE_SQUARE = '/videos/showcase/video_02_sneaker_orbit.mp4';
const USER = 'mock-user-1';
// isOwnedStorageUrl() compares against this, exactly as it does against the real project URL.
process.env.SUPABASE_URL = `http://127.0.0.1:${PORT}`;

const falai = await import('../api/_lib/falai.js');
const { startVideo, startToolJob, settleVideo, JOB_COLUMNS } = await import('../api/_lib/videoJobs.js');
const media = await import('../api/_lib/videoMedia.js');
const { checkInputImage, MAX_INPUT_IMAGE_BYTES, INPUT_IMAGE_TYPES, storagePathFromUrl } = await import('../api/_lib/videoImages.js');
const { inspectImage } = await import('../api/_lib/imageInfo.js');
const { generationKey } = await import('../api/_lib/storage.js');
const { makeDb } = await import('./fake-generations-db.mjs');
const { default: videoHandler } = await import('../api/video.js');
const { default: imageHandler, resolveImageCharge } = await import('../api/image.js');
const { CREDIT_COSTS } = await import('../api/_lib/credits.js');
const { default: imageToolsHandler } = await import('../api/image-tools.js');
const { default: soundHandler } = await import('../api/sound.js');
const { default: soundToolsHandler } = await import('../api/sound-tools.js');

const db = makeDb();
const ledger = { balance: 100 };
const born = new Map(); // requestId -> ms when the fake job was created
const clipOf = new Map(); // requestId -> sample clip path

// In-memory stand-in for the `generations` storage bucket (path -> { bytes, type }).
const storage = new Map();
const publicUrl = (p) => `http://127.0.0.1:${PORT}/storage/v1/object/public/generations/${p}`;
// A small library of "earlier generations": real images from the repo, in the user's folder.
const libraryRows = [];
for (const [i, name] of ['art-cyberpunk-city.jpg', 'cinematic-desert-hero.jpg', 'fashion-editorial-pose.jpg', '3d-product-pedestal.jpg', 'art-watercolor-landscape.jpg', 'cinematic-city-dusk.jpg'].entries()) {
  const key = `${USER}/image-${1759000000000 + i}.jpg`;
  storage.set(key, { bytes: fs.readFileSync(path.join(ROOT, 'template-previews', name)), type: 'image/jpeg' });
  libraryRows.push({ id: `lib-${i}`, type: 'image', prompt: name.replace(/[-.]/g, ' ').replace(/ jpg$/, ''), output_url: publicUrl(key), status: 'complete', credits_spent: 1, created_at: new Date(Date.now() - i * 3600e3).toISOString() });
}

// Screenshot states for the hub: ?mode=empty (a signed-in user with nothing yet) or ?mode=videos (ten finished videos).
let libraryMode = 'default';
const manyVideos = fs.readdirSync(path.join(ROOT, 'videos/showcase')).filter((f) => f.endsWith('.mp4')).slice(0, 10).map((f, i) => ({
  id: `vid-${i}`, type: 'video', prompt: ['A slow aerial shot over a misty valley', 'Neon street in the rain', 'Close-up of a coffee cup, steam rising', 'A lone astronaut in a red desert', 'Sneaker orbit on a dark floor'][i % 5],
  output_url: `/videos/showcase/${f}`, status: 'complete', credits_spent: 12, created_at: new Date(Date.now() - i * 1800e3).toISOString(),
}));
let lastEdit = null;
// Same screening the real createSignedImageUpload() does, but the "signed URL" points back at this server.
function uploadUrl(b, prefix) {
  const { contentType, size } = b;
  const kind = b.kind === 'video' || b.kind === 'audio' ? b.kind : 'image';
  const rules = {
    image: { types: INPUT_IMAGE_TYPES, max: MAX_INPUT_IMAGE_BYTES, wrong: 'Only JPG, PNG or WebP images can be used.', big: 'That image is larger than 10 MB. Choose a smaller file.' },
    video: { types: media.TOOL_VIDEO_TYPES, max: media.TOOL_MAX_VIDEO_BYTES, wrong: 'Only MP4 or MOV videos can be used.', big: 'That video is larger than 50 MB. Choose a smaller file.' },
    audio: { types: media.TOOL_AUDIO_TYPES, max: media.TOOL_MAX_AUDIO_BYTES, wrong: 'Only MP3, WAV or M4A audio can be used.', big: 'That audio file is larger than 10 MB. Choose a smaller file.' },
  }[kind];
  if (!rules.types.includes(contentType)) return [400, { error: rules.wrong }];
  if (!Number.isFinite(size) || size <= 0) return [400, { error: 'Could not read the file size.' }];
  if (size > rules.max) return [400, { error: rules.big }];
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a' }[contentType];
  const pre = kind === 'video' ? 'tool-video' : kind === 'audio' ? 'tool-audio' : prefix;
  const key = generationKey(USER, `${pre}-${Math.random().toString(36).slice(2, 8)}`, ext);
  return [200, { uploadUrl: `http://127.0.0.1:${PORT}/mock-upload/${encodeURIComponent(key)}`, publicUrl: publicUrl(key), path: key }];
}

// Create Image stand-ins by aspect: real images of the right shape.
const IMAGE_BY_SHAPE = {};
for (const [shape, file, name] of [['16:9', 'videos/showcase/posters/video_01_tokyo_drone.jpg', 'image-1759100000001.jpg'], ['9:16', 'videos/showcase/posters/video_03_cyberpunk_portrait.jpg', 'image-1759100000002.jpg'], ['1:1', 'template-previews/art-cyberpunk-city.jpg', 'image-1759100000003.jpg']]) {
  storage.set(`${USER}/${name}`, { bytes: fs.readFileSync(path.join(ROOT, file)), type: 'image/jpeg' });
  IMAGE_BY_SHAPE[shape] = publicUrl(`${USER}/${name}`);
}
libraryRows.push({ id: 'lib-video', type: 'video', prompt: 'a finished video', output_url: SAMPLE_LANDSCAPE, status: 'complete', credits_spent: 12, created_at: new Date().toISOString() });
let lastImage = null;

const mediaIo = {
  size: async (p) => storage.get(p)?.bytes.length ?? null,
  read: async (p, o, l) => storage.get(p).bytes.subarray(o, o + l),
  remove: async (p) => { storage.delete(p); },
};

const age = (h) => Date.now() - (born.get(h.requestId) || 0);
const deps = {
  db,
  deduct: async (_u, amount) => {
    if (ledger.balance < amount) return { success: false, amount };
    ledger.balance -= amount;
    return { success: true, amount };
  },
  refund: async (_u, amount) => { ledger.balance += amount; console.log(`[mock] refunded ${amount} credits -> ${ledger.balance}`); },
  startVideo: async (e, i) => {
    const h = await falai.startVideoJob(e, i);
    born.set(h.requestId, Date.now());
    // Pick the sample by shape: from the requested aspect (text mode) or from the start image (image mode).
    let ratio = i.aspect_ratio === '9:16' ? 0.5625 : 16 / 9;
    if (i.image_url || i.start_image_url) {
      const bytes = storage.get(storagePathFromUrl(i.image_url || i.start_image_url))?.bytes;
      const info = bytes && inspectImage(bytes);
      if (info) ratio = info.width / info.height;
    }
    clipOf.set(h.requestId, ratio < 0.85 ? SAMPLE_PORTRAIT : ratio < 1.25 ? SAMPLE_SQUARE : SAMPLE_LANDSCAPE);
    return h;
  },
  startSound: async (a) => {
    if (/FAIL_SOUND/.test(a.text || '')) throw new Error('mock sound failure');
    const h = await falai.startSoundEffectsJob(a); born.set(h.requestId, Date.now()); return h;
  },
  startMusic: async (a) => { const h = await falai.startMiniMaxMusic(a); born.set(h.requestId, Date.now()); return h; },
  startMerge: async (a) => { const h = await falai.startMergeAudioVideo(a); born.set(h.requestId, Date.now()); return h; },
  checkVideo: async (h) => {
    if (age(h) < 7000) return { state: 'pending', stage: age(h) < 2500 ? 'queued' : 'rendering' };
    return { state: 'completed', video: { url: clipOf.get(h.requestId) || SAMPLE_LANDSCAPE } };
  },
  checkAudio: async (h) => (age(h) < 4000 ? { state: 'pending' } : { state: 'completed', audio: { url: 'https://dry-run.invalid/mock.mp3' } }),
  checkImage: (url, userId) => checkInputImage(url, userId, {
    download: async (p) => storage.get(p)?.bytes ?? null,
    remove: async (p) => { storage.delete(p); },
  }),
  checkClip: (url, userId, limits) => media.checkInputVideo(url, userId, mediaIo, limits),
  checkVoice: (url, userId) => media.checkInputAudio(url, userId, mediaIo),
  cancel: async () => {},
  rehost: async (u) => u,
  now: () => Date.now(),
  log: (...a) => console.log('[mock]', ...a),
  info: (...a) => console.log(...a),
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon' };

function send(res, code, body, type = 'application/json', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}
async function readJson(req) {
  try { return JSON.parse((await readBody(req)).toString() || '{}'); } catch { return {}; }
}

// Minimal Vercel-style response for calling the REAL api/video.js handler (GET only).
function vercelRes(res) {
  const r = { statusCode: 200, setHeader: (k, v) => res.setHeader(k, v), status(c) { r.statusCode = c; return r; }, json(o) { send(res, r.statusCode, o); }, end() { res.end(); } };
  return r;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;

  try {
    if (p === '/api/site') return send(res, 200, { supabaseUrl: `http://127.0.0.1:${PORT}`, supabaseAnonKey: 'mock-anon-key' });
    if (p === '/api/billing' && req.method === 'GET') return send(res, 200, { credits: ledger.balance, max: 100, plan: 'free' });
    if (p.startsWith('/auth/v1/user')) return send(res, 200, { id: USER, email: 'demo@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} });
    if (p.startsWith('/auth/v1/')) return send(res, 200, {});
    if (p === '/__debug/library') { libraryMode = url.searchParams.get('mode') || 'default'; return send(res, 200, { libraryMode }); }
    if (p === '/rest/v1/generations' && req.method === 'GET') return send(res, 200, libraryMode === 'empty' ? [] : libraryMode === 'videos' ? [...manyVideos, ...libraryRows] : libraryRows);
    if (p.startsWith('/rest/v1/')) return send(res, 200, []);

    // ── storage: signed upload target, and public reads ──
    if (p.startsWith('/mock-upload/') && req.method === 'PUT') {
      const key = decodeURIComponent(p.slice('/mock-upload/'.length));
      const bytes = await readBody(req);
      storage.set(key, { bytes, type: req.headers['content-type'] || 'application/octet-stream' });
      return send(res, 200, { Key: key });
    }
    if (p.startsWith('/storage/v1/object/public/generations/')) {
      const f = storage.get(decodeURIComponent(p.slice('/storage/v1/object/public/generations/'.length)));
      return f ? send(res, 200, f.bytes, f.type) : send(res, 404, { error: 'not found' });
    }

    // Edit Image stand-in: signed upload + a transform that just records what the client sent.
    if (p === '/api/image-tools' && req.method === 'POST') {
      if (!req.headers.authorization) return send(res, 401, { error: 'Sign in to transform images.' });
      const b = await readJson(req);
      if (b.action === 'upload-url') return send(res, ...uploadUrl(b, 'image-input'));
      lastEdit = { tool: b.tool, prompt: b.prompt, sourceImageUrl: b.sourceImageUrl || null, imageB64Bytes: b.imageB64 ? b.imageB64.length : 0, quality: b.quality };
      console.log('[mock] edit request', JSON.stringify(lastEdit));
      const key = `${USER}/image-1759000000000.jpg`;
      return send(res, 200, { imageUrl: publicUrl(key), credits_deducted: 2 });
    }
    // price tables are read-only GETs of the real handlers, so the studios show the server's real numbers
    const getQuery = Object.fromEntries(url.searchParams);
    if (p === '/api/image-tools' && req.method === 'GET') return imageToolsHandler({ method: 'GET', headers: {}, query: getQuery }, vercelRes(res));
    if (p === '/api/sound' && req.method === 'GET') return soundHandler({ method: 'GET', headers: {}, query: getQuery }, vercelRes(res));
    if (p === '/api/sound-tools' && req.method === 'GET') return soundToolsHandler({ method: 'GET', headers: {}, query: getQuery }, vercelRes(res));
    if (p === '/api/image' && req.method === 'GET') return imageHandler({ method: 'GET', headers: {}, query: {} }, vercelRes(res));
    if (p === '/api/image' && req.method === 'POST') {
      if (!req.headers.authorization) return send(res, 401, { error: 'Sign in to generate images.' });
      const b = await readJson(req);
      const charge = resolveImageCharge(b.quality || 'standard', b.resolution);
      if (!charge.ok) return send(res, 400, { error: charge.error });
      const amount = (CREDIT_COSTS[charge.creditType] ?? 1) + charge.extra;
      lastImage = { quality: b.quality, requestedResolution: b.resolution, providerResolution: charge.providerResolution, creditsCharged: amount, aspect: b.aspect_ratio };
      console.log('[mock] image request', JSON.stringify(lastImage));
      if (ledger.balance < amount) return send(res, 402, { error: 'Not enough credits' });
      ledger.balance -= amount;
      return send(res, 200, { imageUrl: IMAGE_BY_SHAPE[b.aspect_ratio] || IMAGE_BY_SHAPE['1:1'], credits_deducted: amount });
    }
    if (p === '/__debug/last-image') return send(res, 200, lastImage || {});
    if (p === '/__debug/last-edit') return send(res, 200, lastEdit || {});

    if (p === '/api/video' && req.method === 'GET') return videoHandler({ method: 'GET', headers: {}, query: {} }, vercelRes(res));

    if (p === '/api/video' && req.method === 'POST') {
      if (!req.headers.authorization) return send(res, 401, { error: 'Sign in to generate videos.' });
      const b = await readJson(req);
      if (b.action === 'upload-url') return send(res, ...uploadUrl(b, 'video-input'));
      if (b.action === 'inspect') {
        const checked = b.kind === 'video' ? await media.checkInputVideo(b.url, USER, mediaIo)
          : b.kind === 'audio' ? await media.checkInputAudio(b.url, USER, mediaIo)
            : await checkInputImage(b.url, USER, { download: async (p) => storage.get(p)?.bytes ?? null, remove: async (p) => { storage.delete(p); } });
        return checked.ok ? send(res, 200, checked) : send(res, checked.httpStatus, { error: checked.error });
      }
      if (b.tool !== undefined) {
        const r = await startToolJob({
          userId: USER, tool: b.tool, prompt: String(b.prompt || '').trim(),
          videoUrl: b.videoUrl || null, imageUrl: b.imageUrl || null, audioUrl: b.audioUrl || null, referenceImageUrl: b.referenceImageUrl || null,
          options: b.options && typeof b.options === 'object' ? b.options : {},
        }, deps);
        return r.ok ? send(res, 202, { generationId: r.generationId, credits_deducted: r.credits_deducted }) : send(res, r.httpStatus, { error: r.error });
      }
      const r = await startVideo({
        userId: USER, model: b.model, mode: b.mode === 'image' ? 'image' : 'text', prompt: String(b.prompt || ''),
        aspectRatio: b.aspectRatio || '16:9', duration: b.duration, resolution: b.resolution, imageUrl: b.imageUrl || null,
        withAudio: b.withAudio === true, soundType: b.soundType === 'music' ? 'music' : 'effects', soundPrompt: String(b.soundPrompt || ''),
      }, deps);
      return r.ok ? send(res, 202, { generationId: r.generationId, credits_deducted: r.credits_deducted }) : send(res, r.httpStatus, { error: r.error });
    }

    if (p === '/api/video-status' && req.method === 'GET') {
      if (!req.headers.authorization) return send(res, 401, { error: 'Sign in to continue.' });
      const id = url.searchParams.get('generationId');
      const row = (await db.from('generations').select(JOB_COLUMNS).eq('id', id).maybeSingle()).data;
      if (!row) return send(res, 404, { error: 'Video not found.' });
      // FAIL_VIDEO demo: the fake provider reports the job as failed once "rendering".
      const failing = /FAIL_VIDEO/.test(row.prompt || '');
      const d = failing ? { ...deps, checkVideo: async (h) => (age(h) < 5000 ? { state: 'pending', stage: 'rendering' } : { state: 'failed', error: new Error('mock model failure') }) } : deps;
      return send(res, 200, await settleVideo(row, d));
    }

    if (p.startsWith('/api/')) return send(res, 404, { error: 'Not mocked' });

    // Static files; unknown extension-less paths are SPA routes.
    let file = path.join(ROOT, decodeURIComponent(p));
    if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (path.extname(p)) return send(res, 404, 'Not found', 'text/plain');
      file = path.join(ROOT, 'index.html');
    }
    const ext = path.extname(file).toLowerCase();
    const stat = fs.statSync(file);
    const range = req.headers.range;
    if (range && ext === '.mp4') {
      const [s, e] = range.replace('bytes=', '').split('-');
      const start = Number(s) || 0;
      const end = e ? Number(e) : stat.size - 1;
      res.writeHead(206, { 'Content-Type': MIME[ext], 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    console.error('[mock] error', err);
    send(res, 500, { error: 'mock server error' });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`[mock] dry-run preview on http://127.0.0.1:${PORT}  (FAL_DRY_RUN=1, no network to fal/Supabase)`));
