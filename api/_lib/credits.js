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

// ---- Text to Video + Image to Video: one config map is the single source of truth ----
//
// audioMode:
//   'toggle'        — the model has a real generate_audio switch (Kling, Veo).
//                     baseCredits.noAudio / baseCredits.withAudio differ.
//   'always'        — audio is generated inside the same pass at the same fal
//                     price (Seedance, Grok). "Without audio" only mutes the
//                     browser player; the delivered file still has the track.
//                     Both base credit values are equal.
//   'sound-feature' — the video is always generated silent (MiniMax H3, Wan 3).
//                     "With audio" adds a second step: a Sound Effects clip is
//                     generated and merged onto the video (+VIDEO_SOUND_CREDITS).
//
// PRICING. Every model has a default option (defaultDuration x defaultResolution)
// whose credit price was set by hand (baseCredits — 1 credit ~ Rs 4 on the Mega
// pack). Any other duration / resolution is priced at the SAME margin as that
// default: credits = ceil(baseCredits x falCost(option) / falCost(default)),
// where falCost = perSecond(...) x seconds, from each model's fal.ai page
// (checked 2026-10-09). So the approved default prices never change, and a
// longer or sharper clip costs in proportion to what it costs us. The client
// only ever reads the finished price table from GET /api/video — no price
// maths exists in the browser.
//
// IMAGE TO VIDEO. Same options and same prices as text to video: fal's image-to-
// video price per second matches text-to-video for all seven models (differences
// under 1%, Grok adds a flat $0.002 per input image). i2v.priceRatio records
// (i2v $/s) / (t2v $/s); credits are only rescaled if it is outside 0.8–1.2.
//
//   model         t2v $/s                         i2v $/s                 ratio
//   minimax-h3    480P .05  768P .06              same                    1.00
//   wan-3         480p .05  720p .10              same                    1.00
//   kling-3       .084 / .126 (audio off/on)      same                    1.00
//   veo-3-1       .20 / .40                       .20 / .40               1.00  (i2v endpoint deprecates 2026-10-22 -> disabled)
//   seedance-2    720p .3034  1080p .682          720p .3024  1080p .682  1.00
//   seedance-2-5  480p .2205  720p .4730          same                    1.00
//   grok-imagine  480p .05  720p .07              same (+$0.002 / image)  1.00
export const VIDEO_SOUND_CREDITS = { effects: 1, music: 2 };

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
    perSecond: ({ resolution }) => ({ '480P': 0.05, '768P': 0.06 })[resolution],
    baseCredits: { noAudio: 7, withAudio: null },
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
    perSecond: ({ resolution }) => ({ '480p': 0.05, '720p': 0.10 })[resolution],
    baseCredits: { noAudio: 7, withAudio: null },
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
    perSecond: ({ withAudio }) => (withAudio ? 0.126 : 0.084),
    baseCredits: { noAudio: 12, withAudio: 18 },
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
    perSecond: ({ withAudio }) => (withAudio ? 0.40 : 0.20),
    baseCredits: { noAudio: 22, withAudio: 40 },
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
    perSecond: ({ resolution }) => ({ '720p': 0.3034, '1080p': 0.682 })[resolution],
    baseCredits: { noAudio: 40, withAudio: 40 },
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
    perSecond: ({ resolution }) => ({ '480p': 0.2205, '720p': 0.4730 })[resolution],
    baseCredits: { noAudio: 70, withAudio: 70 },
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
    perSecond: ({ resolution }) => ({ '480p': 0.05, '720p': 0.07 })[resolution],
    baseCredits: { noAudio: 9, withAudio: 9 },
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

function falCost(m, { duration, resolution, withAudio }) {
  const perSecond = m.perSecond({ resolution, withAudio: m.audioMode === 'toggle' ? !!withAudio : false });
  return perSecond * duration;
}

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

  const audioKey = m.audioMode === 'toggle' && withAudio ? 'withAudio' : 'noAudio';
  const base = m.baseCredits[audioKey];
  const defaults = { duration: m.defaultDuration, resolution: m.defaultResolution, withAudio: !!withAudio };
  const ratio = falCost(m, { ...opts, withAudio }) / falCost(m, defaults);
  let video = Math.ceil(base * ratio - 1e-9);

  if (mode === 'image') {
    const pr = m.i2v.priceRatio ?? 1;
    if (pr > 1.2 || pr < 0.8) video = Math.ceil(video * pr - 1e-9);
  }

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
      && userRow.image_credits_daily > parseInt(process.env.DAILY_FREE_GENERATIONS || '100');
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
