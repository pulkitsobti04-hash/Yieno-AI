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

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/**
 * @param {string} userId
 * @param {{ contentType?: string, size?: number }} declared
 * @param {{ prefix: 'video-input' | 'image-input' }} opts  the filename prefix (also how junk uploads are told apart from real library images)
 * @returns {Promise<{ ok: true, data: { uploadUrl: string, publicUrl: string, path: string } } | { ok: false, httpStatus: number, error: string }>}
 */
export async function createSignedImageUpload(userId, { contentType, size } = {}, { prefix }) {
  if (!INPUT_IMAGE_TYPES.includes(contentType)) return { ok: false, httpStatus: 400, error: 'Only JPG, PNG or WebP images can be used.' };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, httpStatus: 400, error: 'Could not read the image size.' };
  if (size > MAX_INPUT_IMAGE_BYTES) return { ok: false, httpStatus: 400, error: 'That image is larger than 10 MB. Choose a smaller file.' };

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
