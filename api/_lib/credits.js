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
  // The flat 25-credit video price is gone — Text to Video is priced per model
  // in VIDEO_MODELS below (use videoCreditBreakdown()). The other video tools
  // (frame/smart-shot/edit/...) are not wired to a provider yet; they keep a
  // placeholder entry only so deductCredits() has something to read.
  frameToVideo: 25,       // Frame to Video Animation (placeholder, not live)
  smartShot: 25,          // Cinematic Smart Shot (placeholder, not live)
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

// ---- Text to Video: one config map is the single source of truth ----------
//
// audioMode:
//   'toggle'        — the model has a real generate_audio switch (Kling, Veo).
//                     creditsNoAudio / creditsWithAudio differ.
//   'always'        — audio is generated inside the same pass at the same fal
//                     price (Seedance, Grok). "Without audio" only mutes the
//                     browser player; the delivered file still has the track.
//                     Both credit values are equal.
//   'sound-feature' — the video is always generated silent (MiniMax H3, Wan
//                     3.0). "With audio" adds a second step: a Sound Effects
//                     or Music clip is generated and merged onto the video.
//                     creditsWithAudio = creditsNoAudio + soundCredits[type].
//
// `input` builds the exact request body for the endpoint (schemas checked
// against fal's OpenAPI on 2026-10-08). `falPrice` is the expected fal cost
// of one clip in USD, kept here only so margin can be audited next to the
// credit price — it is not used for billing.
export const VIDEO_SOUND_CREDITS = { effects: 1, music: 2 };

// The Music option for sound-feature models is built but OFF until it has been
// tested by hand (placeholder lyrics, unknown trim-to-5s behaviour). Set
// VIDEO_MUSIC_ENABLED=1 to turn it on — the server rejects soundType 'music'
// otherwise and the UI never offers it.
export function isVideoMusicEnabled() {
  return process.env.VIDEO_MUSIC_ENABLED === '1';
}

export const VIDEO_MODELS = {
  'minimax-h3': {
    label: 'MiniMax H3', endpoint: 'minimax/h3/text-to-video',
    enabled: true,
    duration: 5, resolution: '480P', audioMode: 'sound-feature',
    creditsNoAudio: 7, creditsWithAudio: 7 + VIDEO_SOUND_CREDITS.effects, falPrice: 0.25,
    input: ({ prompt, aspectRatio }) => ({ prompt, duration: 5, resolution: '480P', aspect_ratio: aspectRatio }),
  },
  'wan-3': {
    label: 'Wan 3.0', endpoint: 'alibaba/wan-3.0/text-to-video',
    enabled: true,
    duration: 5, resolution: '480p', audioMode: 'sound-feature',
    creditsNoAudio: 7, creditsWithAudio: 7 + VIDEO_SOUND_CREDITS.effects, falPrice: 0.25,
    input: ({ prompt, aspectRatio }) => ({ prompt, duration: 5, resolution: '480p', aspect_ratio: aspectRatio, audio: false, enable_prompt_expansion: false }),
  },
  'kling-3-standard': {
    label: 'Kling 3.0 Standard', endpoint: 'fal-ai/kling-video/v3/standard/text-to-video',
    enabled: true,
    duration: 5, resolution: 'auto', audioMode: 'toggle',
    creditsNoAudio: 12, creditsWithAudio: 18, falPrice: { noAudio: 0.42, withAudio: 0.63 },
    input: ({ prompt, aspectRatio, withAudio }) => ({ prompt, duration: '5', aspect_ratio: aspectRatio, generate_audio: !!withAudio }),
  },
  'veo-3-1': {
    label: 'Veo 3.1', endpoint: 'fal-ai/veo3.1',
    enabled: true,
    // Veo only accepts 4s / 6s / 8s — there is no 5s. 4s is the cheapest valid
    // length; pick another before launch if the 22 / 40 credit prices were
    // costed for a longer clip.
    duration: 4, resolution: '720p', audioMode: 'toggle',
    creditsNoAudio: 22, creditsWithAudio: 40, falPrice: { noAudio: 0.80, withAudio: 1.60 },
    input: ({ prompt, aspectRatio, withAudio }) => ({ prompt, duration: '4s', resolution: '720p', aspect_ratio: aspectRatio, generate_audio: !!withAudio }),
  },
  'seedance-2': {
    label: 'Seedance 2.0', endpoint: 'bytedance/seedance-2.0/text-to-video',
    enabled: true,
    duration: 4, resolution: '720p', audioMode: 'always',
    creditsNoAudio: 40, creditsWithAudio: 40, falPrice: 1.21,
    input: ({ prompt, aspectRatio }) => ({ prompt, duration: '4', resolution: '720p', aspect_ratio: aspectRatio, generate_audio: true }),
  },
  'seedance-2-5': {
    label: 'Seedance 2.5', endpoint: 'bytedance/seedance-2.5/text-to-video',
    enabled: true,
    duration: 5, resolution: '720p', audioMode: 'always',
    creditsNoAudio: 70, creditsWithAudio: 70, falPrice: 2.37,
    input: ({ prompt, aspectRatio }) => ({ prompt, duration: '5', resolution: '720p', aspect_ratio: aspectRatio, generate_audio: true }),
  },
  'grok-imagine': {
    label: 'Grok Imagine Video', endpoint: 'xai/grok-imagine-video/text-to-video',
    enabled: true,
    duration: 5, resolution: '480p', audioMode: 'always',
    creditsNoAudio: 9, creditsWithAudio: 9, falPrice: 0.25,
    input: ({ prompt, aspectRatio }) => ({ prompt, duration: 5, resolution: '480p', aspect_ratio: aspectRatio }),
  },
};

// Per-model kill switch. A model is available unless its map entry has
// `enabled: false` OR its id appears in the VIDEO_DISABLED_MODELS env var
// (comma-separated, e.g. "veo-3-1,seedance-2-5"). The env var is the no-code
// way to switch a model off after a failed manual test: set it in Vercel and
// redeploy. A disabled model shows "Currently unavailable" in the studio and
// the server refuses it with a 400 before any job row, charge or fal call.
export function isVideoModelEnabled(modelId) {
  const m = VIDEO_MODELS[modelId];
  if (!m || m.enabled === false) return false;
  const off = (process.env.VIDEO_DISABLED_MODELS || '').split(',').map((x) => x.trim()).filter(Boolean);
  return !off.includes(modelId);
}

/** Aspect ratios every video model above accepts. */
export const VIDEO_ASPECT_RATIOS = ['16:9', '9:16'];

/**
 * What one video job costs, split so a failed second step can refund only its
 * own part. `sound` is 0 unless a sound-feature model was asked for audio.
 * Returns null for an unknown model / sound type.
 */
export function videoCreditBreakdown(modelId, withAudio, soundType = 'effects') {
  const m = VIDEO_MODELS[modelId];
  if (!m) return null;
  if (m.audioMode === 'sound-feature') {
    if (!withAudio) return { video: m.creditsNoAudio, sound: 0, total: m.creditsNoAudio };
    const sound = VIDEO_SOUND_CREDITS[soundType];
    if (sound == null) return null;
    return { video: m.creditsNoAudio, sound, total: m.creditsNoAudio + sound };
  }
  const total = withAudio ? m.creditsWithAudio : m.creditsNoAudio;
  return { video: total, sound: 0, total };
}

/** ISO timestamp of the next 00:00 UTC — the daily credit reset boundary the UI promises. */
export function nextUtcMidnightIso(from = new Date()) {
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + 1)).toISOString();
}

/** Deduct an explicit amount (video jobs price per model, not per type). */
export async function deductCreditsAmount(userId, amount, action) {
  const { data, error } = await getSupabase().rpc('deduct_credits', {
    p_user_id: userId,
    p_cost: amount,
    p_action: action,
  });
  if (error) throw error;
  return { success: !!data, amount };
}

export async function deductCredits(userId, type) {
  const amount = CREDIT_COSTS[type] ?? 1;
  return deductCreditsAmount(userId, amount, type);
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
