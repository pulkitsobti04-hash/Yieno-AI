/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 *
 * js/data/showcaseVideos.js — Synced with js/data/videoTemplates.js
 * Ensures TemplateLibrary and showcase components share the same single source of truth.
 */

import { VIDEO_TEMPLATES, VIDEO_TEMPLATE_CATEGORIES } from './videoTemplates.js';

export { VIDEO_TEMPLATES, VIDEO_TEMPLATE_CATEGORIES };

export const videoPoster = (item) => item.posterUrl || `/videos/showcase/posters/${item.id}.jpg`;

export const SHOWCASE_VIDEOS = VIDEO_TEMPLATES.map((t) => ({
  id: t.id,
  title: t.title,
  category: t.category,
  aspectRatio: t.ratio,
  aspectCls: t.ratio === '16:9' ? 'ar-16-9' : t.ratio === '9:16' ? 'ar-9-16' : 'ar-1-1',
  duration: 5,
  prompt: t.prompt,
  cameraMotion: '',
  videoUrl: t.clipUrl,
  fullUrl: t.fullUrl,
  posterUrl: t.posterUrl,
  fps: 'Sample',
}));

export const VIDEO_CATEGORIES = VIDEO_TEMPLATE_CATEGORIES.filter((c) => c !== 'All');
