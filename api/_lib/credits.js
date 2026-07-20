/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/credits.js — server-enforced credits + quota, backed by the
// Postgres RPCs in supabase/schema.sql. Never trust a client-sent credit
// balance — every check here re-reads from the DB via the service-role client.
import { getSupabase } from './supabase.js';

// video: null — generation is disabled ("Coming soon"); no endpoint should
// ever call deductCredits for it while that's the case.
export const CREDIT_COSTS = { image: 1, chat: 0, video: null };

export async function deductCredits(userId, type) {
  const amount = CREDIT_COSTS[type] ?? 1;
  const { data, error } = await getSupabase().rpc('deduct_credits', {
    p_user_id: userId,
    p_cost: amount,
    p_action: type,
  });
  if (error) throw error;
  return { success: !!data, amount };
}

export async function refundCredits(userId, amount, generationId = null) {
  const { error } = await getSupabase().rpc('refund_credits', {
    p_user_id: userId,
    p_amount: amount,
    p_generation_id: generationId,
  });
  if (error) throw error;
}

// Fraction of the global cap at which paying users start seeing an honest
// "high demand" note instead of a flat success — set well before the hard
// cap (GLOBAL_CAP) so a paying user is warned, not just abruptly rejected.
const HIGH_DEMAND_THRESHOLD = 0.85;

// Image generation quota — a per-user daily cap AND a site-wide daily cap
// sized safely under Cloudflare Workers AI's 10,000 free neurons/day (see
// .env.example for the neuron math). Both live in the same daily_usage
// table (supabase/schema.sql), keyed 'global' for the site-wide counter.
// Returns { result: 'OK'|'USER_CAP'|'GLOBAL_CAP', nearCapacity: boolean }.
export async function reserveImageQuota(userId) {
  const perUserCap = parseInt(process.env.DAILY_FREE_GENERATIONS || '20');
  const globalCap  = parseInt(process.env.MAX_DAILY_CLOUDFLARE_IMAGES || '100');
  const supabase = getSupabase();

  const { data: userOk, error: e1 } = await supabase.rpc('reserve_daily_quota', {
    p_identity: userId, p_kind: 'image', p_cap: perUserCap,
  });
  if (e1) throw e1;
  if (!userOk) return { result: 'USER_CAP', nearCapacity: false };

  const { data: globalOk, error: e2 } = await supabase.rpc('reserve_daily_quota', {
    p_identity: 'global', p_kind: 'image', p_cap: globalCap,
  });
  if (e2) {
    await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'image' });
    throw e2;
  }
  if (!globalOk) {
    await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'image' });
    return { result: 'GLOBAL_CAP', nearCapacity: true };
  }

  const { count: globalCount } = await getGlobalImageUsageToday();
  const nearCapacity = globalCap > 0 && (globalCount / globalCap) >= HIGH_DEMAND_THRESHOLD;

  return { result: 'OK', nearCapacity };
}

/** Today's global image-generation count + configured cap — used by the
 *  capacity check above and by the admin usage endpoint (api/billing.js (?action=admin-usage)). */
export async function getGlobalImageUsageToday() {
  const globalCap = parseInt(process.env.MAX_DAILY_CLOUDFLARE_IMAGES || '100');
  const { data } = await getSupabase()
    .from('daily_usage')
    .select('count')
    .eq('identity', 'global')
    .eq('kind', 'image')
    .eq('day', new Date().toISOString().slice(0, 10))
    .maybeSingle();
  return { count: data?.count ?? 0, cap: globalCap };
}

// Only call this after reserveImageQuota() returned 'OK' — releases BOTH
// counters it incremented (a generation failure or a credit-deduct failure
// downstream shouldn't count against either cap).
export async function releaseImageQuota(userId) {
  const supabase = getSupabase();
  await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'image' });
  await supabase.rpc('release_daily_quota', { p_identity: 'global', p_kind: 'image' });
}

// Chat quota — independent of image's budget (chat costs 0 credits and
// doesn't touch Cloudflare's neuron budget at all), but still needs a
// per-user daily cap so it can't be used to hammer Groq's free tier or run
// up their rate limits on our account. No global cap — Groq's free tier is
// generous enough that per-user is the only realistic abuse vector.
export async function reserveChatQuota(userId) {
  const cap = parseInt(process.env.DAILY_FREE_CHAT_MESSAGES || '200');
  const { data, error } = await getSupabase().rpc('reserve_daily_quota', {
    p_identity: userId, p_kind: 'chat', p_cap: cap,
  });
  if (error) throw error;
  return data ? 'OK' : 'USER_CAP';
}

export async function releaseChatQuota(userId) {
  await getSupabase().rpc('release_daily_quota', { p_identity: userId, p_kind: 'chat' });
}
