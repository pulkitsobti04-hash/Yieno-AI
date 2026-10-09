/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/data/videoModels.js — DISPLAY text for the seven video models: the name shown
// before the server's price table has loaded, and one plain sentence about each.
// It deliberately holds NO price, duration, resolution or other spec — those come
// from the server (GET /api/video, see js/services/videoPricing.js), so what the
// screen says is what is charged. `id`s and `name`s match VIDEO_MODELS in
// api/_lib/credits.js (a dry-run harness check keeps the names in step).
//
// Order = order in the picker.

export const VIDEO_MODELS = [
  { id: 'seedance-2',       name: 'Seedance 2.0',  blurb: 'Multi-shot clips with sound generated alongside the picture.' },
  { id: 'seedance-2-5',     name: 'Seedance 2.5',  blurb: 'The newer Seedance, with sound generated alongside the picture.' },
  { id: 'kling-3-standard', name: 'Kling 3.0',     blurb: 'Smooth, natural motion with optional built-in sound.' },
  { id: 'veo-3-1',          name: 'Veo 3.1',       blurb: "Google's video model, with optional built-in sound." },
  { id: 'grok-imagine',     name: 'Grok Imagine',  blurb: 'Quick, low-cost clips with sound generated alongside.' },
  { id: 'wan-3',            name: 'Wan 3',         blurb: 'Low-cost clips. Add a generated sound-effect track if you like.' },
  { id: 'minimax-h3',       name: 'MiniMax H3',    blurb: 'Low-cost clips. Add a generated sound-effect track if you like.' },
];

export const VIDEO_MODEL_BY_ID = Object.fromEntries(VIDEO_MODELS.map((m) => [m.id, m]));
