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
    description: 'AI image generation built for creators — free daily credits, no card needed. Video coming soon.',
  },
  creator: {
    path: '/create',
    title: 'Create' + SUFFIX,
    description: 'Generate images and videos from a text prompt. The credit cost is shown before you generate.',
  },
  templates: {
    path: '/templates',
    title: 'Templates' + SUFFIX,
    description: 'Ready-to-use prompt templates for product shots, portraits, social posts, logos and more.',
  },
  explore: {
    path: '/explore',
    title: 'Explore' + SUFFIX,
    description: "See what AI image and video generation looks like today — the bar Yieno AI's own pipeline is built toward.",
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
  billing: {
    path: '/account/billing',
    title: 'Billing History' + SUFFIX,
    description: 'Your credit-pack purchases, refunds and payment status.',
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
  'api-access': {
    path: '/api-access',
    title: 'API Access' + SUFFIX,
    description: "Connect your apps to Yieno AI's pipeline via REST and webhook APIs. Full documentation coming soon.",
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
  'model-voice-clone': {
    path: '/models/voice-clone',
    title: 'Voice Clone' + SUFFIX,
    description: 'Clone any voice with just 30 seconds of audio. Generate AI narration in 20+ languages.',
  },
  'model-music-sync': {
    path: '/models/music-sync',
    title: 'Music Sync' + SUFFIX,
    description: 'AI that synchronises your visuals to music beats automatically.',
  },
  'model-avatar-ai': {
    path: '/models/avatar-ai',
    title: 'Avatar AI' + SUFFIX,
    description: 'Create a photorealistic AI presenter avatar from a single photo.',
  },
  docs: {
    path: '/docs',
    title: 'Documentation' + SUFFIX,
    description: 'Guides, tutorials and API references for building with Yieno AI.',
  },
  'docs-api': {
    path: '/docs/api',
    title: 'API Reference' + SUFFIX,
    description: 'Every endpoint, parameter and response schema for the Yieno AI API.',
  },
  changelog: {
    path: '/changelog',
    title: 'Changelog' + SUFFIX,
    description: 'Every update, fix and new feature shipped to Yieno AI.',
  },
  blog: {
    path: '/blog',
    title: 'Blog' + SUFFIX,
    description: 'Creator stories, AI tips and product announcements from the Yieno AI team.',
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
  careers: {
    path: '/careers',
    title: 'Careers' + SUFFIX,
    description: "We're hiring across engineering, design and growth. If you'd rather build than watch, reach out.",
  },
};

// Views that no longer exist but might still be linked/bookmarked somewhere —
// redirected rather than 404ing.
export const VIEW_REDIRECTS = {
  automation: 'discovery', // automation/autopilot was removed from the product
  studio: 'creator',       // 'studio' was a stub duplicate of the real Creator Studio
  projects: 'library',     // renamed once it became a real generations library
};

const PATH_TO_VIEW = Object.fromEntries(
  Object.entries(ROUTE_MAP).map(([view, meta]) => [meta.path, view])
);

export function viewToPath(view) {
  return ROUTE_MAP[view]?.path ?? '/';
}

export function pathToView(path) {
  // Strip a trailing slash (except root) and any query/hash before lookup.
  const clean = path.replace(/[?#].*$/, '').replace(/(.+)\/$/, '$1') || '/';
  return PATH_TO_VIEW[clean] ?? null;
}

export function canonicalUrl(view) {
  return SITE + viewToPath(view);
}
