/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/storage.js — persists generated media to Supabase Storage.
// Veo's returned video URI can expire, so video generations get downloaded
// and re-hosted here rather than serving the raw Google URI to users.
import { getSupabase } from './supabase.js';

const BUCKET = 'generations';

// The per-user folder every one of this user's files lives in.
function userFolder(userId) {
  return userId.replace(/[^a-zA-Z0-9:_-]/g, '_');
}

export function generationKey(userId, type, ext) {
  return `${userFolder(userId)}/${type}-${Date.now()}.${ext}`;
}

/**
 * True only if `url` is a public file inside THIS user's own folder of our own
 * generations bucket — i.e. something generationKey() produced for them (a
 * Create Image result, an earlier edit's output, ...). Used to accept a
 * client-supplied source image URL for "Refine this image" without letting a
 * user point the server at someone else's file or at an arbitrary address
 * (the URL is later fetched server-side by the edit provider).
 *
 * Deliberately strict: same origin as our Supabase project (so a lookalike
 * host like <project>.supabase.co.evil.com fails), no userinfo/query/hash, the
 * exact bucket + user-folder prefix, and a single plain filename after it —
 * no slashes, dots-only segments, or percent-encoded traversal.
 */
export function isOwnedStorageUrl(url, userId, supabaseUrl = process.env.SUPABASE_URL) {
  try {
    if (typeof url !== 'string' || url.length > 2048 || !supabaseUrl || typeof userId !== 'string' || !userId) return false;
    const u = new URL(url);
    if (u.origin !== new URL(supabaseUrl).origin) return false;
    if (u.username || u.password || u.search || u.hash) return false;
    // Reject encoded dots/slashes/backslashes outright rather than decoding
    // and hoping every later hop decodes them the same way.
    if (/%2e|%2f|%5c/i.test(u.pathname)) return false;
    const prefix = `/storage/v1/object/public/generations/${userFolder(userId)}/`;
    if (!u.pathname.startsWith(prefix)) return false;
    const filename = u.pathname.slice(prefix.length);
    return /^[A-Za-z0-9._-]+$/.test(filename) && !filename.includes('..');
  } catch {
    return false;
  }
}

export async function uploadBuffer(buffer, key, contentType) {
  const supabase = getSupabase();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(key, buffer, { contentType, upsert: false });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
  return data.publicUrl;
}

// Maps a result's content-type to a file extension. Was image-only
// (defaulting anything non-jpeg to 'png') until the Sound section added
// audio results — an audio/mpeg file falling through to that default would
// have been silently uploaded as "clip-172839.png", which is exactly the
// kind of wrong-but-plausible bug that's easy to miss since the upload
// itself never errors. type === 'audio' branches into its own mime map with
// its own 'mp3' default (every current Sound model — MiniMax Music,
// ElevenLabs Music/TTS/Sound Effects — defaults to mp3 output); anything
// else keeps the original image behavior unchanged.
function extensionFor(type, contentType) {
  if (type === 'video') return contentType.includes('webm') ? 'webm' : 'mp4';
  if (type === 'audio') {
    if (contentType.includes('wav')) return 'wav';
    if (contentType.includes('flac')) return 'flac';
    if (contentType.includes('ogg') || contentType.includes('opus')) return 'ogg';
    return 'mp3';
  }
  return contentType.includes('jpeg') || contentType.includes('jpg') ? 'jpg' : 'png';
}

/**
 * Re-hosts a fal.ai result (image or audio) to Supabase Storage. Two
 * distinct failure modes, handled differently on purpose:
 *
 * 1. The source (falResultUrl) itself is unreachable (dead/expired URL, or a
 *    network error) — retried once, then thrown as FAL_RESULT_UNREACHABLE.
 *    Callers must treat this as a genuine failure (refund/don't charge,
 *    honest error) rather than silently serving a dead URL as success.
 * 2. The source fetch succeeds (the result is confirmed real) but our own
 *    upload to Supabase fails — falls back to serving fal.ai's direct URL
 *    rather than failing the whole request, so a hosting hiccup on our side
 *    never costs the user a result they legitimately got.
 *
 * @param {string} falResultUrl
 * @param {string} userId
 * @param {string} type 'image' | 'audio' | 'video' (default content-type fallback + extension differ — see extensionFor())
 * @param {string} [logScope] prefix for the console.warn on an upload-side fallback
 */
export async function rehostFalResult(falResultUrl, userId, type, logScope = 'storage') {
  let fileRes = null;
  let lastErr = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(falResultUrl);
      if (res.ok) {
        fileRes = res;
        break;
      }
      lastErr = new Error(`fal.ai result URL returned HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
  }

  if (!fileRes) {
    const err = lastErr || new Error('fal.ai result URL fetch failed');
    err.code = 'FAL_RESULT_UNREACHABLE';
    throw err;
  }

  try {
    const arrBuf = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrBuf);
    const contentType = fileRes.headers.get('content-type') || (type === 'audio' ? 'audio/mpeg' : type === 'video' ? 'video/mp4' : 'image/png');
    const ext = extensionFor(type, contentType);
    const key = generationKey(userId, type, ext);
    return await uploadBuffer(buffer, key, contentType);
  } catch (uploadErr) {
    console.warn(`[${logScope}] re-hosting fal.ai result to Supabase storage failed, using direct URL:`, uploadErr.message);
    return falResultUrl;
  }
}
