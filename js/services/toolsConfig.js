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
    icon: 'image', fields: ['prompt', 'aspectRatio'], credits: 1,
  },
  aiChat: {
    status: 'live', section: 'chat', view: 'chat', route: '/chat',
    title: 'AI Chat', desc: 'Refine prompts & engineer ideas',
    icon: 'message-square', fields: ['message'], credits: 0,
  },

  // ---- VIDEO ---------------------------------------------------------
  // Two tools are live (Text to Video, Image to Video). The rest are listed on the
  // /video hub as "Coming soon" (comingSoon: true) — they have no backend yet, so
  // they carry no price and their rows do nothing when clicked.
  textToVideo: {
    status: 'live', section: 'video', view: 'video-text', route: '/video/text',
    title: 'Text to Video', desc: 'Describe a scene and generate a video clip.',
    icon: 'video', fields: ['prompt', 'aspectRatio', 'duration'], credits: 0, creditsDynamic: 'video',
  },
  imageToVideo: {
    status: 'live', section: 'video', view: 'video-image', route: '/video/image',
    title: 'Image to Video', desc: 'Bring a picture to life as a video clip.',
    icon: 'image', fields: ['image', 'prompt', 'duration'], credits: 0, creditsDynamic: 'video',
  },
  smartShot: {
    status: 'live', section: 'video', view: 'video-smart-shot', route: '/video/smart-shot', comingSoon: true,
    title: 'Smart Shot', desc: 'Plan a shot and generate it from a prompt.',
    icon: 'clapperboard', fields: ['prompt', 'aspectRatio', 'duration'], credits: 0,
  },
  editVideo: {
    status: 'live', section: 'video', view: 'video-edit', route: '/video/edit', comingSoon: true,
    title: 'Edit Video', desc: 'Edit an existing clip with a prompt.',
    icon: 'scissors', fields: ['sourceClip', 'prompt'], credits: 0,
  },
  motionSync: {
    status: 'live', section: 'video', view: 'video-motion', route: '/video/motion', comingSoon: true,
    title: 'Motion Sync', desc: 'Apply the motion from one clip to another.',
    icon: 'move', fields: ['sourceClip', 'referenceClip'], credits: 0,
  },
  lipSync: {
    status: 'live', section: 'video', view: 'video-lip-sync', route: '/video/lip-sync', comingSoon: true,
    title: 'Lip Sync', desc: 'Match a speaker\'s lips to an audio track.',
    icon: 'mic', fields: ['sourceClip', 'referenceAudio'], credits: 0,
  },
  relight: {
    status: 'live', section: 'video', view: 'video-relight', route: '/video/relight', comingSoon: true,
    title: 'Relight Video', desc: 'Change the lighting of an existing clip.',
    icon: 'sun', fields: ['sourceClip', 'prompt'], credits: 0,
  },

  // ---- IMAGE tools --------------------------------------------------
  imageVariations: {
    status: 'live', section: 'image', view: 'image-variations', route: '/image/variations',
    title: 'Image Variations', desc: 'Explore variations',
    icon: 'shuffle', fields: ['sourceImage'], credits: 1,
  },
  upscale: {
    status: 'live', section: 'image', view: 'image-upscale', route: '/image/upscale',
    title: 'Image Upscale', desc: 'Enhance resolution & detail',
    icon: 'maximize', fields: ['sourceImage', 'scale'], credits: 3,
  },
  expand: {
    status: 'live', section: 'image', view: 'image-expand', route: '/image/expand',
    title: 'Expand Image', desc: 'Extend the canvas',
    icon: 'expand', fields: ['sourceImage', 'aspectRatio'], credits: 2,
  },
  editImage: {
    status: 'live', section: 'image', view: 'image-edit', route: '/image/edit',
    title: 'Edit Image', desc: 'Edit with a prompt',
    icon: 'edit-3', fields: ['sourceImage', 'prompt'], credits: 2,
  },
  changeBg: {
    status: 'live', section: 'image', view: 'image-background', route: '/image/background',
    title: 'Change Background', desc: 'Swap the background',
    icon: 'refresh-cw', fields: ['sourceImage', 'prompt'], credits: 2,
  },
  faceSwap: {
    status: 'live', section: 'image', view: 'image-face-swap', route: '/image/face-swap',
    title: 'Face Swap', desc: 'Swap faces between images',
    icon: 'users', fields: ['sourceImage', 'faceImage'], credits: 3,
  },

  // ---- SOUND — LIVE now ----------------------------------------------
  createMusic: {
    status: 'live', section: 'sound', view: 'sound-create', route: '/sound/create',
    title: 'Create Music', desc: 'Generate a song or instrumental from a prompt',
    icon: 'music', fields: ['lyrics', 'style', 'prompt'], credits: 2,
  },
  textToSpeech: {
    status: 'live', section: 'sound', view: 'sound-speech', route: '/sound/speech',
    title: 'Text to Speech', desc: 'Turn text into natural spoken audio',
    icon: 'mic', fields: ['text', 'voice'], credits: 2,
  },
  soundEffects: {
    status: 'live', section: 'sound', view: 'sound-effects', route: '/sound/effects',
    title: 'Sound Effects', desc: 'Generate a short effect or foley clip from a prompt',
    icon: 'volume-2', fields: ['text'], credits: 1,
  },
};

// creditsDynamic: 'video' means the price is not a constant: it is read from
// the server's per-model table (js/services/videoPricing.js), never hard-coded.
//
// Text to Video (the /video/text studio) has a real backend (/api/video, per-model
// jobs) and is switched on here. VIDEO_GENERATION_AVAILABLE is the switch for the
// OTHER video tools (frame/smart-shot/edit/motion), whose backends do not exist
// yet: while it is false their pages disable Generate and show
// VIDEO_UNAVAILABLE_NOTICE.
export const TEXT_TO_VIDEO_AVAILABLE = true;
export const VIDEO_GENERATION_AVAILABLE = false;
export const VIDEO_UNAVAILABLE_NOTICE = 'Video generation is currently unavailable while we upgrade our rendering pipelines.';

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
