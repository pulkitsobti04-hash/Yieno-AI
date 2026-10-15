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
  const userAgent = req.headers['user-agent'] || '';
  const path = typeof req.query?.path === 'string' ? req.query.path : '/';
  const view = pathToView(path.startsWith('/') ? path : `/${path}`) || 'not-found';

  if (isNonBrowserFetcher(userAgent)) {
    const tryFiles = [`${slugFor(view)}.html`, 'home.html'];
    for (const file of tryFiles) {
      try {
        const snapshot = readFileSync(join(process.cwd(), 'prerendered', file), 'utf8');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        // `private`, not `public`: the CDN keys this response by URL only, so a
        // public snapshot answered to ONE crawler was then served to every real
        // browser on that URL for 5 minutes — and for routes with no snapshot
        // of their own (/studio, /image, /sound, …) that snapshot is the home
        // page, which crashes the app's router (blank page). Vary is a second
        // guard for any cache that does honour it.
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.setHeader('Vary', 'User-Agent');
        res.status(view === 'not-found' ? 404 : 200).send(snapshot);
        return;
      } catch (err) {
        // This snapshot doesn't exist yet — try the next fallback.
      }
    }
    // No snapshot at all (including no homepage snapshot) — fall through below.
  }

  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Explicit here, not just in vercel.json's headers rules — this route is a
  // rewrite target (a serverless function, not a static file), and Vercel's
  // edge cache was found serving a day-old response for "/" regardless of
  // new deployments, because the function itself never told Vercel — or any
  // shared/CDN cache in front of it — that its output must never be cached.
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Vary', 'User-Agent');
  res.status(view === 'not-found' ? 404 : 200).send(html);
}
