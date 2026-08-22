/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/credits.js — server-enforced credits + quota, backed by the
// Postgres RPCs in supabase/schema.sql. Never trust a client-sent credit
// balance — every check here re-reads from the DB via the service-role client.
import { getSupabase } from './supabase.js';

// Granular tool credit costs designed to ensure platform profitability
// Based on Sharpii Kling 2.6 Pro & image generation model compute costs.
export const CREDIT_COSTS = {
  // ---- Chat (Fair Use Free) ----
  chat: 0,
  aiChat: 0,

  // ---- Image Generation & Editing ----
  image: 1,               // Standard text-to-image (1 credit)
  createImage: 1,         // Create Image studio (1 credit)
  imageVariations: 1,     // Creative variations (1 credit)
  changeBg: 2,            // AI Background Remover & Swap (2 credits)
  editImage: 2,           // Targeted Inpaint & Draw/Edit (2 credits)
  expand: 2,              // Canvas Outpainting (2 credits)
  upscale: 3,             // 4K/8K Super-Resolution Upscaler (3 credits)
  faceSwap: 3,            // AI Portrait & Face Swap (3 credits)

  // ---- Video Generation & Editing (Kling 2.6 Pro / Sharpii) ----
  video: 25,              // Standard 5s 1080p Kling Pro Video (25 credits)
  textToVideo: 25,        // Text to Video 5s (25 credits)
  frameToVideo: 25,       // Frame to Video Animation (25 credits)
  smartShot: 25,          // Cinematic Smart Shot (25 credits)
  editVideo: 20,          // AI Video Clip Edit (20 credits)
  motionSync: 20,         // Motion Synchronization (20 credits)
  lipSync: 20,            // Neural Lip Sync (20 credits)
  relight: 20,            // Cinematic Video Relighting (20 credits)
};

export async function deductCredits(userId, type) {
  const amount = CREDIT_COSTS[type] ?? (type.includes('video') ? 25 : 1);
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
export async function reserveImageQuota(userId) {
  const perUserCap = parseInt(process.env.DAILY_FREE_GENERATIONS || '10');
  const globalCap  = parseInt(process.env.MAX_DAILY_IMAGE_GENERATIONS || process.env.MAX_DAILY_CLOUDFLARE_IMAGES || '500');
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
  const globalCap = parseInt(process.env.MAX_DAILY_IMAGE_GENERATIONS || process.env.MAX_DAILY_CLOUDFLARE_IMAGES || '500');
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
