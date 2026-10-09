/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/videoImages.js — the start image for Image to Video.
//
// Two ways in, one check:
//   - upload:  POST /api/video-upload hands the browser a signed upload URL into
//              the user's own folder of the `generations` bucket; the browser
//              sends the file straight there (a Vercel function can't take a
//              10 MB body).
//   - library: an image the user already generated (also in their own folder).
// Either way the job request carries only the file's public URL, and
// checkInputImage() below is what makes that safe — on the SERVER, from the
// real bytes, before any job row, credit or fal call exists:
//   1. the URL must be inside THIS user's own folder (isOwnedStorageUrl), so
//      nobody can point us at another user's file or an arbitrary address;
//   2. the file must be <= 10 MB;
//   3. its bytes must really be a JPEG, PNG or WebP (the Content-Type a client
//      claims is never trusted);
//   4. both sides must be between 300 and 6000 pixels.
import { isOwnedStorageUrl } from './storage.js';
import { inspectImage } from './imageInfo.js';
import { getSupabase } from './supabase.js';

export const MAX_INPUT_IMAGE_BYTES = 10 * 1024 * 1024;
export const MIN_INPUT_IMAGE_SIDE = 300;
export const MAX_INPUT_IMAGE_SIDE = 6000;
export const INPUT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const BUCKET = 'generations';
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

/** "https://x.supabase.co/storage/v1/object/public/generations/<folder>/<file>" -> "<folder>/<file>" */
export function storagePathFromUrl(url) {
  try {
    const u = new URL(url);
    return u.pathname.startsWith(PUBLIC_PREFIX) ? decodeURIComponent(u.pathname.slice(PUBLIC_PREFIX.length)) : null;
  } catch {
    return null;
  }
}

const reject = (error) => ({ ok: false, httpStatus: 400, error });

/**
 * @param {string} imageUrl
 * @param {string} userId
 * @param {{ download?: (path: string) => Promise<Buffer|null>, remove?: (path: string) => Promise<void> }} [io]
 *        injectable storage access (real Supabase by default) so the rules can be tested without a network
 * @returns {Promise<{ ok: true, type: string, width: number, height: number, bytes: number } | { ok: false, httpStatus: number, error: string }>}
 */
export async function checkInputImage(imageUrl, userId, io = {}, { maxBytes = MAX_INPUT_IMAGE_BYTES } = {}) {
  const download = io.download || ((p) => defaultDownload(p, maxBytes));
  const remove = io.remove || defaultRemove;

  if (typeof imageUrl !== 'string' || !isOwnedStorageUrl(imageUrl, userId)) {
    return reject('That image was not found in your account. Upload it again or pick one from your library.');
  }
  const path = storagePathFromUrl(imageUrl);
  if (!path) return reject('That image was not found in your account.');

  let bytes;
  try {
    bytes = await download(path);
  } catch (err) {
    console.error('[video-image] download failed —', err?.message || err);
    return { ok: false, httpStatus: 503, error: 'Could not read your image right now. Please try again. You have not been charged.' };
  }
  if (!bytes) return reject('That image was not found. Upload it again.');

  const discard = async (message) => {
    // A rejected upload is junk; a rejected library image is the user's own work — keep it.
    if (path.split('/').pop().startsWith('video-input-')) await remove(path).catch(() => {});
    return reject(message);
  };

  if (bytes.length > maxBytes) return discard(`That image is larger than ${Math.round(maxBytes / 1048576)} MB. Choose a smaller file.`);
  const info = inspectImage(bytes);
  if (!info) return discard('Only JPG, PNG or WebP images can be used.');
  if (info.width < MIN_INPUT_IMAGE_SIDE || info.height < MIN_INPUT_IMAGE_SIDE) {
    return discard(`That image is too small (${info.width}×${info.height}). Use one at least ${MIN_INPUT_IMAGE_SIDE}px on each side.`);
  }
  if (info.width > MAX_INPUT_IMAGE_SIDE || info.height > MAX_INPUT_IMAGE_SIDE) {
    return discard(`That image is too large (${info.width}×${info.height}). Use one no bigger than ${MAX_INPUT_IMAGE_SIDE}px on a side.`);
  }
  return { ok: true, type: info.type, width: info.width, height: info.height, bytes: bytes.length };
}

async function defaultDownload(path, maxBytes = MAX_INPUT_IMAGE_BYTES) {
  const { data, error } = await getSupabase().storage.from(BUCKET).download(path);
  if (error) {
    if (/not found|404|does not exist/i.test(String(error.message || error))) return null;
    throw error;
  }
  if (!data) return null;
  // Refuse to buffer anything huge: the Blob knows its size before we read it.
  if (data.size > maxBytes + 1) return Buffer.alloc(maxBytes + 1);
  return Buffer.from(await data.arrayBuffer());
}

async function defaultRemove(path) {
  await getSupabase().storage.from(BUCKET).remove([path]);
}
