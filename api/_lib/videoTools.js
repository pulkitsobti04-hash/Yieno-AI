/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/videoTools.js — the four video tools that take an uploaded clip:
// Edit Video, Motion Sync, Lip Sync and Relight. (Smart Shot is not here: it is Text/Image to
// Video with a camera-move builder, see js/components/VideoStudio.js.)
//
// One config map is the single source of truth for each tool: provider endpoint, the exact input
// body it expects, the options it offers and what it costs. Endpoints, input fields and per-second
// prices were read from each model's public page on 2026-10-09 (see the comment on every entry).
// Nothing here is shown to a user: the browser gets publicVideoTool() — labels, options and a
// finished price table — and never an endpoint.
//
// PRICING. Every tool is billed by the provider per second of video, so credits are too:
//
//     credits = ceil( providerUSDperSecond × seconds × 88 ₹/$  ÷  (₹4 per credit × (1 − 30%)) )
//
// i.e. the price is set so that, at the lowest pack rate (₹4 per credit on the Mega pack), at least
// 30% of what the user pays is margin. `seconds` is the clip's real length read from the uploaded
// file on the server (api/_lib/videoMedia.js), rounded up, never a number the browser sends.
// To change the policy change TOOL_PRICING below; to change one tool's cost change its usdPerSecond.
import { TOOL_MIN_SECONDS, TOOL_MAX_SECONDS } from './videoMedia.js';

export const TOOL_PRICING = { usdToInr: 88, creditInr: 4, minMargin: 0.30 };

const creditsFor = (usd) => Math.ceil((usd * TOOL_PRICING.usdToInr) / (TOOL_PRICING.creditInr * (1 - TOOL_PRICING.minMargin)) - 1e-9);

export const VIDEO_TOOLS = {
  // decart/lucy-edit/pro — "$0.15 per video second for 720p, $0.10 per video second for 480p".
  // Input: prompt (required), video_url (required), resolution, enhance_prompt, sync_mode (we send false:
  // true would return a data URI instead of a file URL).
  'edit-video': {
    label: 'Edit Video',
    endpoint: 'decart/lucy-edit/pro',
    needs: ['video'],
    prompt: 'required',
    resolutions: ['480p', '720p'], defaultResolution: '720p',
    options: {},
    usdPerSecond: ({ resolution }) => ({ '480p': 0.10, '720p': 0.15 })[resolution],
    input: ({ prompt, videoUrl, resolution }) => ({ prompt, video_url: videoUrl, resolution, enhance_prompt: true, sync_mode: false }),
  },

  // fal-ai/kling-video/v2.6/standard/motion-control — "$0.07 per second". Moves the motion of a reference
  // video onto a character image. character_orientation 'image' allows at most 10 s of reference video,
  // 'video' up to 30 s (we cap every tool at 15 s).
  'motion-sync': {
    label: 'Motion Sync',
    endpoint: 'fal-ai/kling-video/v2.6/standard/motion-control',
    needs: ['video', 'image'],
    prompt: 'optional',
    resolutions: null, defaultResolution: null,
    options: {
      orientation: { values: ['video', 'image'], default: 'video' },
      keepSound: { values: [true, false], default: true },
    },
    maxSecondsFor: ({ orientation }) => (orientation === 'image' ? 10 : TOOL_MAX_SECONDS),
    usdPerSecond: () => 0.07,
    input: ({ prompt, videoUrl, imageUrl, orientation, keepSound }) => ({
      ...(prompt ? { prompt } : {}),
      image_url: imageUrl, video_url: videoUrl,
      character_orientation: orientation, keep_original_sound: !!keepSound,
    }),
  },

  // fal-ai/sync-lipsync/v2 — "$3 per minute of video" (lipsync-2); the Pro variant "$5 per minute".
  // Input: video_url + audio_url (both required), model, sync_mode (what to do when audio and video differ in length).
  'lip-sync': {
    label: 'Lip Sync',
    endpoint: 'fal-ai/sync-lipsync/v2',
    needs: ['video', 'audio'],
    prompt: 'none',
    resolutions: null, defaultResolution: null,
    options: {
      quality: { values: ['standard', 'pro'], default: 'standard' },
      syncMode: { values: ['cut_off', 'loop', 'bounce'], default: 'cut_off' },
    },
    usdPerSecond: ({ quality }) => (quality === 'pro' ? 5 / 60 : 3 / 60),
    input: ({ videoUrl, audioUrl, quality, syncMode }) => ({
      model: quality === 'pro' ? 'lipsync-2-pro' : 'lipsync-2',
      video_url: videoUrl, audio_url: audioUrl, sync_mode: syncMode,
    }),
  },

  // minimax/h3-max/relight — "$0.05 per second at 480p, $0.08 at 768p, $0.16 at 1080p, $0.32 at 2K"
  // (2K is not offered). Input: video_url (≤ 15 s) + reference_image_url, a "sphere render showing the target
  // lighting" — the browser draws that sphere from the user's light settings (js/components/VideoToolStudio.js).
  'relight': {
    label: 'Relight Video',
    endpoint: 'minimax/h3-max/relight',
    needs: ['video', 'reference'],
    prompt: 'none',
    resolutions: ['480P', '768P', '1080P'], defaultResolution: '768P',
    options: {},
    usdPerSecond: ({ resolution }) => ({ '480P': 0.05, '768P': 0.08, '1080P': 0.16 })[resolution],
    input: ({ videoUrl, referenceImageUrl, resolution }) => ({
      video_url: videoUrl, reference_image_url: referenceImageUrl,
      resolution, aspect_ratio: 'adaptive', enable_safety_checker: true,
    }),
  },
};

export const isVideoTool = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(VIDEO_TOOLS, id);

/** Same kill switch as the models: VIDEO_DISABLED_MODELS=relight,lip-sync (ids are the tool ids). */
export function isVideoToolEnabled(id) {
  if (!isVideoTool(id)) return false;
  const off = (process.env.VIDEO_DISABLED_MODELS || '').split(',').map((x) => x.trim()).filter(Boolean);
  return !off.includes(id);
}

/** Fills defaults and validates one request's options. Returns null if anything is not on offer. */
export function normalizeToolOptions(id, raw = {}) {
  const t = VIDEO_TOOLS[id];
  if (!t) return null;
  const out = {};
  if (t.resolutions) {
    out.resolution = raw.resolution == null || raw.resolution === '' ? t.defaultResolution : raw.resolution;
    if (!t.resolutions.includes(out.resolution)) return null;
  } else if (raw.resolution != null && raw.resolution !== '') {
    return null;
  }
  for (const [name, def] of Object.entries(t.options)) {
    const v = raw[name] == null || raw[name] === '' ? def.default : raw[name];
    if (!def.values.includes(v)) return null;
    out[name] = v;
  }
  return out;
}

/** Credits for `seconds` of video (already rounded up) with these (normalised) options. Null when the options are invalid. */
export function toolCredits(id, seconds, rawOptions = {}) {
  const t = VIDEO_TOOLS[id];
  const o = normalizeToolOptions(id, rawOptions);
  if (!t || !o || !Number.isFinite(seconds) || seconds < TOOL_MIN_SECONDS || seconds > TOOL_MAX_SECONDS) return null;
  const rate = t.usdPerSecond(o);
  if (!(rate > 0)) return null;
  return creditsFor(rate * Math.ceil(seconds - 1e-6));
}

/** "<seconds>|<resolution or ->|<quality or ->" -> credits, for every option the tool offers. */
export function toolPriceTable(id) {
  const t = VIDEO_TOOLS[id];
  const table = {};
  const resolutions = t.resolutions || [null];
  const qualities = t.options.quality ? t.options.quality.values : [null];
  for (let s = TOOL_MIN_SECONDS; s <= TOOL_MAX_SECONDS; s += 1) {
    for (const resolution of resolutions) {
      for (const quality of qualities) {
        const c = toolCredits(id, s, { ...(resolution ? { resolution } : {}), ...(quality ? { quality } : {}) });
        if (c != null) table[`${s}|${resolution || '-'}|${quality || '-'}`] = c;
      }
    }
  }
  return table;
}

/** What a client may see of a tool: labels, options and the finished price table. No endpoint, no rate. */
export function publicVideoTool(id) {
  const t = VIDEO_TOOLS[id];
  return {
    id,
    label: t.label,
    needs: t.needs,
    prompt: t.prompt,
    resolutions: t.resolutions,
    defaultResolution: t.defaultResolution,
    options: Object.fromEntries(Object.entries(t.options).map(([k, v]) => [k, { values: v.values, default: v.default }])),
    maxSecondsByOrientation: t.maxSecondsFor ? { video: t.maxSecondsFor({ orientation: 'video' }), image: t.maxSecondsFor({ orientation: 'image' }) } : null,
    available: isVideoToolEnabled(id),
    prices: toolPriceTable(id),
  };
}

export const VIDEO_TOOL_LIMITS = { minSeconds: TOOL_MIN_SECONDS, maxSeconds: TOOL_MAX_SECONDS };
