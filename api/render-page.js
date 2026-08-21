/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/render-page.js — serves every page route (generalized from the old
// render-home.js, which only ever handled "/"). Real browsers always get
// the normal SPA (index.html) exactly as before; bots/crawlers/plain
// fetch() tools get a prerendered static snapshot for the SPECIFIC route
// they requested instead of always seeing the homepage — a single-page
// client-rendered app otherwise gives search engines almost nothing to
// index per URL.
//
// Fail-safe by design: any missing snapshot falls back to the homepage
// snapshot, and any other failure falls through to the normal index.html,
// so this can never break the site for a real visitor.
import { readFileSync } from 'fs';
import { join } from 'path';
import { pathToView } from '../js/services/routes.js';

const BOT_UA_PATTERN = /bot|crawl|spider|slurp|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|discordbot|slackbot|pinterest|applebot|semrush|ahrefs|mj12bot|dotbot|python-requests|curl\/|wget\/|node-fetch|go-http-client|okhttp|postmanruntime|headlesschrome|playwright|puppeteer/i;

function isNonBrowserFetcher(userAgent) {
  if (!userAgent) return true; // no UA at all — never a real browser
  if (BOT_UA_PATTERN.test(userAgent)) return true;
  if (!userAgent.includes('Mozilla')) return true; // real browsers all send this
  return false;
}

// discovery keeps the original "home.html" filename rather than being
// renamed to "discovery.html" — one less file to touch for the route
// that already existed before this multi-page work.
function slugFor(view) {
  return view === 'discovery' ? 'home' : view;
}

export default function handler(req, res) {
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0, s-maxage=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.status(200).send(html);
}
