/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/storage.js — persists generated media to Supabase Storage.
// Veo's returned video URI can expire, so video generations get downloaded
// and re-hosted here rather than serving the raw Google URI to users.
import { getSupabase } from './supabase.js';

const BUCKET = 'generations';

export function generationKey(userId, type, ext) {
  const safeId = userId.replace(/[^a-zA-Z0-9:_-]/g, '_');
  return `${safeId}/${type}-${Date.now()}.${ext}`;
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
 * @param {string} type 'image' | 'audio' (default content-type fallback + extension differ — see extensionFor())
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
    const contentType = fileRes.headers.get('content-type') || (type === 'audio' ? 'audio/mpeg' : 'image/png');
    const ext = extensionFor(type, contentType);
    const key = generationKey(userId, type, ext);
    return await uploadBuffer(buffer, key, contentType);
  } catch (uploadErr) {
    console.warn(`[${logScope}] re-hosting fal.ai result to Supabase storage failed, using direct URL:`, uploadErr.message);
    return falResultUrl;
  }
}
