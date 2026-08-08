/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// scripts/prerender.mjs — regenerates prerendered/<route>.html for every
// route in ROUTE_MAP, the static snapshots served to bots/crawlers/plain
// fetch() tools by api/render-page.js (real browsers always get the normal
// live SPA — these files are never shown to them). Re-run this whenever a
// page's content changes meaningfully.
//
// Usage:
//   npx --yes serve -s -l 4173 .      (in one terminal, from repo root)
//   node scripts/prerender.mjs        (in another)
//
// The -s/--single flag is required: it makes `serve` respond to every
// unmatched path with index.html, mirroring vercel.json's catch-all
// rewrite. Without it, nested-path routes (/account/billing, /docs/api,
// /models/*) never get a real page for the client router to resolve, and
// the snapshot Playwright captures freezes on the raw, un-rendered
// index.html instead of the actual view.
//
// Requires Playwright (`npm i -D playwright` if not already installed).
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ROUTE_MAP } from '../js/services/routes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const BASE = process.env.PRERENDER_BASE || 'http://localhost:4173';

function slugFor(view) {
  return view === 'discovery' ? 'home' : view;
}

const browser = await chromium.launch();
mkdirSync(join(ROOT, 'prerendered'), { recursive: true });

for (const [view, meta] of Object.entries(ROUTE_MAP)) {
  const url = BASE + meta.path;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2500); // let the hero timeline / typewriter / mounts settle
    const html = await page.evaluate(() => '<!DOCTYPE html>\n' + document.documentElement.outerHTML);
    const file = `${slugFor(view)}.html`;
    writeFileSync(join(ROOT, 'prerendered', file), html, 'utf8');
    console.log(`Wrote prerendered/${file} (${html.length} chars) from ${url}`);
  } catch (err) {
    console.error(`Failed to prerender ${view} (${url}): ${err.message}`);
  } finally {
    await page.close();
  }
}

await browser.close();
