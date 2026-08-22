/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// scripts/generate-template-previews.mjs — renders one real Sharpii.ai
// (flux-1-schnell) image per entry in js/data/templates.js and
// saves it to template-previews/<id>.jpg.
//
// Usage: node --env-file=.env scripts/generate-template-previews.mjs
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../js/data/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'template-previews');

const apiKey = (process.env.SHARPII_API_KEY || process.env.SHARPII_KEY || process.env.SHARPII_TOKEN || '').trim();
if (!apiKey) {
  console.error('Missing SHARPII_API_KEY — run with node --env-file=.env');
  process.exit(1);
}

async function generateOne(prompt) {
  const res = await fetch('https://api.sharpii.ai/v1/images/generate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, model: 'flux-1-schnell', aspect_ratio: '1:1' }),
    signal: AbortSignal.timeout(60000),
  });
  const json = await res.json();
  const directUrl = json?.data?.url || json?.data?.imageUrl || json?.data?.[0]?.url || json?.imageUrl;
  if (!directUrl) {
    throw new Error(`Sharpii error: ${res.status} ${JSON.stringify(json.error || json)}`);
  }
  const imgRes = await fetch(directUrl);
  return Buffer.from(await imgRes.arrayBuffer());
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
