/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// scripts/prerender.mjs — regenerates prerendered/home.html, the static
// snapshot served to bots/crawlers/plain fetch() tools by api/render-home.js
// (real browsers always get the normal live SPA — this file is never
// shown to them). Re-run this whenever the homepage changes meaningfully.
//
// Usage:
//   npx --yes serve -l 4173 .        (in one terminal, from repo root)
//   node scripts/prerender.mjs        (in another)
//
// Requires Playwright (`npm i -D playwright` if not already installed).
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const URL = process.env.PRERENDER_URL || 'http://localhost:4173/';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 20000 });
await page.waitForTimeout(2500); // let the hero timeline / typewriter / mounts settle

const html = await page.evaluate(() => '<!DOCTYPE html>\n' + document.documentElement.outerHTML);

mkdirSync(join(ROOT, 'prerendered'), { recursive: true });
writeFileSync(join(ROOT, 'prerendered', 'home.html'), html, 'utf8');
console.log(`Wrote prerendered/home.html (${html.length} chars) from ${URL}`);

await browser.close();
