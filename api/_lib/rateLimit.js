/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/rateLimit.js — per-key request limiter backed by public.rate_limit_hit()
// (supabase/migrations/20261018_rate_limits.sql). Serverless functions share no memory,
// so the counter lives in Postgres. Credits and daily quotas already cap what a signed-in
// user can SPEND; this stops request floods, spam on the open endpoints, and brute force.
//
// Fails OPEN on a database error: a limiter outage must not take payments or sign-in
// flows down with it (the spend caps still apply).
import { getSupabase } from './supabase.js';
import { limitsEnforced } from './limits.js';

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const first = typeof fwd === 'string' ? fwd.split(',')[0].trim() : '';
  return first || req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

/**
 * @param {string} key  e.g. `waitlist:<ip>` or `order:<userId>`
 * @param {{ windowSeconds: number, max: number }} rule
 * @returns {Promise<boolean>} true = allowed, false = over the limit
 */
export async function allow(key, { windowSeconds, max }, { always = false } = {}) {
  if (!always && !limitsEnforced()) return true; // testing: no request limits (api/_lib/limits.js); `always` is for limits that must hold regardless
  try {
    const { data, error } = await getSupabase().rpc('rate_limit_hit', {
      p_key: String(key).slice(0, 200),
      p_window_seconds: windowSeconds,
      p_max: max,
    });
    if (error) throw error;
    return data !== false;
  } catch (err) {
    console.error('[rate-limit] check failed, allowing —', err?.message || err);
    return true;
  }
}

/** Sends the standard 429 and returns true when the request is over its limit. */
export async function limited(req, res, key, rule, message = 'Too many requests. Please slow down and try again shortly.') {
  if (await allow(key, rule)) return false;
  res.setHeader('Retry-After', String(rule.windowSeconds));
  res.status(429).json({ error: message });
  return true;
}
