/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI Inc. All Rights Reserved.
 */
// scripts/generate-sitemap.mjs — regenerates sitemap.xml from ROUTE_MAP so
// it can never drift out of sync with the real routes. Re-run whenever a
// route is added/removed. Account/billing/library are excluded: they're
// personal, sign-in-gated pages with nothing for a search engine to index.
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ROUTE_MAP } from '../js/services/routes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SITE = 'https://nova-morph.vercel.app';

const EXCLUDE = new Set(['settings', 'billing', 'library', 'not-found']);

const urls = Object.entries(ROUTE_MAP)
  .filter(([view]) => !EXCLUDE.has(view))
  .map(([, meta]) => meta.path);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(path => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`;

writeFileSync(join(ROOT, 'sitemap.xml'), xml, 'utf8');
console.log(`Wrote sitemap.xml with ${urls.length} URLs`);
