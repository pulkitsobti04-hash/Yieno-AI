/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/credits.js — server-enforced credits + quota, backed by the
// Postgres RPCs in supabase/schema.sql. Never trust a client-sent credit
// balance — every check here re-reads from the DB via the service-role client.
import { getSupabase } from './supabase.js';

// Granular tool credit costs designed to ensure platform profitability,
// based on real compute-cost economics for each tool's generation model.
export const CREDIT_COSTS = {
  // ---- Chat (Fair Use Free) ----
  chat: 0,
  aiChat: 0,

  // ---- Image Generation & Editing ----
  image: 1,               // Standard text-to-image (1 credit) — fal-ai/nano-banana-2, $0.08/image at 1K
  createImage: 1,         // Create Image studio (1 credit)
  // "Premium Quality" preset (fal-ai/nano-banana-pro, not named in any
  // user-facing text) — confirmed real cost $0.15/image at 1K/2K, $0.30 at
  // 4K. 4 credits covers the worst case (4K) with margin; the base "image"
  // tier doesn't vary cost by resolution either, so this follows the same
  // flat-per-tier pattern rather than adding resolution-dependent pricing.
  imagePremium: 4,
  // "Sharp Detail" preset (openai/gpt-image-2, not named in any user-facing
  // text) — confirmed real cost up to $0.401/image at high quality, 4K
  // (3840x2160). 6 credits covers that worst case with ~20% margin.
  imageSharp: 6,
  // "Creative" preset (xai/grok-imagine-image, not named in any user-facing
  // text) — confirmed real cost up to $0.07/image at its highest (2K) tier.
  // 1 credit (the same nominal ~$0.08 unit as the base "image" tier) covers
  // it with margin — this is a genuinely cheap model, not underpriced.
  imageCreative: 1,
  // "Studio Pro" preset (fal-ai/flux-2-pro, not named in any user-facing
  // text) — confirmed megapixel-based pricing ($0.03 first MP + $0.015 per
  // additional MP, rounded up) on its model page. Worst case against its
  // documented 4-megapixel ceiling: $0.03 + 3*$0.015 = $0.075/image, which
  // 1 credit (the same nominal ~$0.08 unit as the base "image" tier)
  // covers with margin.
  imageStudio: 1,
  // Premium Quality (nano-banana-pro/edit) on the edit tools (Change
  // Background, Expand, Edit Image, Face Swap, Image Variations) — these
  // request the default 1K/2K resolution like their Standard tier already
  // does, so real cost is $0.15/image (not the $0.30 4K rate) -> 2 credits.
  // Upscale is the one exception: it forces 4K regardless of tier, so it
  // reuses imagePremium (4 credits) above instead of this value — see
  // api/image-tools.js's creditTypeFor().
  editPremium: 2,
  // Sharp Detail / Creative / Studio Pro don't expose a resolution knob on
  // their edit endpoints the way Nano Banana does (GPT Image 2 and FLUX.2
  // [pro] use fixed image_size presets, Grok Imagine tops out at 2K) — so
  // their real per-image cost doesn't vary by which tool calls them, and
  // imageSharp/imageCreative/imageStudio above are reused as-is for every
  // edit tool too, upscale included (upscale won't get truly higher
  // resolution from those three tiers specifically — a real limitation of
  // those models' edit endpoints, not a pricing gap).
  imageVariations: 1,     // Creative variations (1 credit)
  changeBg: 2,            // AI Background Remover & Swap (2 credits)
  editImage: 2,           // Targeted Inpaint & Draw/Edit (2 credits)
  expand: 2,              // Canvas Outpainting (2 credits)
  upscale: 3,             // 4K/8K Super-Resolution Upscaler (3 credits)
  faceSwap: 3,            // AI Portrait & Face Swap (3 credits)

  // ---- Video Generation & Editing ----
  video: 25,              // Standard 5s 1080p Kling Pro Video (25 credits)
  textToVideo: 25,        // Text to Video 5s (25 credits)
  frameToVideo: 25,       // Frame to Video Animation (25 credits)
  smartShot: 25,          // Cinematic Smart Shot (25 credits)
  editVideo: 20,          // AI Video Clip Edit (20 credits)
  motionSync: 20,         // Motion Synchronization (20 credits)
  lipSync: 20,            // Neural Lip Sync (20 credits)
  relight: 20,            // Cinematic Video Relighting (20 credits)

  // ---- Sound Generation ----
  // "Standard" Create Music preset (fal-ai/minimax-music/v1.5, not named in
  // any user-facing text) — confirmed real cost $0.03/generation on its
  // fal.ai model page. 2 credits (₹10 at 1 credit = ₹5) against a real cost
  // of ~₹2.87 (at ₹95.7/$1) is a ~71% margin.
  createMusic: 2,
  // "Premium Quality" Create Music preset (fal-ai/elevenlabs/music, not
  // named in any user-facing text) — confirmed real cost $0.60/output-audio-
  // minute, rounded up to the nearest minute, on its fal.ai model page. We
  // always request a fixed music_length_ms of 60000 (60s, see
  // api/_lib/falai.js's startElevenLabsMusic) specifically so this is a
  // known, predictable ₹57.42/generation (1 billed minute) rather than a
  // guess — the API has no fixed default duration otherwise. 30 credits
  // (₹150) against that real cost is a ~62% margin, in the same 60-70% band
  // as the Image section's Premium/Sharp tiers.
  createMusicPremium: 30,
  // Text to Speech (fal-ai/elevenlabs/tts/eleven-v3) — confirmed real cost
  // $0.10 per 1,000 characters on its fal.ai model page. Capped server-side
  // at 500 characters per generation (see api/sound-tools.js) rather than
  // scaling price with length, matching the Image section's flat
  // "Generate — X credits" pattern: worst case at the cap is $0.05 (₹4.79).
  // 2 credits (₹10) against that is a ~52% margin.
  textToSpeech: 2,
  // Sound Effects (fal-ai/elevenlabs/sound-effects/v2) — confirmed real cost
  // $0.002/second on its fal.ai model page. Capped server-side at 10 seconds
  // per clip (see api/sound-tools.js), same flat-price reasoning as above:
  // worst case at the cap is $0.02 (₹1.91). 1 credit (₹5) against that is a
  // ~62% margin.
  soundEffects: 1,
};

/** ISO timestamp of the next 00:00 UTC — the daily credit reset boundary the UI promises. */
export function nextUtcMidnightIso(from = new Date()) {
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + 1)).toISOString();
}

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
  const globalCap  = parseInt(process.env.MAX_DAILY_IMAGE_GENERATIONS || '500');
  const supabase = getSupabase();

  let userCap = perUserCap;
  try {
    const { data: userRow } = await supabase
      .from('users')
      .select('image_credits_daily, plan')
      .eq('id', userId)
      .maybeSingle();

    // A free user's balance can never organically exceed perUserCap — the
    // daily reset only raises it to greatest(current, allowance), it never
    // adds to it (see deduct_credits() in supabase/schema.sql). So a balance
    // above perUserCap can only come from a real purchase (add_credits) —
    // that's the actual "is this a paying user" signal. Checking `> 0`
    // instead (as before) was true for almost every account, since everyone
    // starts at 10 — it floored nearly everyone's daily cap to 500,
    // defeating the free-tier limit entirely.
    const hasPurchasedBalance = typeof userRow?.image_credits_daily === 'number'
      && userRow.image_credits_daily > perUserCap;
    if (userRow?.plan === 'pro' || hasPurchasedBalance) {
      userCap = Math.max(userCap, userRow.image_credits_daily, globalCap);
    }
  } catch {}

  const { data: userOk, error: e1 } = await supabase.rpc('reserve_daily_quota', {
    p_identity: userId, p_kind: 'image', p_cap: userCap,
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
  const globalCap = parseInt(process.env.MAX_DAILY_IMAGE_GENERATIONS || '500');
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

// Sound generation quota — a per-user daily cap AND a site-wide daily cap,
// same shape as reserveImageQuota()/releaseImageQuota() above (separate
// 'audio' kind in daily_usage, which has no fixed enum — see
// supabase/schema.sql — so no migration was needed for this part, only for
// generations.type). Reuses the same "paying user" signal (plan='pro' or an
// image_credits_daily balance above the free per-user cap) to raise the cap,
// since that's a platform-wide fact about the account, not an image-specific
// one.
export async function reserveAudioQuota(userId) {
  const perUserCap = parseInt(process.env.DAILY_FREE_AUDIO_GENERATIONS || '15');
  const globalCap  = parseInt(process.env.MAX_DAILY_AUDIO_GENERATIONS || '500');
  const supabase = getSupabase();

  let userCap = perUserCap;
  try {
    const { data: userRow } = await supabase
      .from('users')
      .select('image_credits_daily, plan')
      .eq('id', userId)
      .maybeSingle();
    const hasPurchasedBalance = typeof userRow?.image_credits_daily === 'number'
      && userRow.image_credits_daily > parseInt(process.env.DAILY_FREE_GENERATIONS || '10');
    if (userRow?.plan === 'pro' || hasPurchasedBalance) {
      userCap = Math.max(userCap, globalCap);
    }
  } catch {}

  const { data: userOk, error: e1 } = await supabase.rpc('reserve_daily_quota', {
    p_identity: userId, p_kind: 'audio', p_cap: userCap,
  });
  if (e1) throw e1;
  if (!userOk) return { result: 'USER_CAP' };

  const { data: globalOk, error: e2 } = await supabase.rpc('reserve_daily_quota', {
    p_identity: 'global', p_kind: 'audio', p_cap: globalCap,
  });
  if (e2) {
    await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'audio' });
    throw e2;
  }
  if (!globalOk) {
    await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'audio' });
    return { result: 'GLOBAL_CAP' };
  }

  return { result: 'OK' };
}

// Only call this after reserveAudioQuota() returned 'OK' — see
// releaseImageQuota()'s comment above, same reasoning.
export async function releaseAudioQuota(userId) {
  const supabase = getSupabase();
  await supabase.rpc('release_daily_quota', { p_identity: userId, p_kind: 'audio' });
  await supabase.rpc('release_daily_quota', { p_identity: 'global', p_kind: 'audio' });
}

// Chat quota — independent of image budget, per-user daily cap.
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
