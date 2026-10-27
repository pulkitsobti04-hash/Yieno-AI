/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/allowance.js — how many free stars an account is topped back up to each day (00:00 UTC).
//
// TESTING VALUE: 100,000. Set the FREE_DAILY_STARS environment variable to override it, and set it back to
// 100 (or delete this default) before real launch. The same number lives in the database in
// supabase/migrations/20261027_test_allowance_100k.sql (revert instructions are at the bottom of that file).
//
// This is deliberately NOT DAILY_FREE_GENERATIONS: that variable is the per-user cap on how many images one
// free user may START per day (a spend safeguard in api/_lib/credits.js) and must not rise with the balance.
const fromEnv = parseInt(process.env.FREE_DAILY_STARS || '', 10);

export const FREE_DAILY_STARS = Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 100000;

/** A pro account is topped up to at least 250, or the free amount if that is higher. */
export const PRO_DAILY_STARS = Math.max(250, FREE_DAILY_STARS);
