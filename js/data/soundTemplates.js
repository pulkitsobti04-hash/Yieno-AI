/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/data/soundTemplates.js — starter presets for the Sound section (Create
// Music, Text to Speech, Sound Effects), same "click to insert" pattern as
// js/data/templates.js for Image, kept as its own file since the fields each
// tool needs (lyrics+style vs. a single prompt vs. spoken text) don't share
// one shape the way every image template does.

// Create Music — Standard tier fields (MiniMax Music v1.5: real lyrics +
// a separate style/genre description — see api/_lib/falai.js).
export const MUSIC_TEMPLATES_STANDARD = [
  {
    id: 'upbeat-background',
    title: 'Upbeat background music',
    style: 'Upbeat pop, energetic, bright synths, 120 BPM, motivational',
    lyrics: '[verse]\nWe keep on rising, never gonna slow\n[chorus]\nUp and up, watch us go',
  },
  {
    id: 'calm-lofi',
    title: 'Calm lo-fi study beat',
    style: 'Lo-fi hip hop, mellow, warm vinyl crackle, relaxed, instrumental-leaning',
    lyrics: '[verse]\nQuiet hours, soft and slow\n[chorus]\nLet the calm take hold',
  },
  {
    id: 'cinematic-trailer',
    title: 'Cinematic trailer score',
    style: 'Epic orchestral, cinematic trailer, rising strings and brass, dramatic',
    lyrics: '[intro]\nA hush before the storm\n[chorus]\nRise, the moment has come',
  },
];

// Create Music — Premium Quality tier field (ElevenLabs Music: one
// free-text prompt).
export const MUSIC_TEMPLATES_PREMIUM = [
  { id: 'upbeat-background-pro', title: 'Upbeat background music', prompt: 'Upbeat, energetic pop instrumental with bright synths and a driving beat, perfect for a product launch video, 120 BPM' },
  { id: 'calm-narration-bed', title: 'Calm ambient bed', prompt: 'Soft, calm ambient instrumental with gentle piano and warm pads, ideal as a quiet background bed under narration' },
  { id: 'cinematic-rise-pro', title: 'Cinematic trailer score', prompt: 'Epic cinematic orchestral piece with rising strings, deep brass hits and a dramatic build, trailer-style' },
];

export const SPEECH_TEMPLATES = [
  { id: 'calm-narration', title: 'Calm narration voice', text: 'In a quiet corner of the world, where the mountains meet the sea, a story begins to unfold.' },
  { id: 'energetic-ad', title: 'Energetic ad read', text: "Don't miss out! For a limited time only, get the deal of the year — act now before it's gone!" },
  { id: 'warm-storytelling', title: 'Warm storytelling tone', text: 'Once upon a time, in a small village surrounded by forests, there lived a curious young inventor.' },
];

export const SOUND_EFFECT_TEMPLATES = [
  { id: 'cinematic-whoosh', title: 'Cinematic whoosh', text: 'Fast cinematic whoosh transition, high-impact movie trailer sound' },
  { id: 'footsteps-gravel', title: 'Footsteps on gravel', text: 'Footsteps walking slowly on gravel, outdoor ambience' },
  { id: 'magic-chime', title: 'Magic sparkle chime', text: 'Magical sparkle chime, bright and shimmering, fairy-tale style' },
  { id: 'door-creak', title: 'Door creak', text: 'Old wooden door creaking open slowly, horror movie style' },
  { id: 'explosion-impact', title: 'Explosion impact', text: 'Powerful explosion impact with deep bass rumble and debris' },
];
