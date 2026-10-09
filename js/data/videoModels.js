/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/data/videoModels.js — DISPLAY text for the seven video models: the name shown
// before the server's price table has loaded, and one plain sentence about each.
// `best` is a two-word "best for" tag taken from that same description (no new claim).
// It deliberately holds NO price, duration, resolution or other spec — those come
// from the server (GET /api/video, see js/services/videoPricing.js), so what the
// screen says is what is charged. `id`s and `name`s match VIDEO_MODELS in
// api/_lib/credits.js (a dry-run harness check keeps the names in step).
//
// Order = order in the picker.

export const VIDEO_MODELS = [
  { id: 'seedance-2',       name: 'Seedance 2.0',  best: 'Multi-shot',     blurb: 'Multi-shot clips with sound generated alongside the picture.' },
  { id: 'seedance-2-5',     name: 'Seedance 2.5',  best: 'Newer Seedance', blurb: 'The newer Seedance, with sound generated alongside the picture.' },
  { id: 'kling-3-standard', name: 'Kling 3.0',     best: 'Smooth motion',  blurb: 'Smooth, natural motion with optional built-in sound.' },
  { id: 'veo-3-1',          name: 'Veo 3.1',       best: null,             blurb: "Google's video model, with optional built-in sound." },
  { id: 'grok-imagine',     name: 'Grok Imagine',  best: 'Quick clips',    blurb: 'Quick, low-cost clips with sound generated alongside.' },
  { id: 'wan-3',            name: 'Wan 3',         best: 'Low cost',       blurb: 'Low-cost clips. Add a generated sound-effect track if you like.' },
  { id: 'minimax-h3',       name: 'MiniMax H3',    best: 'Low cost',       blurb: 'Low-cost clips. Add a generated sound-effect track if you like.' },
];

export const VIDEO_MODEL_BY_ID = Object.fromEntries(VIDEO_MODELS.map((m) => [m.id, m]));

// Prompt starters for the /video hub, shown (under the label "Prompt ideas") when a visitor has no videos of their own
// yet. They are PROMPTS, not examples of output: nothing here pretends to be a finished clip.
//
// Real clips can be added later under videos/hub/<id>.mp4 with an optional <id>.jpg poster, then listed in the
// manifest. With no clip fields set, these remain gradient prompt cards. The UI requests a clip only when its id
// is listed in the manifest; a model badge is shown only when a real clip's model is known.
export const VIDEO_PROMPT_IDEAS = [
  { id: 'misty-ridge',  tone: 0, title: 'Misty ridge at dawn', model: null, prompt: 'A slow aerial shot gliding over a misty mountain valley at sunrise, golden light spilling across the ridges' },
  { id: 'neon-street',  tone: 1, title: 'Neon street in rain', model: null, prompt: 'A neon-lit Tokyo street in the rain, the camera tracking forward past people with umbrellas, reflections on the wet road' },
  { id: 'coffee',       tone: 2, title: 'Coffee, close up', model: null, prompt: 'Close-up of a coffee cup on a wooden table, steam curling upward, soft morning light through a window' },
  { id: 'paper-boat',   tone: 3, title: 'Paper boat', model: null, prompt: 'A small paper boat drifting down a rain-soaked gutter, shallow depth of field, gentle ripples' },
  { id: 'astronaut',    tone: 4, title: 'Lone astronaut', model: null, prompt: 'A lone astronaut walks across a dusty red desert under a huge sky, wind moving the dust' },
  { id: 'sneaker',      tone: 5, title: 'Sneaker, studio light', model: null, prompt: 'A glowing futuristic sneaker on a dark reflective floor, slow orbit, soft rim light' },
];
