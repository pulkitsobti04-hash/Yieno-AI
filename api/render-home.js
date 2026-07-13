/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/render-home.js — serves the homepage. Real browsers get the normal
// SPA (index.html) exactly as before; bots, crawlers, and plain fetch()
// tools (which never execute JS and would otherwise only see an empty
// <div id="app">) get a prerendered static snapshot instead.
//
// Fail-safe by design: anything ambiguous falls through to the normal
// index.html, so this can never break the site for a real visitor.
import { readFileSync } from 'fs';
import { join } from 'path';

const BOT_UA_PATTERN = /bot|crawl|spider|slurp|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|discordbot|slackbot|pinterest|applebot|semrush|ahrefs|mj12bot|dotbot|python-requests|curl\/|wget\/|node-fetch|go-http-client|okhttp|postmanruntime|headlesschrome|playwright|puppeteer/i;

function isNonBrowserFetcher(userAgent) {
  if (!userAgent) return true; // no UA at all — never a real browser
  if (BOT_UA_PATTERN.test(userAgent)) return true;
  if (!userAgent.includes('Mozilla')) return true; // real browsers all send this
  return false;
}

export default function handler(req, res) {
  const userAgent = req.headers['user-agent'] || '';

  if (isNonBrowserFetcher(userAgent)) {
    try {
      const snapshot = readFileSync(join(process.cwd(), 'prerendered', 'home.html'), 'utf8');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.status(200).send(snapshot);
      return;
    } catch (err) {
      // Snapshot missing/unreadable — fall through to the normal site below.
    }
  }

  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(html);
}
