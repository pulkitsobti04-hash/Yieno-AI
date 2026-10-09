/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/services/videoPricing.js — the one place the frontend learns what video
// costs and which options each model offers. GET /api/video returns the server's
// VIDEO_MODELS table with the FINISHED price tables (api/_lib/credits.js builds
// them), so no screen hard-codes a price and no price maths happens in the
// browser: a price is always a lookup. Anything that must show a price before the
// data has arrived renders a `js-video-cost-label` element, filled in by
// applyPricingLabels() as soon as the table loads.

let cache = null;
let inflight = null;

/**
 * @typedef {{ id: string, label: string, tier: string|null, audioMode: 'toggle'|'always'|'sound-feature',
 *   aspects: string[], durations: number[], defaultDuration: number, resolutions: string[]|null,
 *   defaultResolution: string|null, available: { text: boolean, image: boolean },
 *   prices: { text: Record<string, number|null>, image: Record<string, number|null>|null } }} VideoModel
 */

/** @returns {Promise<{ models: VideoModel[], soundCredits: object, musicEnabled: boolean, input: object }>} */
export function loadVideoPricing() {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch('/api/video')
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load video pricing (${res.status})`);
        return res.json();
      })
      .then((data) => {
        cache = data;
        applyPricingLabels();
        return data;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
}

export function getCachedVideoPricing() {
  return cache;
}

/** @returns {VideoModel|null} */
export function videoModelPricing(modelId) {
  return cache?.models?.find((m) => m.id === modelId) || null;
}

/** Is the model switched on for this mode? Unknown until pricing has loaded (treated as on). */
export function isModelAvailable(modelId, mode = 'text') {
  const m = videoModelPricing(modelId);
  return m ? m.available?.[mode] !== false && (mode !== 'image' || !!m.prices?.image) : true;
}

/** Key into a model's price table — mirrors videoPriceKey() on the server. */
export const priceKey = (duration, resolution, withAudio) => `${duration}|${resolution || '-'}|${withAudio ? 1 : 0}`;

/**
 * Credits for one clip. A pure lookup in the server's table; null until it has
 * loaded, or when the combination is not offered.
 */
export function videoCredits(modelId, mode, { duration, resolution, withAudio }) {
  const m = videoModelPricing(modelId);
  const table = m?.prices?.[mode];
  if (!table) return null;
  const v = table[priceKey(duration, resolution, withAudio)];
  return typeof v === 'number' ? v : null;
}

/** Cheapest clip on offer in any switched-on model and mode, or null until pricing has loaded. */
export function minVideoCredits() {
  if (!cache?.models?.length) return null;
  let min = Infinity;
  for (const m of cache.models) {
    for (const mode of ['text', 'image']) {
      if (m.available?.[mode] === false || !m.prices?.[mode]) continue;
      for (const v of Object.values(m.prices[mode])) if (typeof v === 'number' && v < min) min = v;
    }
  }
  return Number.isFinite(min) ? min : null;
}

/** "from 7 credits" once loaded; a neutral phrase before that — never a made-up number. */
export function videoCreditsFromLabel() {
  const min = minVideoCredits();
  return min == null ? 'credits vary by model' : `from ${min} credits`;
}

/** Fills every price placeholder currently in the DOM. Safe to call any time. */
export function applyPricingLabels(root = document) {
  if (!cache) return;
  root.querySelectorAll('.js-video-cost-label').forEach((el) => { el.textContent = videoCreditsFromLabel(); });
  // Credit-pack cards: how many of the cheapest clips a pack covers.
  const min = minVideoCredits();
  root.querySelectorAll('[data-pack-credits]').forEach((el) => {
    el.textContent = min ? ` · up to ${Math.floor(Number(el.dataset.packCredits) / min)} videos` : '';
  });
}
