// Local preview server for the Text to Video studio. DRY-RUN ONLY:
//   - refuses to start unless FAL_DRY_RUN=1 is already set in the environment
//   - serves the static site, plus /api/video, /api/video-status and a stub
//     /api/site + auth endpoints, all backed by the REAL job state machine
//     (api/_lib/videoJobs.js) with an in-memory database and a fake credit
//     ledger. No fal.ai call, no Supabase call, no real spend.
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
const SAMPLE_VIDEO = '/videos/showcase/video_01_tokyo_drone.mp4';

const falai = await import('../api/_lib/falai.js');
const { startVideo, settleVideo, JOB_COLUMNS } = await import('../api/_lib/videoJobs.js');
const { makeDb } = await import('./fake-generations-db.mjs');
const { default: videoHandler } = await import('../api/video.js');

const db = makeDb();
const ledger = { balance: 100 };
const born = new Map(); // requestId -> ms when the fake job was created
const USER = 'mock-user-1';

const age = (h) => Date.now() - (born.get(h.requestId) || 0);
const deps = {
  db,
  deduct: async (_u, amount) => {
    if (ledger.balance < amount) return { success: false, amount };
    ledger.balance -= amount;
    return { success: true, amount };
  },
  refund: async (_u, amount) => { ledger.balance += amount; console.log(`[mock] refunded ${amount} credits -> ${ledger.balance}`); },
  startVideo: async (e, i) => { const h = await falai.startVideoJob(e, i); born.set(h.requestId, Date.now()); h.failVideo = /FAIL_VIDEO/.test(i.prompt || ''); return h; },
  startSound: async (a) => {
    if (/FAIL_SOUND/.test(a.text || '')) throw new Error('mock sound failure');
    const h = await falai.startSoundEffectsJob(a); born.set(h.requestId, Date.now()); return h;
  },
  startMusic: async (a) => { const h = await falai.startMiniMaxMusic(a); born.set(h.requestId, Date.now()); return h; },
  startMerge: async (a) => { const h = await falai.startMergeAudioVideo(a); born.set(h.requestId, Date.now()); return h; },
  checkVideo: async (h) => {
    if (age(h) < 7000) return { state: 'pending', stage: age(h) < 2500 ? 'queued' : 'rendering' };
    return { state: 'completed', video: { url: SAMPLE_VIDEO } };
  },
  checkAudio: async (h) => (age(h) < 4000 ? { state: 'pending' } : { state: 'completed', audio: { url: 'https://dry-run.invalid/mock.mp3' } }),
  cancel: async () => {},
  rehost: async (u) => u,
  now: () => Date.now(),
  log: (...a) => console.log('[mock]', ...a),
  info: (...a) => console.log(...a),
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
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
    if (p.startsWith('/auth/v1/user')) return send(res, 200, { id: USER, email: 'demo@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} });
    if (p.startsWith('/auth/v1/')) return send(res, 200, {});
    if (p.startsWith('/rest/v1/')) return send(res, 200, []);

    if (p === '/api/video' && req.method === 'GET') return videoHandler({ method: 'GET', headers: {}, query: {} }, vercelRes(res));

    if (p === '/api/video' && req.method === 'POST') {
      if (!req.headers.authorization) return send(res, 401, { error: 'Sign in to generate videos.' });
      const b = await readJson(req);
      const r = await startVideo({
        userId: USER, model: b.model, prompt: String(b.prompt || ''), aspectRatio: b.aspectRatio || '16:9',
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
