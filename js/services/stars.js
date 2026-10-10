/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/stars.js — display helpers: the UI says "stars" (✦), the backend
// keeps saying "credits". Every number here is a lookup in the server's price
// tables (see videoPricing.js); nothing is computed or invented in the browser.
import { minVideoCredits, videoToolPricing, loadVideoPricing, getCachedVideoPricing } from './videoPricing.js';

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
