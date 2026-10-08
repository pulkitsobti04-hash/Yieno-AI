/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/services/videoPricing.js — the one place the frontend learns what video
// costs. GET /api/video returns the server's VIDEO_MODELS table (the same one
// that is charged), so no screen hard-codes a video price. Anything that must
// show a price before the data has arrived renders a label element with
// `js-video-cost-label` / `data-model-cost="<id>"` and is filled in by
// applyPricingLabels() as soon as the table loads.

let cache = null;
let inflight = null;

/** @returns {Promise<{ models: object[], soundCredits: object, musicEnabled: boolean, aspectRatios: string[] }>} */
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

export function videoModelPricing(modelId) {
  return cache?.models?.find((m) => m.id === modelId) || null;
}

/** Credits for one clip of `modelId`, with or without audio. null until pricing has loaded. */
export function videoCredits(modelId, withAudio) {
  const m = videoModelPricing(modelId);
  if (!m) return null;
  return withAudio ? m.creditsWithAudio : m.creditsNoAudio;
}

/** Cheapest clip on offer, or null until pricing has loaded. */
export function minVideoCredits() {
  if (!cache?.models?.length) return null;
  return Math.min(...cache.models.map((m) => m.creditsNoAudio));
}

/** "from 7 credits" once loaded; a neutral phrase before that — never a made-up number. */
export function videoCreditsFromLabel() {
  const min = minVideoCredits();
  return min == null ? 'credits vary by model' : `from ${min} credits`;
}

/** "9 credits" or "12–18 credits" for a model card. */
export function modelCreditsLabel(modelId) {
  const m = videoModelPricing(modelId);
  if (!m) return 'See price in studio';
  return m.creditsNoAudio === m.creditsWithAudio
    ? `${m.creditsNoAudio} credits`
    : `${m.creditsNoAudio}–${m.creditsWithAudio} credits`;
}

/** Fills every price placeholder currently in the DOM. Safe to call any time. */
export function applyPricingLabels(root = document) {
  if (!cache) return;
  root.querySelectorAll('.js-video-cost-label').forEach((el) => { el.textContent = videoCreditsFromLabel(); });
  root.querySelectorAll('[data-model-cost]').forEach((el) => { el.textContent = modelCreditsLabel(el.dataset.modelCost); });
  // Credit-pack cards: how many of the cheapest clips a pack covers.
  const min = minVideoCredits();
  root.querySelectorAll('[data-pack-credits]').forEach((el) => {
    el.textContent = min ? ` · up to ${Math.floor(Number(el.dataset.packCredits) / min)} videos` : '';
  });
}
