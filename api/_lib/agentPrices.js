/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/agentPrices.js — the Agent API's price table and its "how many stars will this cost" estimate.
//
// NO pricing logic lives here. The table is assembled from the very same GET answers the website's own pages read
// (api/image.js, api/image-tools.js, api/video.js, api/sound.js, api/sound-tools.js), called in-process; the estimate
// calls the same exported functions the charging code calls (resolveImageCharge, videoCreditBreakdown, ttsStars, ...).
// So /prices, the 402 pre-check and the real charge cannot disagree.
import imageHandler, { resolveImageCharge } from '../image.js';
import imageToolsHandler from '../image-tools.js';
import videoHandler from '../video.js';
import soundHandler from '../sound.js';
import soundToolsHandler from '../sound-tools.js';
import { videoCreditBreakdown, VIDEO_MODELS } from './credits.js';
import { ttsStars, soundEffectsStars, musicStars, SFX_DURATION_CAP, toolStars } from './falCosts.js';
import { TOOL_MIN_SECONDS, TOOL_MAX_SECONDS } from './videoMedia.js';
import { invokeHandler } from './agentInvoke.js';
import { writerModel, priceFor, allowedModels } from './claudeWriter.js';
import { visionModel, visionCostUsd } from './claudeVision.js';

export const IMAGE_MODELS = ['standard', 'premium', 'sharp', 'creative', 'studio'];
export const IMAGE_RESOLUTIONS = ['1K', '2K', '4K'];
export const IMAGE_ASPECTS = ['16:9', '9:16', '1:1', '4:5', '3:4', '21:9'];

const get = async (handler, userId, query = {}) => {
  const r = await invokeHandler(handler, { method: 'GET', query, userId });
  if (r.status !== 200) throw new Error(`price source answered ${r.status}`);
  return r.body;
};

/** The full machine-readable table. Same numbers as the studio pages. */
export async function buildPrices(userId) {
  const [img, edit, vid, music, tts, sfx] = await Promise.all([
    get(imageHandler, userId),
    get(imageToolsHandler, userId, { tool: 'editImage' }),
    get(videoHandler, userId),
    get(soundHandler, userId),
    get(soundToolsHandler, userId, { tool: 'textToSpeech' }),
    get(soundToolsHandler, userId, { tool: 'soundEffects' }),
  ]);

  const supported = new Set(img.resolution?.supportedQualities || []);
  const textToImage = {};
  for (const model of IMAGE_MODELS) {
    textToImage[model] = supported.has(model)
      ? { by_resolution: Object.fromEntries(IMAGE_RESOLUTIONS.map((r) => [r, resolveImageCharge(model, r).stars])), stars: null }
      : { by_resolution: null, stars: resolveImageCharge(model, undefined).stars };
  }

  const models = {};
  for (const m of vid.models) {
    models[m.id] = {
      label: m.label, tier: m.tier, audio_mode: m.audioMode, aspect_ratios: m.aspects, durations_s: m.durations,
      default_duration_s: m.defaultDuration, resolutions: m.resolutions, default_resolution: m.defaultResolution,
      available: m.available, stars: { text_to_video: m.prices.text, image_to_video: m.prices.image },
    };
  }

  return {
    unit: 'stars',
    note: 'Every number is what the server actually charges.',
    image: {
      aspect_ratios: IMAGE_ASPECTS, resolutions: IMAGE_RESOLUTIONS,
      text_to_image: textToImage,
      edit_with_references: { stars: edit.pricing, max_reference_images: { standard: 3, premium: 3, sharp: 1, creative: 1, studio: 1 } },
    },
    video: {
      price_key_format: 'duration_s|resolution (- when the model has none)|audio (1 on, 0 off)',
      models,
      sound_add_on_stars: vid.soundCredits,
    },
    lipsync: {
      stars_per_second: { standard: toolStars('lip-sync', 1, { quality: 'standard' }), pro: toolStars('lip-sync', 1, { quality: 'pro' }) },
      min_seconds: TOOL_MIN_SECONDS, max_seconds: TOOL_MAX_SECONDS, billed: 'the clip you send, in whole seconds rounded up',
      note: 'POST /lipsync { video_url, audio_url }: the clip is billed by its length. A 5 s clip costs 5 x stars_per_second.',
    },
    audio: {
      tts: { stars_per_1000_characters: tts.perThousandChars, minimum_stars: 1, max_characters: tts.maxChars, stars_at_max_characters: tts.pricing.standard },
      sfx: { stars: sfx.pricing.standard, max_seconds: SFX_DURATION_CAP },
      music: { stars: music.pricing, note: 'The model decides the track length; premium is about 60 seconds.' },
    },
    chat: { stars: 0, note: 'Legacy. Scripts are written by /write.' },
    write: { stars: 0, billing: 'usd', model: writerModel(), usd_per_million_input_tokens: priceFor(writerModel()).in, usd_per_million_output_tokens: priceFor(writerModel()).out,
      models: Object.fromEntries(Object.entries(allowedModels()).map(([alias, id]) => [alias, { model: id, usd_per_million_input_tokens: priceFor(id).in, usd_per_million_output_tokens: priceFor(id).out }])),
      max_output_tokens: 8000, structured_output: true,
      note: 'Claude writes every script. The cost is reported in USD on each answer (cost_usd), not in stars.' },
    vision: { stars: 0, billing: 'usd', model: visionModel(), usd_per_million_input_tokens: visionCostUsd(visionModel(), 1e6, 0), usd_per_million_output_tokens: visionCostUsd(visionModel(), 0, 1e6),
      note: 'Claude reads the pictures. The cost is reported in USD on each answer (cost_usd), not in stars. About 1,230 input tokens for a 2x2 grid of four 640x360 frames.' },
  };
}

/**
 * Stars this request will cost, using the charging code's own functions. null = unknown (the real handler will validate
 * and refuse); 0 for chat.
 */
export async function estimateStars(endpoint, body, userId) {
  switch (endpoint) {
    case 'chat':
    case 'write':
    case 'vision':
      return 0;
    case 'image': {
      const model = body.model || 'standard';
      if (Array.isArray(body.reference_image_urls) && body.reference_image_urls.length) {
        const edit = await get(imageToolsHandler, userId, { tool: 'editImage' });
        return edit.pricing?.[model] ?? null;
      }
      const c = resolveImageCharge(model, body.resolution || undefined);
      return c.ok ? c.stars : null;
    }
    case 'video': {
      const mode = body.image_url ? 'image' : 'text';
      const m = VIDEO_MODELS[body.model];
      if (!m) return null;
      const b = videoCreditBreakdown(body.model, {
        mode, withAudio: body.audio === true, duration: body.duration, resolution: body.resolution,
        soundType: body.sound_type === 'music' ? 'music' : 'effects',
      });
      return b ? b.total : null;
    }
    case 'lipsync':
      return null;                                           // priced from the clip's real length by the tool itself (see /prices lipsync)
    case 'tts':
      return typeof body.text === 'string' && body.text.trim() ? ttsStars(body.text.trim().length) : null;
    case 'sfx': {
      const s = Math.min(Math.max(Number(body.duration) || SFX_DURATION_CAP, 0.5), SFX_DURATION_CAP);
      return soundEffectsStars(s);
    }
    case 'music':
      return musicStars(body.model === 'standard' ? 'standard' : 'premium');
    default:
      return null;
  }
}
