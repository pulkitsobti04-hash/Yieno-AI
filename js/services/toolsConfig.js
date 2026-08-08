/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/toolsConfig.js — single source of truth for which generation
// tools are actually live. Every page that needs to know ("is video on?",
// "what does the nav badge say?") reads from here — never a second,
// independently-maintained boolean elsewhere.
//
// To launch video once the fal.ai/Kling billing is funded: flip video's
// status to 'live' below and wire api/video.js + api/video-status.js to the
// real provider. VideoStudio.js already renders its full UI either way —
// this flag is the only thing gating it.
export const TOOLS = {
  image: { status: 'live',        route: '/image', label: 'Image' },
  chat:  { status: 'live',        route: '/chat',  label: 'Chat'  },
  video: { status: 'coming_soon', route: '/video', label: 'Video' },
};

export function isLive(toolId) {
  return TOOLS[toolId]?.status === 'live';
}
