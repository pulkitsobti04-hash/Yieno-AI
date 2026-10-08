/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/data/videoModels.js — DISPLAY metadata for the seven live Text to Video
// models (name, blurb, thumbnail). Deliberately holds NO credit price,
// duration or resolution: those come from the server's VIDEO_MODELS table via
// js/services/videoPricing.js, so what a tile shows is what gets charged.
// The `id`s match api/_lib/credits.js's VIDEO_MODELS keys.

export const VIDEO_MODELS = [
  {
    id: 'minimax-h3', name: 'MiniMax H3', shortName: 'MiniMax H3', badge: 'Budget', category: 'speed',
    desc: 'Low-cost clips with an optional generated sound-effect track mixed onto the video.',
    specs: ['Sound effects add-on'],
    thumb: '/videos/showcase/posters/video_02_sneaker_orbit.jpg', videoUrl: '/videos/showcase/video_02_sneaker_orbit.mp4',
  },
  {
    id: 'wan-3', name: 'Wan 3.0', shortName: 'Wan 3.0', badge: 'Budget', category: 'speed',
    desc: 'Smooth, coherent motion at a low price, with an optional generated sound-effect track.',
    specs: ['Sound effects add-on'],
    thumb: '/videos/showcase/posters/video_10_crystal_coral.jpg', videoUrl: '/videos/showcase/video_10_crystal_coral.mp4',
  },
  {
    id: 'kling-3-standard', name: 'Kling 3.0 Standard', shortName: 'Kling 3.0', badge: 'Native audio', category: 'cinema',
    desc: 'Cinematic visuals and fluid motion, with built-in audio you can switch on or off.',
    specs: ['Audio on/off', 'Multi-shot'],
    thumb: '/videos/showcase/posters/video_01_tokyo_drone.jpg', videoUrl: '/videos/showcase/video_01_tokyo_drone.mp4',
  },
  {
    id: 'veo-3-1', name: 'Veo 3.1', shortName: 'Veo 3.1', badge: 'Premium', category: 'cinema',
    desc: "Google's flagship video model, with realistic physics and optional native audio.",
    specs: ['Audio on/off', 'Realistic physics'],
    thumb: '/videos/showcase/posters/video_07_alpine_villa.jpg', videoUrl: '/videos/showcase/video_07_alpine_villa.mp4',
  },
  {
    id: 'seedance-2', name: 'Seedance 2.0', shortName: 'Seedance 2.0', badge: 'Multi-shot', category: 'cinema',
    desc: 'Director-level camera control and multi-shot scenes. Audio is generated with the video.',
    specs: ['Audio included', 'Multi-shot'],
    thumb: '/videos/showcase/posters/video_03_cyberpunk_portrait.jpg', videoUrl: '/videos/showcase/video_03_cyberpunk_portrait.mp4',
  },
  {
    id: 'seedance-2-5', name: 'Seedance 2.5', shortName: 'Seedance 2.5', badge: 'Flagship', category: 'cinema',
    desc: 'The newest Seedance model, with richer detail and motion. Audio is generated with the video.',
    specs: ['Audio included', 'Highest detail'],
    thumb: '/videos/showcase/posters/video_05_paris_runway.jpg', videoUrl: '/videos/showcase/video_05_paris_runway.mp4',
  },
  {
    id: 'grok-imagine', name: 'Grok Imagine Video', shortName: 'Grok Imagine', badge: 'Fast', category: 'speed',
    desc: 'Quick, affordable clips. Audio is generated with the video.',
    specs: ['Audio included'],
    thumb: '/videos/showcase/posters/video_08_hypercar_drift.jpg', videoUrl: '/videos/showcase/video_08_hypercar_drift.mp4',
  },
];

export const VIDEO_MODEL_BY_ID = Object.fromEntries(VIDEO_MODELS.map((m) => [m.id, m]));
