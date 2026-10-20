/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/stars.js — display helpers: the UI says "stars" (✦), the backend
// keeps saying "credits". Every number here is a lookup in the server's price
// tables (see videoPricing.js); nothing is computed or invented in the browser.
import { minVideoCredits, videoToolPricing, videoModelPricing, loadVideoPricing, getCachedVideoPricing } from './videoPricing.js';

/** "from 7 ✦" once the video price table has loaded; a neutral phrase before that. */
export function videoFromStars() {
  const min = minVideoCredits();
  return min == null ? 'varies by model' : `from ${min} ✦`;
}

/** Cheapest run of one clip tool ("from 4 ✦"), or "per second of your clip". */
export function videoToolFromStars(toolId) {
  const t = videoToolPricing(toolId);
  const vals = t ? Object.values(t.prices).filter((v) => typeof v === 'number') : [];
  return vals.length ? `from ${Math.min(...vals)} ✦` : 'priced per second';
}

/** Fills `.js-v-stars` and `.js-t-stars[data-tool]` placeholders under root. */
export function applyStarLabels(root = document) {
  root.querySelectorAll('.js-v-stars').forEach((el) => { el.textContent = videoFromStars(); });
  root.querySelectorAll('.js-t-stars').forEach((el) => { el.textContent = videoToolFromStars(el.dataset.tool); });
}

/** Loads the price table (once) and fills the placeholders. Safe to call repeatedly. */
export function loadStarLabels(root = document) {
  if (getCachedVideoPricing()) applyStarLabels(root);
  return loadVideoPricing().then(() => applyStarLabels(root)).catch(() => {});
}

export const starsText = (n) => `${n} ✦`;

// ── Stars page: what a pack buys ─────────────────────────────────────────────────────────────
// Counts come from the server's price tables, never typed here: pictures = pack stars / the price of one
// Nano Banana 2 picture at the studio's default 2K; clips = pack stars / one 5-second Kling 3.0 Standard clip
// with sound. Rounded down. The FALLBACK numbers only show for the instant before the tables arrive (and
// for crawlers); they are the same sum on today's prices (6 and 35).
const PACK_FALLBACK = { pictureStars: 6, clipStars: 35 };

export function packLineText(packStars, { pictureStars, clipStars }, lowest = false) {
  const pictures = Math.floor(packStars / pictureStars);
  const clips = Math.floor(packStars / clipStars);
  const clipWord = clips === 1 ? 'short clip' : 'short clips';
  return `Up to ${pictures.toLocaleString('en-IN')} pictures, or ${clips.toLocaleString('en-IN')} ${clipWord} with sound.${lowest ? ' Lowest price per star.' : ''}`;
}

let packPricesPromise = null;
/** Resolves { pictureStars, clipStars, cheapestPicture } from GET /api/image and GET /api/video (null on failure). */
export function loadPackPrices() {
  if (!packPricesPromise) {
    packPricesPromise = Promise.all([
      fetch('/api/image').then((r) => (r.ok ? r.json() : Promise.reject(new Error('image pricing')))),
      loadVideoPricing(),
    ]).then(([img]) => {
      const clipStars = videoModelPricing('kling-3-standard')?.prices?.text?.['5|-|1'];
      const pictureStars = img?.pricing?.standard;
      if (!Number.isFinite(clipStars) || !Number.isFinite(pictureStars)) throw new Error('missing price');
      return { pictureStars, clipStars, cheapestPicture: Math.min(...Object.values(img.pricing).filter(Number.isFinite)) };
    }).catch(() => { packPricesPromise = null; return null; });
  }
  return packPricesPromise;
}

/** Fills the pack cards' description lines and the "A picture" rate row from the live prices. */
export function applyPackLines(root, prices) {
  const p = prices || PACK_FALLBACK;
  root.querySelectorAll('[data-pack-line]').forEach((el) => {
    el.textContent = packLineText(Number(el.dataset.packLine), p, el.hasAttribute('data-pack-lowest'));
  });
  if (prices) root.querySelectorAll('.js-img-from').forEach((el) => { el.textContent = `from ${prices.cheapestPicture} ✦`; });
}

export function loadPackLines(root = document) {
  return loadPackPrices().then((prices) => applyPackLines(root, prices));
}
