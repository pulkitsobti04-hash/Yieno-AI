/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/credits.js — server-enforced credits + quota, backed by the
// Postgres RPCs in supabase/schema.sql. Never trust a client-sent credit
// balance — every check here re-reads from the DB via the service-role client.
import { getSupabase } from './supabase.js';
import { FREE_DAILY_STARS } from './allowance.js';
import { limitsEnforced } from './limits.js';
import {
  imageGenerateStars, imageEditStars, musicStars, ttsStars, soundEffectsStars, videoSoundStars, videoStars,
  VIDEO_COSTS, TTS_CHAR_CAP, SFX_DURATION_CAP,
} from './falCosts.js';

// Star prices per tool. Every number here is DERIVED from the real fal.ai cost in api/_lib/falCosts.js
// (1 star = USD 0.02, rounded up, minimum 1) — nothing in this table is typed by hand any more.
// Video is priced per model in VIDEO_MODELS below (videoCreditBreakdown()).
// Image prices shown are the default variant (generate: 1K for the API default; the studio sends 2K/4K and
// api/image.js prices that exactly). Edit tiers: standard=Nano Banana 2 edit, premium=Pro edit; upscale is 4K.
export const CREDIT_COSTS = {
  // ---- Chat (fair use, free) ----
  chat: 0,
  aiChat: 0,

  // ---- Image generation (see imageGenerateStars for resolution-aware prices) ----
  image: imageGenerateStars('standard', '1K'),
  createImage: imageGenerateStars('standard', '1K'),
  imagePremium: imageGenerateStars('premium', '1K'),
  imageSharp: imageGenerateStars('sharp'),
  imageCreative: imageGenerateStars('creative'),
  imageStudio: imageGenerateStars('studio'),

  // ---- Image edit tools ----
  imageVariations: imageEditStars('imageVariations', 'standard'),
  changeBg: imageEditStars('changeBg', 'standard'),
  editImage: imageEditStars('editImage', 'standard'),
  expand: imageEditStars('expand', 'standard'),
  faceSwap: imageEditStars('faceSwap', 'standard'),
  upscale: imageEditStars('upscale', 'standard'),
  editPremium: imageEditStars('editImage', 'premium'),
  upscalePremium: imageEditStars('upscale', 'premium'),
  editSharp: imageEditStars('editImage', 'sharp'),
  editCreative: imageEditStars('editImage', 'creative'),
  editStudio: imageEditStars('editImage', 'studio'),

  // ---- Video tools that are not wired to a provider yet (placeholders so deductCredits() has a value) ----
  frameToVideo: 25,
  smartShot: 25,
  editVideo: 20,
  motionSync: 20,
  lipSync: 20,
  relight: 20,

  // ---- Sound ----
  createMusic: musicStars('standard'),
  createMusicPremium: musicStars('premium'),
  textToSpeech: ttsStars(TTS_CHAR_CAP), // the price at the 500-character cap; shorter text costs less (ttsStars)
  soundEffects: soundEffectsStars(SFX_DURATION_CAP),
};

// ---- Text to Video + Image to Video: one config map is the single source of truth ----
//
// audioMode:
//   'toggle'        — the model has a real generate_audio switch (Kling, Veo): price differs with audio.
//   'always'        — audio is generated inside the same pass at the same fal price (Seedance, Grok).
//                     "Without audio" only mutes the browser player; the file still has the track.
//   'sound-feature' — the video is always generated silent (MiniMax H3, Wan 3). "With audio" adds a
//                     second step: a Sound Effects clip is generated and merged on (+VIDEO_SOUND_CREDITS).
//
// PRICING. Video stars = (stars per second) x (seconds), where stars per second = ceil(fal $/s / 0.02),
// minimum 1 — see videoStars() in api/_lib/falCosts.js, which holds every per-second price and its fal.ai
// source. Image to video costs the same per second (Grok adds a flat $0.002 per input image, spread over
// the clip). The browser only ever reads the finished price table from GET /api/video.
export const VIDEO_SOUND_CREDITS = { effects: videoSoundStars('effects'), music: videoSoundStars('music') };

// The Music option for sound-feature models is built but OFF until it has been
// tested by hand (placeholder lyrics, unknown trim-to-5s behaviour). Set
// VIDEO_MUSIC_ENABLED=1 to turn it on — the server rejects soundType 'music'
// otherwise and the UI never offers it.
export function isVideoMusicEnabled() {
  return process.env.VIDEO_MUSIC_ENABLED === '1';
}

const ASPECTS_16_9_AND_9_16 = ['16:9', '9:16'];

export const VIDEO_MODELS = {
  'minimax-h3': {
    label: 'MiniMax H3', tier: null,
    enabled: true, audioMode: 'sound-feature',
    aspects: ASPECTS_16_9_AND_9_16,
    durations: [5, 10], defaultDuration: 5,
    resolutions: ['480P', '768P'], defaultResolution: '480P',
    t2v: {
      endpoint: 'minimax/h3/text-to-video',
      input: ({ prompt, aspectRatio, duration, resolution }) => ({ prompt, duration, resolution, aspect_ratio: aspectRatio }),
    },
    i2v: {
      endpoint: 'minimax/h3/image-to-video', enabled: true, priceRatio: 1,
      // image_url is optional in fal's schema for this endpoint; we always send it.
      input: ({ prompt, imageUrl, duration, resolution }) => ({ prompt, image_url: imageUrl, duration, resolution }),
    },
  },
  'wan-3': {
    label: 'Wan 3', tier: null,
    enabled: true, audioMode: 'sound-feature',
    aspects: ASPECTS_16_9_AND_9_16,
    durations: [5], defaultDuration: 5,
    resolutions: ['480p', '720p'], defaultResolution: '480p',
    t2v: {
      endpoint: 'alibaba/wan-3.0/text-to-video',
      input: ({ prompt, aspectRatio, duration, resolution }) => ({ prompt, duration, resolution, aspect_ratio: aspectRatio, audio: false, enable_prompt_expansion: false }),
    },
    i2v: {
      endpoint: 'alibaba/wan-3.0/image-to-video', enabled: true, priceRatio: 1,
      input: ({ prompt, imageUrl, duration, resolution }) => ({ prompt, start_image_url: imageUrl, duration, resolution, audio: false, enable_prompt_expansion: false }),
    },
  },
  'kling-3-standard': {
    label: 'Kling 3.0', tier: 'Standard',
    enabled: true, audioMode: 'toggle',
    aspects: ASPECTS_16_9_AND_9_16,
    durations: [5, 10], defaultDuration: 5,
    resolutions: null, defaultResolution: null,
    t2v: {
      endpoint: 'fal-ai/kling-video/v3/standard/text-to-video',
      input: ({ prompt, aspectRatio, withAudio, duration }) => ({ prompt, duration: String(duration), aspect_ratio: aspectRatio, generate_audio: !!withAudio }),
    },
    i2v: {
      endpoint: 'fal-ai/kling-video/v3/standard/image-to-video', enabled: true, priceRatio: 1,
      input: ({ prompt, imageUrl, withAudio, duration }) => ({ prompt, start_image_url: imageUrl, duration: String(duration), generate_audio: !!withAudio }),
    },
  },
  'veo-3-1': {
    label: 'Veo 3.1', tier: null,
    // OFF: fal retires BOTH Veo 3.1 endpoints (text and image) on 2026-10-22 and names no
    // replacement. Re-enable only for a deliberate short run, or after re-pointing the endpoints.
    enabled: false, audioMode: 'toggle',
    aspects: ASPECTS_16_9_AND_9_16,
    // Veo only accepts 4s / 6s / 8s — there is no 5s.
    durations: [4, 6, 8], defaultDuration: 4,
    resolutions: ['720p', '1080p'], defaultResolution: '720p',
    t2v: {
      endpoint: 'fal-ai/veo3.1',
      input: ({ prompt, aspectRatio, withAudio, duration, resolution }) => ({ prompt, duration: `${duration}s`, resolution, aspect_ratio: aspectRatio, generate_audio: !!withAudio }),
    },
    i2v: {
      // fal's image-to-video page carries "This endpoint will be deprecated on
      // October 22, 2026". Verified and wired, but OFF until you decide to run
      // it for its last days (flip `enabled`) — see the i2v table in the report.
      endpoint: 'fal-ai/veo3.1/image-to-video', enabled: false, priceRatio: 1,
      input: ({ prompt, imageUrl, withAudio, duration, resolution }) => ({ prompt, image_url: imageUrl, duration: `${duration}s`, resolution, aspect_ratio: 'auto', generate_audio: !!withAudio }),
    },
  },
  'seedance-2': {
    label: 'Seedance 2.0', tier: null,
    enabled: true, audioMode: 'always',
    aspects: ASPECTS_16_9_AND_9_16,
    durations: [4, 6, 8, 10], defaultDuration: 4,
    resolutions: ['720p', '1080p'], defaultResolution: '720p',
    t2v: {
      endpoint: 'bytedance/seedance-2.0/text-to-video',
      input: ({ prompt, aspectRatio, duration, resolution }) => ({ prompt, duration: String(duration), resolution, aspect_ratio: aspectRatio, generate_audio: true }),
    },
    i2v: {
      endpoint: 'bytedance/seedance-2.0/image-to-video', enabled: true, priceRatio: 1,
      input: ({ prompt, imageUrl, duration, resolution }) => ({ prompt, image_url: imageUrl, duration: String(duration), resolution, aspect_ratio: 'auto', generate_audio: true }),
    },
  },
  'seedance-2-5': {
    label: 'Seedance 2.5', tier: null,
    enabled: true, audioMode: 'always',
    aspects: ASPECTS_16_9_AND_9_16,
    durations: [4, 5, 8, 10], defaultDuration: 5,
    resolutions: ['480p', '720p'], defaultResolution: '720p',
    t2v: {
      endpoint: 'bytedance/seedance-2.5/text-to-video',
      input: ({ prompt, aspectRatio, duration, resolution }) => ({ prompt, duration: String(duration), resolution, aspect_ratio: aspectRatio, generate_audio: true }),
    },
    i2v: {
      endpoint: 'bytedance/seedance-2.5/image-to-video', enabled: true, priceRatio: 1,
      input: ({ prompt, imageUrl, duration, resolution }) => ({ prompt, image_url: imageUrl, duration: String(duration), resolution, aspect_ratio: 'auto', generate_audio: true }),
    },
  },
  'grok-imagine': {
    label: 'Grok Imagine', tier: null,
    enabled: true, audioMode: 'always',
    aspects: ASPECTS_16_9_AND_9_16,
    // fal's page does not state a duration range; only the length already in use is offered.
    durations: [5], defaultDuration: 5,
    resolutions: ['480p', '720p'], defaultResolution: '480p',
    t2v: {
      endpoint: 'xai/grok-imagine-video/text-to-video',
      input: ({ prompt, aspectRatio, duration, resolution }) => ({ prompt, duration, resolution, aspect_ratio: aspectRatio }),
    },
    i2v: {
      endpoint: 'xai/grok-imagine-video/image-to-video', enabled: true, priceRatio: 1,
      input: ({ prompt, imageUrl, duration, resolution }) => ({ prompt, image_url: imageUrl, duration, resolution }),
    },
  },
};

export const VIDEO_MODES = ['text', 'image'];

/** True if the model offers this mode at all (image-to-video needs an i2v block). */
export function modelHasMode(modelId, mode = 'text') {
  const m = VIDEO_MODELS[modelId];
  if (!m) return false;
  return mode === 'image' ? !!m.i2v : !!m.t2v;
}

// Per-model kill switch. A model/mode is available unless its map entry has
// `enabled: false` (or `i2v.enabled: false`) OR it is listed in the
// VIDEO_DISABLED_MODELS env var: comma-separated, each entry either a bare id
// ("veo-3-1" switches it off for text AND image) or id:mode ("veo-3-1:image",
// "seedance-2-5:text"). The env var is the no-code way to switch something off
// after a failed manual test: set it in Vercel and redeploy. A disabled
// model shows "Unavailable" in the studio and the server refuses it with a 400
// before any job row, charge or fal call.
export function isVideoModelEnabled(modelId, mode = 'text') {
  const m = VIDEO_MODELS[modelId];
  if (!m || m.enabled === false || !modelHasMode(modelId, mode)) return false;
  if (mode === 'image' && m.i2v.enabled === false) return false;
  const off = (process.env.VIDEO_DISABLED_MODELS || '').split(',').map((x) => x.trim()).filter(Boolean);
  return !off.includes(modelId) && !off.includes(`${modelId}:${mode}`);
}

/** Aspect ratios offered by at least one model (used for validation messages). */
export const VIDEO_ASPECT_RATIOS = ['16:9', '9:16'];

/** Fills in defaults and checks a duration / resolution / aspect against the model's real options. Returns null if invalid. */
export function normalizeVideoOptions(modelId, { duration, resolution, aspectRatio } = {}) {
  const m = VIDEO_MODELS[modelId];
  if (!m) return null;
  const d = duration == null || duration === '' ? m.defaultDuration : Number(duration);
  if (!m.durations.includes(d)) return null;
  let r = null;
  if (m.resolutions) {
    r = resolution == null || resolution === '' ? m.defaultResolution : resolution;
    if (!m.resolutions.includes(r)) return null;
  } else if (resolution != null && resolution !== '') {
    return null;
  }
  const a = aspectRatio == null || aspectRatio === '' ? '16:9' : aspectRatio;
  if (!m.aspects.includes(a)) return null;
  return { duration: d, resolution: r, aspectRatio: a };
}

export const videoPriceKey = (duration, resolution, withAudio) => `${duration}|${resolution || '-'}|${withAudio ? 1 : 0}`;

/**
 * What one video job costs, split so a failed second step can refund only its
 * own part. `sound` is 0 unless a sound-feature model was asked for audio.
 * Returns null for an unknown model, an invalid option or an unknown sound type.
 * Options not given default to the model's default duration / resolution.
 */
export function videoCreditBreakdown(modelId, { mode = 'text', withAudio = false, duration, resolution, soundType = 'effects' } = {}) {
  const m = VIDEO_MODELS[modelId];
  if (!m || !modelHasMode(modelId, mode)) return null;
  const opts = normalizeVideoOptions(modelId, { duration, resolution });
  if (!opts) return null;

  const priced = videoStars(modelId, {
    resolution: opts.resolution,
    withAudio: m.audioMode === 'toggle' ? !!withAudio : false,
    duration: opts.duration,
    mode,
  });
  if (!priced) return null;
  const video = priced.total;

  if (m.audioMode === 'sound-feature' && withAudio) {
    const sound = VIDEO_SOUND_CREDITS[soundType];
    if (sound == null) return null;
    return { video, sound, total: video + sound };
  }
  return { video, sound: 0, total: video };
}

/** The finished price table for one model and mode: { "<duration>|<resolution or ->|<0/1 audio>": credits }. */
export function videoPriceTable(modelId, mode = 'text') {
  const m = VIDEO_MODELS[modelId];
  const table = {};
  for (const duration of m.durations) {
    for (const resolution of (m.resolutions || [null])) {
      for (const withAudio of [false, true]) {
        const b = videoCreditBreakdown(modelId, { mode, withAudio, duration, resolution });
        table[videoPriceKey(duration, resolution, withAudio)] = b ? b.total : null;
      }
    }
  }
  return table;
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
  if (!limitsEnforced()) return { result: 'OK', nearCapacity: false }; // testing: no daily caps (api/_lib/limits.js)
  const perUserCap = parseInt(process.env.DAILY_FREE_GENERATIONS || '100');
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
  if (!limitsEnforced()) return { result: 'OK' }; // testing: no daily caps (api/_lib/limits.js)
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
      && userRow.image_credits_daily > FREE_DAILY_STARS; // above the free top-up = stars that were bought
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
  if (!limitsEnforced()) return 'OK'; // testing: no daily cap (api/_lib/limits.js)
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
