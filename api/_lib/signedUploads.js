/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/signedUploads.js — step 1 of "the user picks an image from their computer"
// for Image to Video and Edit Image.
//
// A Vercel function can't receive a 10 MB request body, and shrinking the picture to
// fit is exactly what ruined edit quality (see api/image-tools.js). So the browser
// sends the ORIGINAL FILE straight into storage using a short-lived signed upload URL
// created here, inside the signed-in user's OWN folder of the `generations` bucket.
//
// This lives in _lib (not as its own api/*.js file) on purpose: Vercel's Hobby plan
// allows 12 serverless functions per deployment and this project is already at the
// limit, so api/video.js and api/image-tools.js each expose it as
// POST { action: 'upload-url', contentType, size }.
//
// Only the DECLARED type and size are screened here, to stop obviously wrong files
// early. The authoritative check is made later on the real bytes — see
// api/_lib/videoImages.js (checkInputImage).
import { generationKey } from './storage.js';
import { getSupabase } from './supabase.js';
import { MAX_INPUT_IMAGE_BYTES, INPUT_IMAGE_TYPES } from './videoImages.js';
import { TOOL_MAX_VIDEO_BYTES, TOOL_VIDEO_TYPES, TOOL_MAX_AUDIO_BYTES, TOOL_AUDIO_TYPES } from './videoMedia.js';

const EXT = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a',
};

// What each kind of upload may be. The declared type/size only screens out obviously wrong files
// early; the real check is made later on the stored bytes (videoImages.js / videoMedia.js).
const KINDS = {
  image: { types: INPUT_IMAGE_TYPES, max: MAX_INPUT_IMAGE_BYTES, wrongType: 'Only JPG, PNG or WebP images can be used.', tooBig: 'That image is larger than 10 MB. Choose a smaller file.', noun: 'image' },
  video: { types: TOOL_VIDEO_TYPES, max: TOOL_MAX_VIDEO_BYTES, wrongType: 'Only MP4 or MOV videos can be used.', tooBig: `That video is larger than ${Math.round(TOOL_MAX_VIDEO_BYTES / 1048576)} MB. Choose a smaller file.`, noun: 'video' },
  audio: { types: TOOL_AUDIO_TYPES, max: TOOL_MAX_AUDIO_BYTES, wrongType: 'Only MP3, WAV or M4A audio can be used.', tooBig: `That audio file is larger than ${Math.round(TOOL_MAX_AUDIO_BYTES / 1048576)} MB. Choose a smaller file.`, noun: 'audio file' },
};

/**
 * @param {string} userId
 * @param {{ contentType?: string, size?: number }} declared
 * @param {{ prefix: 'video-input' | 'image-input' }} opts  the filename prefix (also how junk uploads are told apart from real library images)
 * @returns {Promise<{ ok: true, data: { uploadUrl: string, publicUrl: string, path: string } } | { ok: false, httpStatus: number, error: string }>}
 */
export async function createSignedImageUpload(userId, declared = {}, opts) {
  return createSignedUpload(userId, { ...declared, kind: 'image' }, opts);
}

/**
 * @param {string} userId
 * @param {{ contentType?: string, size?: number, kind?: 'image' | 'video' | 'audio' }} declared
 * @param {{ prefix: string }} opts
 */
export async function createSignedUpload(userId, { contentType, size, kind = 'image' } = {}, { prefix }) {
  const rule = KINDS[kind];
  if (!rule) return { ok: false, httpStatus: 400, error: 'Unknown upload type.' };
  if (!rule.types.includes(contentType)) return { ok: false, httpStatus: 400, error: rule.wrongType };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, httpStatus: 400, error: `Could not read the ${rule.noun} size.` };
  if (size > rule.max) return { ok: false, httpStatus: 400, error: rule.tooBig };

  // <user folder>/<prefix>-<random>-<timestamp>.<ext>  (a plain filename, as isOwnedStorageUrl requires)
  const path = generationKey(userId, `${prefix}-${Math.random().toString(36).slice(2, 8)}`, EXT[contentType]);
  try {
    const storage = getSupabase().storage.from('generations');
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data?.signedUrl) throw error || new Error('no signed url');
    const { data: pub } = storage.getPublicUrl(path);
    return { ok: true, data: { uploadUrl: data.signedUrl, publicUrl: pub.publicUrl, path } };
  } catch (err) {
    console.error('[signed-upload] could not create upload url —', err?.message || err);
    return { ok: false, httpStatus: 503, error: 'Uploads are unavailable right now. Please try again.' };
  }
}
