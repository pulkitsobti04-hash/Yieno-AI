/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/copy.js — single source of truth for the free-tier claim.
// Video generation isn't verified working end-to-end yet (the backend that
// powers it returns real errors), so the free-tier pitch is image-only.
// Every surface that used to also promise "3 free videos" (hero CTA, mobile
// CTA, bento tile, pricing tiers/FAQ) reads from here instead, so they can
// never drift back out of sync with each other or with what's actually true.
// Daily reset amounts — the single numbers `deduct_credits()` (see
// supabase/migrations/20260926_daily_reset_midnight_utc.sql) and
// api/billing.js's `planAllowance` actually grant. Every place that quotes
// a "credits per day" figure should read from these two, not retype the
// number, so copy can't drift out of sync with the backend again.
export const DAILY_FREE_CREDITS = 10;
export const DAILY_PRO_CREDITS = 50;

export const FREE_TIER_LINE = `${DAILY_FREE_CREDITS} free credits daily, no card needed`;
export const FREE_TIER_CTA = `Start Free — ${FREE_TIER_LINE}`;
