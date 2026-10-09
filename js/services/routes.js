/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/routes.js — single source of truth mapping internal view names
// to real, shareable URLs and their SEO metadata. Every nav surface (rail,
// mobile drawer, footer) and the router in app.js import from here so a URL
// never has to be typed out — and therefore never drifts — in more than one place.

const SITE = 'https://yieno-ai.vercel.app';
export const SITE_NAME = 'Yieno AI';
const SUFFIX = ' — ' + SITE_NAME;

export const ROUTE_MAP = {
  discovery: {
    path: '/',
    title: 'Yieno AI — Type a prompt, get a finished image',
    description: 'AI image and video generation built for creators — free daily credits, no card needed.',
  },
  studio: {
    path: '/studio',
    title: 'Studio' + SUFFIX,
    description: 'What do you want to create? Pick a tool — image, chat or video.',
  },
  image: {
    path: '/image',
    title: 'Image' + SUFFIX,
    description: 'Every image tool in one place — generate, edit, upscale, and more. Create Image is live today.',
  },
  'image-create': {
    path: '/image/create',
    title: 'Create Image' + SUFFIX,
    description: 'Generate images from a text prompt with our fast AI image engine. The credit cost is shown before you generate.',
  },
  video: {
    path: '/video',
    title: 'Video' + SUFFIX,
    description: 'Generate video from text or a picture, direct the camera, edit footage, match motion and lips, and re-light a clip. Seven video models, with the credit cost shown before you generate.',
  },
  'video-text': {
    path: '/video/text',
    title: 'Text to Video' + SUFFIX,
    description: 'Describe a scene and generate a video clip. Choose the model, length and sound; the credit cost is shown before you generate.',
  },
  'video-image': {
    path: '/video/image',
    title: 'Image to Video' + SUFFIX,
    description: 'Bring a picture to life as a video clip. Upload an image or pick one from your library; the credit cost is shown before you generate.',
  },
  'video-smart-shot': {
    path: '/video/smart-shot',
    title: 'Smart Shot' + SUFFIX,
    description: 'Pick the camera move, shot size and speed, then generate the shot. The credit cost is shown before you generate.',
  },
  'video-edit': {
    path: '/video/edit',
    title: 'Edit Video' + SUFFIX,
    description: 'Change outfits, objects or the style of your own clip with a prompt. Priced per second of your clip, shown before you generate.',
  },
  'video-motion': {
    path: '/video/motion',
    title: 'Motion Sync' + SUFFIX,
    description: 'Make a character from your image move with the motion from a reference clip. Priced per second of video, shown before you generate.',
  },
  'video-lip-sync': {
    path: '/video/lip-sync',
    title: 'Lip Sync' + SUFFIX,
    description: 'Match a speaker’s lips to your own audio track. Priced per second of your clip, shown before you generate.',
  },
  'video-relight': {
    path: '/video/relight',
    title: 'Relight Video' + SUFFIX,
    description: 'Re-light your clip: choose the direction, colour and softness of the light. Priced per second of your clip, shown before you generate.',
  },
  'image-variations': {
    path: '/image/variations',
    title: 'Image Variations' + SUFFIX,
    description: 'Explore variations on an existing image.',
  },
  'image-upscale': {
    path: '/image/upscale',
    title: 'Image Upscale' + SUFFIX,
    description: 'Enhance resolution and detail on an existing image.',
  },
  'image-expand': {
    path: '/image/expand',
    title: 'Expand Image' + SUFFIX,
    description: 'Extend an image beyond its original canvas.',
  },
  'image-edit': {
    path: '/image/edit',
    title: 'Edit Image' + SUFFIX,
    description: 'Edit an existing image with a prompt.',
  },
  'image-background': {
    path: '/image/background',
    title: 'Change Background' + SUFFIX,
    description: 'Swap the background on an existing image.',
  },
  'image-face-swap': {
    path: '/image/face-swap',
    title: 'Face Swap' + SUFFIX,
    description: 'Swap faces between two images.',
  },
  sound: {
    path: '/sound',
    title: 'Sound' + SUFFIX,
    description: 'Every sound tool in one place — Create Music, Text to Speech, Sound Effects. All live today.',
  },
  'sound-create': {
    path: '/sound/create',
    title: 'Create Music' + SUFFIX,
    description: 'Generate a song or instrumental from a prompt. The credit cost is shown before you generate.',
  },
  'sound-speech': {
    path: '/sound/speech',
    title: 'Text to Speech' + SUFFIX,
    description: 'Turn text into natural spoken audio with a choice of voices.',
  },
  'sound-effects': {
    path: '/sound/effects',
    title: 'Sound Effects' + SUFFIX,
    description: 'Generate a short sound effect or foley clip from a text prompt.',
  },
  templates: {
    path: '/templates',
    title: 'Templates' + SUFFIX,
    description: 'Ready-to-use prompt templates for product shots, portraits, social posts, logos and more.',
  },
  'video-templates': {
    path: '/templates/video',
    title: 'Video Templates' + SUFFIX,
    description: 'Ready-to-use video prompt templates you can open straight in the video studio.',
  },
  library: {
    path: '/library',
    title: 'My Library' + SUFFIX,
    description: 'Your generated images and videos, all in one place.',
  },
  chat: {
    path: '/chat',
    title: 'AI Chat' + SUFFIX,
    description: 'Chat with a free AI assistant to help write and refine your prompts.',
  },
  pricing: {
    path: '/pricing',
    title: 'Pricing' + SUFFIX,
    description: 'Free daily credits, or one-time image-credit packs. No subscriptions, no hidden fees.',
  },
  settings: {
    path: '/account',
    title: 'Account' + SUFFIX,
    description: 'Your profile, credit balance and account preferences.',
  },
  help: {
    path: '/help',
    title: 'Help & FAQ' + SUFFIX,
    description: 'How Yieno AI works, and answers to common questions about credits, generation and billing.',
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy Policy' + SUFFIX,
    description: 'How Yieno AI collects, uses and protects your data.',
  },
  terms: {
    path: '/terms',
    title: 'Terms & Conditions' + SUFFIX,
    description: 'The terms that govern your use of Yieno AI.',
  },
  refund: {
    path: '/refund',
    title: 'Refund Policy' + SUFFIX,
    description: 'Refund terms for Yieno AI credit-pack purchases.',
  },
  contact: {
    path: '/contact',
    title: 'Contact' + SUFFIX,
    description: 'Get in touch with the Yieno AI team — we respond within 24 hours.',
  },
  'not-found': {
    path: '/404',
    title: 'Page Not Found' + SUFFIX,
    description: "The page you're looking for doesn't exist or has been moved.",
  },
  'model-video-engine': {
    path: '/models/video-engine',
    title: 'Video Engine' + SUFFIX,
    description: 'Our video generation model — cinematic quality for short-form and broadcast content.',
  },
  'model-image-generation': {
    path: '/models/image-generation',
    title: 'Image Generation' + SUFFIX,
    description: 'Generate studio-quality images from text prompts, with photorealistic and artistic style options.',
  },
  'model-music-sync': {
    path: '/models/music-sync',
    title: 'Music Sync' + SUFFIX,
    description: 'AI that synchronises your visuals to music beats automatically.',
  },
  docs: {
    path: '/docs',
    title: 'Documentation' + SUFFIX,
    description: 'Guides, tutorials and API references for building with Yieno AI.',
  },
  status: {
    path: '/status',
    title: 'Platform Status' + SUFFIX,
    description: 'Real-time uptime and incident reports for Yieno AI services.',
  },
  about: {
    path: '/about',
    title: 'About' + SUFFIX,
    description: "We're a small team building a faster way to go from prompt to finished media.",
  },
};

// Views that no longer exist but might still be linked/bookmarked somewhere —
// redirected rather than 404ing.
export const VIEW_REDIRECTS = {
  automation: 'discovery', // automation/autopilot was removed from the product
  'video-frame': 'video-image', // Frame to Video was replaced by Image to Video
  'model-video-engine': 'video', // the old "Video Engine" placeholder page: video is live, so go to the studio
  creator: 'studio',       // /create retired — Image/Video/Chat are now separate top-level pages
  explore: 'templates',    // was a nav-unlinked duplicate of the real Templates gallery
  projects: 'library',     // renamed once it became a real generations library
  billing: 'settings',     // billing history folded into the Account page
  'api-access': 'discovery',
  'model-voice-clone': 'discovery', // avatar/voice marketing pages retired — not real features
  'model-avatar-ai': 'discovery',
  changelog: 'discovery',
  blog: 'discovery',
  careers: 'discovery',
  'docs-api': 'docs',
};

const PATH_TO_VIEW = Object.fromEntries(
  Object.entries(ROUTE_MAP).map(([view, meta]) => [meta.path, view])
);

export function viewToPath(view) {
  return ROUTE_MAP[view]?.path ?? '/';
}

export function pathToView(path) {
  // Strip query/hash, a trailing "/index.html" (opening the file directly —
  // VS Code's Live Server, or any static host with no rewrite — requests
  // exactly this path, which never matched a ROUTE_MAP entry and fell
  // through to 404), then a trailing slash (except root).
  const clean = path
    .replace(/[?#].*$/, '')
    .replace(/\/index\.html$/i, '/')
    .replace(/(.+)\/$/, '$1') || '/';
  return PATH_TO_VIEW[clean] ?? null;
}

export function canonicalUrl(view) {
  return SITE + viewToPath(view);
}
