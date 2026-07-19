/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI Inc. All Rights Reserved.
 */
// scripts/generate-template-previews.mjs — renders one real Cloudflare
// Workers AI (flux-1-schnell) image per entry in js/data/templates.js and
// saves it to template-previews/<id>.jpg. Run this any time a template's
// `prompt` changes, so the preview never drifts from what "Use template"
// actually pre-fills.
//
// NOTE: the output folder is "template-previews", NOT "templates" — the
// app's own SPA route lives at /templates, and a real templates/ directory
// would shadow that route under Vercel's filesystem-first routing. See the
// matching note in js/data/templates.js.
//
// Usage: node --env-file=.env scripts/generate-template-previews.mjs
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../js/data/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'template-previews');
const MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!accountId || !token) {
  console.error('Missing CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN — run with node --env-file=.env');
  process.exit(1);
}

function apiUrl() {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL_ID}`;
}

async function generateOne(prompt) {
  const res = await fetch(apiUrl(), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 6 }),
    signal: AbortSignal.timeout(60000),
  });
  const json = await res.json();
  if (!res.ok || !json.success || !json.result?.image) {
    throw new Error(`Cloudflare error: ${res.status} ${JSON.stringify(json.errors || json)}`);
  }
  return Buffer.from(json.result.image, 'base64');
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`Generating ${TEMPLATES.length} template previews into ${OUT_DIR}\n`);

  let ok = 0;
  let failed = [];
  for (const [i, tmpl] of TEMPLATES.entries()) {
    const outPath = path.join(OUT_DIR, `${tmpl.id}.jpg`);
    process.stdout.write(`[${i + 1}/${TEMPLATES.length}] ${tmpl.id} … `);
    try {
      const buf = await generateOne(tmpl.prompt);
      await writeFile(outPath, buf);
      console.log(`ok (${buf.length} bytes)`);
      ok++;
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
      failed.push(tmpl.id);
    }
    // Small pacing gap — free tier is generous but no need to hammer it.
    await new Promise(r => setTimeout(r, 400));
  }

  console.log(`\nDone: ${ok}/${TEMPLATES.length} succeeded.`);
  if (failed.length) {
    console.log(`Failed: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

main();
