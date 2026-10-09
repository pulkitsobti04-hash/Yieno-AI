/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/videoMedia.js — the uploaded VIDEO and AUDIO files the video tools take
// (Edit Video, Motion Sync, Lip Sync, Relight).
//
// Same rule as the start image for Image to Video (api/_lib/videoImages.js): the browser
// sends the file straight into the user's own folder of the `generations` bucket through a
// signed upload URL, and the job request carries only that file's public URL. Everything
// that matters is then checked HERE, on the server, from the file's real bytes, BEFORE any
// job row, credit or fal call exists:
//   1. the URL must be inside THIS user's own folder (isOwnedStorageUrl);
//   2. the size is read from storage, not trusted from the client;
//   3. the bytes must really be an MP4/MOV (or WAV/MP3/M4A for audio) — a declared
//      Content-Type is never believed;
//   4. the clip's real length comes from the file's own header (the MP4 `mvhd` box). The
//      price of every tool is per second of video, so this number — not anything the browser
//      says — decides what is charged.
//
// Only the few KB that matter are read (HTTP Range requests: the box headers and the `moov`
// box), never the whole file.
import { isOwnedStorageUrl } from './storage.js';
import { storagePathFromUrl } from './videoImages.js';

export const TOOL_MAX_VIDEO_BYTES = 50 * 1024 * 1024;   // = Supabase's project-wide upload limit on the free plan
export const TOOL_MIN_SECONDS = 3;
export const TOOL_MAX_SECONDS = 15;
export const TOOL_MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const TOOL_MIN_AUDIO_SECONDS = 1;
export const TOOL_MAX_AUDIO_SECONDS = 60;
export const TOOL_VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
export const TOOL_AUDIO_TYPES = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a'];

const BUCKET = 'generations';
const MAX_MOOV_BYTES = 16 * 1024 * 1024;

// ── MP4 / MOV ───────────────────────────────────────────────────────────

/** Child boxes of a buffer that holds a run of boxes. */
function* boxes(buf) {
  let pos = 0;
  while (pos + 8 <= buf.length) {
    let len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    let header = 8;
    if (len === 1) {
      if (pos + 16 > buf.length) return;
      len = Number(buf.readBigUInt64BE(pos + 8));
      header = 16;
    } else if (len === 0) {
      len = buf.length - pos;
    }
    if (len < header || pos + len > buf.length) return;
    yield { type, body: buf.subarray(pos + header, pos + len) };
    pos += len;
  }
}

function parseMoov(moov) {
  let seconds = null;
  let video = null;
  let hasAudio = false;
  for (const box of boxes(moov)) {
    if (box.type === 'mvhd') {
      const b = box.body;
      const v = b[0];
      const timescale = v === 1 ? b.readUInt32BE(20) : b.readUInt32BE(12);
      const duration = v === 1 ? Number(b.readBigUInt64BE(24)) : b.readUInt32BE(16);
      if (timescale > 0 && Number.isFinite(duration)) seconds = duration / timescale;
    } else if (box.type === 'trak') {
      let tkhd = null;
      let handler = null;
      for (const t of boxes(box.body)) {
        if (t.type === 'tkhd') tkhd = t.body;
        if (t.type === 'mdia') {
          for (const m of boxes(t.body)) {
            if (m.type === 'hdlr' && m.body.length >= 12) handler = m.body.toString('latin1', 8, 12);
          }
        }
      }
      if (handler === 'vide' && tkhd && !video) {
        const off = tkhd[0] === 1 ? 88 : 76;
        if (tkhd.length >= off + 8) video = { width: Math.round(tkhd.readUInt32BE(off) / 65536), height: Math.round(tkhd.readUInt32BE(off + 4) / 65536) };
      }
      if (handler === 'soun') hasAudio = true;
    }
  }
  return { seconds, video, hasAudio };
}

/**
 * @param {(offset: number, length: number) => Promise<Buffer>} read  ranged read of the stored file
 * @param {number} size  the file's real size in bytes
 * @returns {Promise<null | { brand: string, seconds: number|null, video: {width:number,height:number}|null, hasAudio: boolean }>}
 */
export async function readMp4Info(read, size) {
  let pos = 0;
  let brand = '';
  for (let hops = 0; hops < 24 && pos + 8 <= size; hops += 1) {
    const h = await read(pos, 16);
    if (!h || h.length < 8) return null;
    let len = h.readUInt32BE(0);
    const type = h.toString('latin1', 4, 8);
    let header = 8;
    if (len === 1) {
      if (h.length < 16) return null;
      len = Number(h.readBigUInt64BE(8));
      header = 16;
    } else if (len === 0) {
      len = size - pos;
    }
    if (len < header) return null;
    if (hops === 0 && type !== 'ftyp') return null;           // an MP4/MOV starts with ftyp (or a QuickTime wide/free box; both are rare — refuse rather than guess)
    if (type === 'ftyp') brand = (await read(pos + 8, 4)).toString('latin1');
    if (type === 'moov') {
      if (len > MAX_MOOV_BYTES) return null;
      const moov = await read(pos, len);
      if (!moov || moov.length < len) return null;
      return { brand, ...parseMoov(moov.subarray(header)) };
    }
    pos += len;
  }
  return null;
}

// ── audio ───────────────────────────────────────────────────────────────

/** WAV: seconds from the fmt + data chunks; MP3: recognised, length unknown (null). */
export function inspectAudioHead(head) {
  if (head.length >= 12 && head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WAVE') {
    let pos = 12;
    let byteRate = 0;
    while (pos + 8 <= head.length) {
      const id = head.toString('latin1', pos, pos + 4);
      const len = head.readUInt32LE(pos + 4);
      if (id === 'fmt ' && pos + 20 <= head.length) byteRate = head.readUInt32LE(pos + 16);
      if (id === 'data') return { type: 'audio/wav', seconds: byteRate > 0 && len > 0 && len < 0xfffffff0 ? len / byteRate : null, dataFrom: pos + 8, byteRate };
      pos += 8 + len + (len % 2);
    }
    return { type: 'audio/wav', seconds: null };
  }
  if (head.length >= 3 && head.toString('latin1', 0, 3) === 'ID3') return { type: 'audio/mpeg', seconds: null };
  if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return { type: 'audio/mpeg', seconds: null };
  return null;
}

// ── storage access (injectable for tests) ────────────────────────────────

function publicUrlFor(path) {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

async function defaultSize(path) {
  const res = await fetch(publicUrlFor(path), { method: 'HEAD', signal: AbortSignal.timeout(10000) });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`size lookup failed (${res.status})`);
  const n = Number(res.headers.get('content-length'));
  return Number.isFinite(n) ? n : null;
}

async function defaultRead(path, offset, length) {
  const res = await fetch(publicUrlFor(path), {
    headers: { Range: `bytes=${offset}-${offset + length - 1}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`range read failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  // A server that ignored Range sent the whole file: take the slice we asked for.
  return res.status === 206 ? buf : buf.subarray(offset, offset + length);
}

async function defaultRemove(path) {
  const { getSupabase } = await import('./supabase.js');
  await getSupabase().storage.from(BUCKET).remove([path]);
}

const reject = (error) => ({ ok: false, httpStatus: 400, error });
const unavailable = () => ({ ok: false, httpStatus: 503, error: 'Could not read your file right now. Please try again. You have not been charged.' });

async function locate(url, userId, io, label) {
  if (typeof url !== 'string' || !isOwnedStorageUrl(url, userId)) return { error: reject(`That ${label} was not found in your account. Upload it again.`) };
  const path = storagePathFromUrl(url);
  if (!path) return { error: reject(`That ${label} was not found in your account.`) };
  const size = io.size || defaultSize;
  const read = io.read ? (o, l) => io.read(path, o, l) : (o, l) => defaultRead(path, o, l);
  let bytes;
  try {
    bytes = await size(path);
  } catch (err) {
    console.error('[video-media] size lookup failed —', err?.message || err);
    return { error: unavailable() };
  }
  if (bytes == null) return { error: reject(`That ${label} was not found. Upload it again.`) };
  return { path, bytes, read };
}

const isJunkUpload = (path) => /^(tool-video|tool-audio)-/.test(path.split('/').pop());

/**
 * Checks an uploaded video from its real bytes.
 * @returns {Promise<{ ok: true, type: string, seconds: number, billedSeconds: number, width: number|null, height: number|null, bytes: number } | { ok: false, httpStatus: number, error: string }>}
 */
export async function checkInputVideo(url, userId, io = {}, { minSeconds = TOOL_MIN_SECONDS, maxSeconds = TOOL_MAX_SECONDS, maxBytes = TOOL_MAX_VIDEO_BYTES } = {}) {
  const found = await locate(url, userId, io, 'video');
  if (found.error) return found.error;
  const { path, bytes, read } = found;
  const remove = io.remove || defaultRemove;
  const discard = async (message) => {
    if (isJunkUpload(path)) await remove(path).catch(() => {});
    return reject(message);
  };

  if (bytes > maxBytes) return discard(`That video is larger than ${Math.round(maxBytes / 1048576)} MB. Choose a smaller file.`);
  let info;
  try {
    info = await readMp4Info(read, bytes);
  } catch (err) {
    console.error('[video-media] read failed —', err?.message || err);
    return unavailable();
  }
  if (!info || !info.video || info.seconds == null) return discard('Only MP4 or MOV videos can be used. Export your clip as MP4 and try again.');
  if (info.seconds < minSeconds - 0.05) return discard(`That clip is too short (${info.seconds.toFixed(1)}s). Use one that is at least ${minSeconds} seconds.`);
  if (info.seconds > maxSeconds + 0.05) return discard(`That clip is too long (${Math.round(info.seconds)}s). The longest clip allowed is ${maxSeconds} seconds.`);
  return {
    ok: true,
    type: info.brand === 'qt  ' ? 'video/quicktime' : 'video/mp4',
    seconds: info.seconds,
    // Rounded UP to whole seconds, but a clip that is 0.1 s over (5.04 s, 10.03 s: normal encoder padding) is not
    // billed a whole extra second.
    billedSeconds: Math.min(maxSeconds, Math.max(minSeconds, Math.ceil(info.seconds - 0.1))),
    width: info.video.width || null,
    height: info.video.height || null,
    bytes,
  };
}

/** Checks an uploaded voice/audio file. */
export async function checkInputAudio(url, userId, io = {}, { maxBytes = TOOL_MAX_AUDIO_BYTES } = {}) {
  const found = await locate(url, userId, io, 'audio file');
  if (found.error) return found.error;
  const { path, bytes, read } = found;
  const remove = io.remove || defaultRemove;
  const discard = async (message) => {
    if (isJunkUpload(path)) await remove(path).catch(() => {});
    return reject(message);
  };
  if (bytes > maxBytes) return discard(`That audio file is larger than ${Math.round(maxBytes / 1048576)} MB. Choose a smaller file.`);
  let head;
  try {
    head = await read(0, Math.min(bytes, 65536));
  } catch (err) {
    console.error('[video-media] audio read failed —', err?.message || err);
    return unavailable();
  }
  let type = null;
  let seconds = null;
  const raw = inspectAudioHead(head);
  if (raw) ({ type, seconds } = raw);
  else if (head.length >= 12 && head.toString('latin1', 4, 8) === 'ftyp') {
    try {
      const m = await readMp4Info(read, bytes);
      if (m && m.seconds != null) { type = 'audio/mp4'; seconds = m.seconds; }
    } catch (err) {
      console.error('[video-media] m4a read failed —', err?.message || err);
      return unavailable();
    }
  }
  if (!type) return discard('Only MP3, WAV or M4A audio can be used.');
  if (seconds != null && seconds < TOOL_MIN_AUDIO_SECONDS - 0.05) return discard('That audio clip is too short. Use one that is at least 1 second.');
  if (seconds != null && seconds > TOOL_MAX_AUDIO_SECONDS + 0.05) return discard(`That audio clip is too long (${Math.round(seconds)}s). The longest allowed is ${TOOL_MAX_AUDIO_SECONDS} seconds.`);
  return { ok: true, type, seconds, bytes };
}
