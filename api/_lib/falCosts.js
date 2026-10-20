/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/falCosts.js — the ONE place that knows what fal.ai charges us, and the ONLY place a
// star price is decided. Every star price the server charges and the UI shows is computed here:
//
//   1 star = USD 0.02 of fal cost        stars = max(1, ceil(fal_usd / 0.02))
//
// Prices were read from each model's fal.ai page on 2026-10-20 (source URL beside every entry).
// `verified: true`  — the page states this exact price.
// `verified: 'derived'` — the page states a base price and a multiplier; the figure is arithmetic.
// `verified: 'assumed'` — the page does not state it; the figure is a deliberate worst case.
// scripts/price-guard.mjs lists these and fails if any price would run below the margin floor.
//
// No price maths exists in the browser: pages read finished star numbers from the GET endpoints.

export const STAR_USD = 0.02;

/** Stars for a fal cost in USD. Always rounds up; never below 1. */
export function starsForUsd(usd) {
  if (!Number.isFinite(usd) || usd < 0) throw new Error(`Bad fal cost: ${usd}`);
  return Math.max(1, Math.ceil(usd / STAR_USD - 1e-9));
}

const FAL = 'https://fal.ai/models/';

// ── Images: text to image ────────────────────────────────────────────────────────────────
// Keys are the quality tiers of api/image.js. `byResolution` is for the two Nano Banana tiers (the
// only models whose API takes a resolution); every other tier has one fixed price.
export const IMAGE_GENERATE_COSTS = {
  standard: {
    endpoint: 'fal-ai/nano-banana-2', source: `${FAL}fal-ai/nano-banana-2`,
    byResolution: { '1K': 0.08, '2K': 0.12, '4K': 0.16 }, verified: 'derived',
    note: 'page: $0.08/image at 1K; 2K = 1.5x, 4K = 2x the standard rate',
  },
  premium: {
    endpoint: 'fal-ai/nano-banana-pro', source: `${FAL}fal-ai/nano-banana-pro`,
    byResolution: { '1K': 0.15, '2K': 0.15, '4K': 0.30 }, verified: 'derived',
    note: 'page: $0.15/image; "4K outputs will be charged at double the standard rate"; 2K has no separate price, so it is taken at the base rate',
  },
  sharp: {
    endpoint: 'openai/gpt-image-2', source: `${FAL}openai/gpt-image-2`,
    // We send quality "medium" (see api/_lib/falai.js). Largest size we ever request is 1024x1024
    // (square_hd): medium $0.053. The 832x1040 and 1344x576 custom sizes are smaller.
    usd: 0.053, verified: true,
    note: 'quality pinned to medium; 1024x1024 medium = $0.053 (high would be $0.211)',
  },
  creative: {
    endpoint: 'xai/grok-imagine-image/quality/text-to-image', source: `${FAL}xai/grok-imagine-image/quality/text-to-image`,
    usd: 0.07, verified: true, // we request resolution 2k: $0.07 (1k is $0.05)
    note: 'we request 2k: $0.07/image',
  },
  studio: {
    endpoint: 'fal-ai/flux-2-pro', source: `${FAL}fal-ai/flux-2-pro`,
    // $0.03 first MP + $0.015 per extra MP, rounded UP to a whole MP. square_hd is 1024x1024 =
    // 1.05 MP, which rounds up to 2 MP in the worst case; every other size we send is under 1 MP.
    usd: 0.03 + 0.015, verified: 'assumed',
    note: 'worst case: 1024x1024 billed as 2 MP = $0.045 (a binary-megapixel bill would be $0.03)',
  },
};

// ── Images: edit tools (Variations, Upscale, Expand, Edit, Change Background, Face Swap) ──
// Every tool sends exactly ONE input image. Upscale is the only tool that asks for 4K.
export const IMAGE_EDIT_COSTS = {
  standard: {
    endpoint: 'fal-ai/nano-banana-2/edit', source: `${FAL}fal-ai/nano-banana-2/edit`,
    byResolution: { '1K': 0.08, '4K': 0.16 }, verified: 'derived',
    note: 'no input-image charge on the page',
  },
  premium: {
    endpoint: 'fal-ai/nano-banana-pro/edit', source: `${FAL}fal-ai/nano-banana-pro/edit`,
    byResolution: { '1K': 0.15, '4K': 0.30 }, verified: 'derived',
    note: 'page: $0.15 base, 4K double; no input-image charge',
  },
  sharp: {
    endpoint: 'openai/gpt-image-2/edit', source: `${FAL}openai/gpt-image-2/edit`,
    // image_size is 'auto' (follows the source). Price table includes one input image. Worst case in
    // the table at medium quality is a 3840x2160 output.
    usd: 0.113, verified: 'assumed',
    note: 'quality pinned to medium; priced at the table maximum (3840x2160 medium) because output size follows the source',
  },
  creative: {
    endpoint: 'xai/grok-imagine-image/quality/edit', source: `${FAL}xai/grok-imagine-image/quality/edit`,
    usd: 0.07 + 0.01, verified: true, // 2k output $0.07 + $0.01 for the single input image
    note: '2k output $0.07 + $0.01 per input image (we send one)',
  },
  studio: {
    endpoint: 'fal-ai/flux-2-pro/edit', source: `${FAL}fal-ai/flux-2-pro/edit`,
    // $0.03 first output MP + $0.015 per extra MP of input AND output. The server refuses a source
    // over FLUX_EDIT_MAX_INPUT_PIXELS (4 MP) and fal caps output at 4 MP: 0.03 + 0.015 x (3 + 4).
    usd: 0.03 + 0.015 * 7, verified: 'assumed',
    note: 'worst case with the 4 MP input cap: 4 MP out + 4 MP in = $0.135',
  },
};

/** Largest source image (in pixels) Studio Pro edits accept — the cap the Studio Pro edit price assumes. */
export const FLUX_EDIT_MAX_INPUT_PIXELS = 4 * 1024 * 1024;

const costOf = (entry, resolution) => {
  if (entry.byResolution) {
    const usd = entry.byResolution[resolution];
    if (usd == null) throw new Error(`No fal cost for resolution ${resolution}`);
    return usd;
  }
  return entry.usd;
};

/** Stars for one generated image. `resolution` only matters for the two Nano Banana tiers. */
export function imageGenerateStars(quality, resolution = '1K') {
  const entry = IMAGE_GENERATE_COSTS[quality];
  if (!entry) return null;
  return starsForUsd(costOf(entry, resolution));
}

/** Stars for one edit-tool run. Upscale asks the provider for 4K; every other tool runs at 1K. */
export function imageEditStars(tool, quality) {
  const entry = IMAGE_EDIT_COSTS[quality];
  if (!entry) return null;
  return starsForUsd(costOf(entry, tool === 'upscale' ? '4K' : '1K'));
}

// ── Video: USD per second of output, per model (api/_lib/credits.js VIDEO_MODELS reads these) ──
// Image to video costs the same per second; Grok adds a flat $0.002 per input image.
export const VIDEO_COSTS = {
  'minimax-h3': {
    source: `${FAL}minimax/h3/text-to-video`, verified: true,
    perSecond: ({ resolution }) => ({ '480P': 0.05, '768P': 0.06 })[resolution],
  },
  'wan-3': {
    source: `${FAL}alibaba/wan-3.0/text-to-video`, verified: true,
    perSecond: ({ resolution }) => ({ '480p': 0.05, '720p': 0.10 })[resolution],
  },
  'kling-3-standard': {
    source: `${FAL}fal-ai/kling-video/v3/standard/text-to-video`, verified: true,
    perSecond: ({ withAudio }) => (withAudio ? 0.126 : 0.084),
  },
  'veo-3-1': {
    // OFF in the product (fal retires the endpoints 2026-10-22). Kept so a deliberate re-enable still prices correctly.
    source: `${FAL}fal-ai/veo3.1`, verified: 'assumed',
    perSecond: ({ withAudio }) => (withAudio ? 0.40 : 0.20),
  },
  'seedance-2': {
    source: `${FAL}bytedance/seedance-2.0/text-to-video`, verified: true,
    perSecond: ({ resolution }) => ({ '720p': 0.3034, '1080p': 0.682 })[resolution],
  },
  'seedance-2-5': {
    source: `${FAL}bytedance/seedance-2.5/text-to-video`, verified: true, // "roughly", 16:9 — the token formula is authoritative
    perSecond: ({ resolution }) => ({ '480p': 0.2205, '720p': 0.4730 })[resolution],
  },
  'grok-imagine': {
    source: `${FAL}xai/grok-imagine-video/text-to-video`, verified: true,
    perSecond: ({ resolution }) => ({ '480p': 0.05, '720p': 0.07 })[resolution],
    i2vFlatUsd: 0.002,
  },
};

/**
 * Stars per second of video, and the total for `duration` seconds.
 * Per-second stars are rounded up first (video = per-second stars x seconds), so a longer clip is never
 * priced below its real cost. A flat per-job fee (Grok image input) is spread over the seconds.
 */
export function videoStars(modelId, { resolution = null, withAudio = false, duration, mode = 'text' }) {
  const c = VIDEO_COSTS[modelId];
  if (!c) return null;
  const perSecond = c.perSecond({ resolution, withAudio });
  if (!Number.isFinite(perSecond)) return null;
  const flat = mode === 'image' ? (c.i2vFlatUsd || 0) : 0;
  const perSecondStars = starsForUsd(perSecond + flat / duration);
  return { perSecondStars, total: perSecondStars * duration };
}

// ── Sound ───────────────────────────────────────────────────────────────────────────────
export const SOUND_COSTS = {
  createMusic:        { endpoint: 'fal-ai/minimax-music/v1.5', source: `${FAL}fal-ai/minimax-music/v1.5`, usd: 0.03, verified: true, note: '$0.03 per generation' },
  // We always request music_length_ms 60000, i.e. exactly one billed minute.
  createMusicPremium: { endpoint: 'fal-ai/elevenlabs/music', source: `${FAL}fal-ai/elevenlabs/music`, usd: 0.60, verified: true, note: '$0.60 per output minute, rounded up; we request 60 s' },
  textToSpeech:       { endpoint: 'fal-ai/elevenlabs/tts/eleven-v3', source: `${FAL}fal-ai/elevenlabs/tts/eleven-v3`, usdPerThousandChars: 0.10, verified: true },
  soundEffects:       { endpoint: 'fal-ai/elevenlabs/sound-effects/v2', source: `${FAL}fal-ai/elevenlabs/sound-effects/v2`, usdPerSecond: 0.002, verified: true },
  // Added to a silent video when the user asks for sound (minimax-h3 and wan-3 only).
  mergeAudioVideo:    { endpoint: 'fal-ai/ffmpeg-api/merge-audio-video', source: `${FAL}fal-ai/ffmpeg-api/merge-audio-video`, usdPerSecond: 0.0002, verified: true },
};

export const TTS_CHAR_CAP = 500;
export const SFX_DURATION_CAP = 10; // seconds

/** Stars for a Text to Speech request of `chars` characters: stars per 1K characters, rounded up, min 1. */
export function ttsStars(chars) {
  const n = Math.max(0, Math.floor(Number(chars) || 0));
  const perThousand = starsForUsd(SOUND_COSTS.textToSpeech.usdPerThousandChars) ; // 5 stars per 1K characters
  return Math.max(1, Math.ceil((n * perThousand) / 1000 - 1e-9));
}

/** Stars for a Sound Effects clip of `seconds` seconds (the server caps it at SFX_DURATION_CAP). */
export function soundEffectsStars(seconds = SFX_DURATION_CAP) {
  return starsForUsd(SOUND_COSTS.soundEffects.usdPerSecond * seconds);
}

export const musicStars = (tier) => starsForUsd(SOUND_COSTS[tier === 'premium' ? 'createMusicPremium' : 'createMusic'].usd);

/**
 * The add-on a silent video model charges for generated sound, priced at the LONGEST clip those models
 * offer (10 s) so the one number shown in the studio always covers the real cost.
 */
export function videoSoundStars(soundType, seconds = 10) {
  const merge = SOUND_COSTS.mergeAudioVideo.usdPerSecond * seconds;
  const sound = soundType === 'music' ? SOUND_COSTS.createMusic.usd : SOUND_COSTS.soundEffects.usdPerSecond * seconds;
  return starsForUsd(sound + merge);
}

// ── Video tools that take an uploaded clip (api/_lib/videoTools.js) ───────────────────────────────
// USD per second of clip. Stars = (stars per second, rounded up) x (clip seconds, rounded up).
export const VIDEO_TOOL_COSTS = {
  'edit-video': {
    endpoint: 'decart/lucy-edit/pro', source: `${FAL}decart/lucy-edit/pro`, verified: true,
    usdPerSecond: ({ resolution }) => ({ '480p': 0.10, '720p': 0.15 })[resolution],
  },
  'motion-sync': {
    endpoint: 'fal-ai/kling-video/v2.6/standard/motion-control', source: `${FAL}fal-ai/kling-video/v2.6/standard/motion-control`, verified: true,
    usdPerSecond: () => 0.07,
  },
  'lip-sync': {
    // $3 / $5 per minute of video. The page does not say how a partial minute is billed; we price per second.
    endpoint: 'fal-ai/sync-lipsync/v2', source: `${FAL}fal-ai/sync-lipsync/v2`, verified: 'assumed',
    usdPerSecond: ({ quality }) => (quality === 'pro' ? 5 / 60 : 3 / 60),
  },
  'relight': {
    endpoint: 'minimax/h3-max/relight', source: `${FAL}minimax/h3-max/relight`, verified: true,
    usdPerSecond: ({ resolution }) => ({ '480P': 0.05, '768P': 0.08, '1080P': 0.16 })[resolution],
  },
};

/** Stars for `seconds` (already rounded up) of an uploaded clip. Null when the options are not priced. */
export function toolStars(id, seconds, options) {
  const c = VIDEO_TOOL_COSTS[id];
  const rate = c?.usdPerSecond(options);
  if (!(rate > 0)) return null;
  return starsForUsd(rate) * seconds;
}
