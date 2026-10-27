/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/copy.js — single source of truth for the free-tier claim, as
// shown to people. The UI calls credits "stars" (✦); the backend, database and
// API fields stay "credits".
//
// The daily allowance is whatever the server tops balances up to
// (FREE_DAILY_STARS in api/_lib/allowance.js). GET /api/site
// exposes it as `freeDailyStars` so pages that anonymous visitors see can show
// the real number. FREE_DAILY_STARS below is only the value used until that
// answers (and if it cannot be reached); every place that prints the number
// renders a `.js-free-daily` span which applyFreeDaily() fills in. The top-up
// happens at 00:00 UTC (nextUtcMidnightIso in api/_lib/credits.js) = 5:30 AM IST.
export const FREE_DAILY_STARS = 100000; // testing value; the live number comes from GET /api/site (FREE_DAILY_STARS)
export const FREE_RESET_LABEL = '5:30 AM IST (midnight UTC)'; // no longer shown: balances refill when they reach 0
export const REFILL_TEXT = 'refills automatically when it reaches 0';
export const STAR = '✦';

let freeDaily = FREE_DAILY_STARS;
let freeDailyPromise = null;

/** Resolves to the real daily allowance (never rejects). */
export function loadFreeDaily() {
  if (!freeDailyPromise) {
    freeDailyPromise = fetch('/api/site')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        const n = Number(cfg?.freeDailyStars);
        if (Number.isFinite(n) && n > 0) freeDaily = n;
        return freeDaily;
      })
      .catch(() => freeDaily)
      .then((n) => { applyFreeDaily(); return n; });
  }
  return freeDailyPromise;
}

export function getFreeDailyStars() {
  return freeDaily;
}

/** Fills every `.js-free-daily` placeholder under `root` with the real number. */
export function applyFreeDaily(root = document) {
  root.querySelectorAll('.js-free-daily').forEach((el) => {
    el.textContent = freeDaily.toLocaleString('en-IN');
    el.classList.remove('nm-pending');
  });
}

/** Markup for the number: invisible until the server's value has arrived. */
export function freeDailySpan() {
  return `<span class="js-free-daily nm-pending">${freeDaily.toLocaleString('en-IN')}</span>`;
}

export const FREE_TIER_LINE = `${FREE_DAILY_STARS.toLocaleString('en-IN')} free stars every day, no card needed`;
export const FREE_TIER_CTA = `Start Free — ${FREE_TIER_LINE}`;
