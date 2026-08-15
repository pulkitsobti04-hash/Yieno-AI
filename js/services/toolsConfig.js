/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/toolsConfig.js — single source of truth for every generation
// tool: which section it belongs to, whether it's actually live, its route,
// nav copy, and the input fields its (eventually shared) page shell needs to
// render. Nav menus, section-landing grids, and tool pages all read from
// here — never a second, independently-maintained list anywhere else.
//
// `route` reflects where the tool ACTUALLY lives — createImage and
// textToVideo are real, working pages at /image/create and /video/text
// (/image and /video are the section-landing grids); the other 12 are
// fully-scoped but not yet built, so their routes are reserved ahead of the
// page that will fill them. Every nav surface reads `route` from here, so
// relocating a tool is always a one-line change in this file.
//
// To launch any tool: flip its status to 'live' and wire its /api route —
// the page (built in full up front, gated behind this flag) does not need
// to be redesigned or rebuilt when that happens.
export const TOOLS = {
  // ---- LIVE now -----------------------------------------------------
  createImage: {
    status: 'live', section: 'image', view: 'image-create', route: '/image/create',
    title: 'Create Image', desc: 'Generate images from a prompt',
    icon: 'image', fields: ['prompt', 'aspectRatio'],
  },
  aiChat: {
    status: 'live', section: 'chat', view: 'chat', route: '/chat',
    title: 'AI Chat', desc: 'Refine prompts, get ideas — free',
    icon: 'message-square', fields: ['message'],
  },

  // ---- VIDEO — fully built, gated coming-soon ------------------------
  textToVideo: {
    status: 'soon', section: 'video', view: 'video-text', route: '/video/text',
    title: 'Text to Video', desc: 'Generate video from a prompt',
    icon: 'video', fields: ['prompt', 'aspectRatio', 'duration'],
  },
  frameToVideo: {
    status: 'soon', section: 'video', view: 'video-frame', route: '/video/frame',
    title: 'Frame to Video', desc: 'Animate between a start & end frame',
    icon: 'layers', fields: ['startFrame', 'endFrame', 'prompt', 'aspectRatio'],
  },
  smartShot: {
    status: 'soon', section: 'video', view: 'video-smart-shot', route: '/video/smart-shot',
    title: 'Smart Shot', desc: 'Cinematic shots from a prompt',
    icon: 'clapperboard', fields: ['prompt', 'aspectRatio', 'duration'],
  },
  editVideo: {
    status: 'soon', section: 'video', view: 'video-edit', route: '/video/edit',
    title: 'Edit Video', desc: 'Edit clips with AI',
    icon: 'scissors', fields: ['sourceClip', 'prompt'],
  },
  motionSync: {
    status: 'soon', section: 'video', view: 'video-motion', route: '/video/motion',
    title: 'Motion Sync', desc: 'Apply motion from a reference',
    icon: 'move', fields: ['sourceClip', 'referenceClip'],
  },
  lipSync: {
    status: 'soon', section: 'video', view: 'video-lip-sync', route: '/video/lip-sync',
    title: 'Lip Sync', desc: 'Sync lips to audio',
    icon: 'mic', fields: ['sourceClip', 'referenceAudio'],
  },
  relight: {
    status: 'soon', section: 'video', view: 'video-relight', route: '/video/relight',
    title: 'Relight Video', desc: 'Relight a clip with AI',
    icon: 'sun', fields: ['sourceClip', 'prompt'],
  },

  // ---- IMAGE extras — built pages, gated until wired ---------------
  imageVariations: {
    status: 'live', section: 'image', view: 'image-variations', route: '/image/variations',
    title: 'Image Variations', desc: 'Explore variations',
    icon: 'shuffle', fields: ['sourceImage'],
  },
  upscale: {
    status: 'live', section: 'image', view: 'image-upscale', route: '/image/upscale',
    title: 'Image Upscale', desc: 'Enhance resolution & detail',
    icon: 'maximize', fields: ['sourceImage', 'scale'],
  },
  expand: {
    status: 'live', section: 'image', view: 'image-expand', route: '/image/expand',
    title: 'Expand Image', desc: 'Extend the canvas',
    icon: 'expand', fields: ['sourceImage', 'aspectRatio'],
  },
  editImage: {
    status: 'live', section: 'image', view: 'image-edit', route: '/image/edit',
    title: 'Edit Image', desc: 'Edit with a prompt',
    icon: 'edit-3', fields: ['sourceImage', 'prompt'],
  },
  changeBg: {
    status: 'live', section: 'image', view: 'image-background', route: '/image/background',
    title: 'Change Background', desc: 'Swap the background',
    icon: 'refresh-cw', fields: ['sourceImage', 'prompt'],
  },
  faceSwap: {
    status: 'live', section: 'image', view: 'image-face-swap', route: '/image/face-swap',
    title: 'Face Swap', desc: 'Swap faces between images',
    icon: 'users', fields: ['sourceImage', 'faceImage'],
  },
};

export function isLive(toolId) {
  return TOOLS[toolId]?.status === 'live';
}

/** All tools belonging to a section ('image' | 'video' | 'chat'), in declaration order. */
export function toolsForSection(section) {
  return Object.entries(TOOLS)
    .filter(([, tool]) => tool.section === section)
    .map(([id, tool]) => ({ id, ...tool }));
}

/** Reverse lookup: view id → { id, ...tool }, used by the router's gated-page fallback. */
export function toolByView(view) {
  const entry = Object.entries(TOOLS).find(([, tool]) => tool.view === view);
  return entry ? { id: entry[0], ...entry[1] } : null;
}
