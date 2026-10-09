// Prints the margin table (fal cost vs credits x Rs5 and Rs4) from the repo's own price tables.
//   node scripts/margin-report.mjs
// fal prices below were read from fal.ai's public model pages on 2026-10-09; USD->INR = 88.
import { VIDEO_MODELS, CREDIT_COSTS, videoCreditBreakdown } from '../api/_lib/credits.js';
const FX = 88, R5 = 5, R4 = 4;
const f = (n, d = 2) => Number(n).toFixed(d);
const row = (name, usd, credits, note = '') => {
  const inr = usd * FX;
  const m5 = (credits * R5 - inr) / (credits * R5) * 100;
  const m4 = (credits * R4 - inr) / (credits * R4) * 100;
  const need = Math.ceil(inr / (0.7 * R4) - 1e-9);          // credits for >= 30% margin at Rs4
  return { name, usd, inr, credits, m5, m4, flag: m4 < 30 - 1e-6, need, note };
};
const rows = [];

// ---- images (fal pages read 2026-10-09; credits from api/_lib/credits.js + api/image.js resolution extra)
rows.push(row('Nano Banana 2 · 1K (no UI button; API default)', 0.08, CREDIT_COSTS.image));
rows.push(row('Nano Banana 2 · 2K (UI default)', 0.12, CREDIT_COSTS.image, ''));
rows.push(row('Nano Banana 2 · 4K', 0.16, CREDIT_COSTS.image + 1));
rows.push(row('Nano Banana Pro · 2K', 0.15, CREDIT_COSTS.imagePremium));
rows.push(row('Nano Banana Pro · 4K', 0.30, CREDIT_COSTS.imagePremium + 1));
rows.push(row('GPT Image 2 (quality high) · 1024x1024', 0.211, CREDIT_COSTS.imageSharp));
rows.push(row('GPT Image 2 (quality high) · 16:9 1920x1080', 0.158, CREDIT_COSTS.imageSharp));
rows.push(row('GPT Image 2 (quality high) · worst case 3840x2160', 0.401, CREDIT_COSTS.imageSharp));
rows.push(row('Grok Imagine Image (code asks 2k)', 0.07, CREDIT_COSTS.imageCreative));
rows.push(row('FLUX.2 Pro · ~1 MP (square_hd)', 0.03, CREDIT_COSTS.imageStudio));
rows.push(row('FLUX.2 Pro · 4 MP ceiling', 0.075, CREDIT_COSTS.imageStudio));
// edit tools (same fal endpoints family; NB2 edit page: $0.08 @1K)
rows.push(row('Edit tools, Nano Banana 2 edit @1K — Edit Image / Change BG / Expand', 0.08, CREDIT_COSTS.editImage));
rows.push(row('Edit tools, Nano Banana 2 edit — Variations', 0.08, CREDIT_COSTS.imageVariations));
rows.push(row('Edit tools, Premium (Nano Banana Pro edit) @1K/2K', 0.15, CREDIT_COSTS.editPremium));
rows.push(row('Upscale (Nano Banana 2 edit forced 4K)', 0.16, CREDIT_COSTS.upscale));
rows.push(row('Face Swap (Nano Banana 2 edit @1K)', 0.08, CREDIT_COSTS.faceSwap));
const imageRows = rows.splice(0);

// ---- video: default option of every model, audio off/on
const vrows = [];
const sfx = (sec) => 0.002 * sec + 0.0002 * sec;   // sound-effects/v2 + merge-audio-video, per output second
for (const [id, m] of Object.entries(VIDEO_MODELS)) {
  const d = m.defaultDuration, r = m.defaultResolution;
  const label = `${m.label}${m.tier ? ' ' + m.tier : ''} · ${d}s${r ? ' ' + r : ''}`;
  const ps = (withAudio) => m.perSecond({ resolution: r, withAudio });
  const off = videoCreditBreakdown(id, { duration: d, resolution: r, withAudio: false });
  if (m.audioMode === 'toggle') {
    vrows.push(row(`${label} · sound OFF`, ps(false) * d, off.total, m.enabled === false ? 'model is switched off' : ''));
    const on = videoCreditBreakdown(id, { duration: d, resolution: r, withAudio: true });
    vrows.push(row(`${label} · sound ON`, ps(true) * d, on.total, m.enabled === false ? 'model is switched off' : ''));
  } else if (m.audioMode === 'always') {
    vrows.push(row(`${label} · sound always generated (on or off, same price)`, ps(false) * d, off.total));
  } else {
    vrows.push(row(`${label} · silent`, ps(false) * d, off.total));
    const on = videoCreditBreakdown(id, { duration: d, resolution: r, withAudio: true });
    vrows.push(row(`${label} · + sound effect add-on`, ps(false) * d + sfx(d), on.total));
  }
}
// ---- uploaded-clip tools: 10 s clip, each option (per-second prices from fal's public model pages, 2026-10-09)
const { toolCredits } = await import('../api/_lib/videoTools.js');
const trows = [
  row('Edit Video (decart/lucy-edit/pro) · 10 s 480p', 0.10 * 10, toolCredits('edit-video', 10, { resolution: '480p' })),
  row('Edit Video · 10 s 720p', 0.15 * 10, toolCredits('edit-video', 10, { resolution: '720p' })),
  row('Motion Sync (kling v2.6 motion-control) · 10 s', 0.07 * 10, toolCredits('motion-sync', 10)),
  row('Lip Sync (sync-lipsync v2) · 10 s standard', (3 / 60) * 10, toolCredits('lip-sync', 10, { quality: 'standard' })),
  row('Lip Sync · 10 s pro', (5 / 60) * 10, toolCredits('lip-sync', 10, { quality: 'pro' })),
  row('Relight (minimax h3-max) · 10 s 480P', 0.05 * 10, toolCredits('relight', 10, { resolution: '480P' })),
  row('Relight · 10 s 768P', 0.08 * 10, toolCredits('relight', 10, { resolution: '768P' })),
  row('Relight · 10 s 1080P', 0.16 * 10, toolCredits('relight', 10, { resolution: '1080P' })),
];

const out = (title, list) => {
  console.log(`\n### ${title}\n`);
  console.log('| Item | fal cost $ | fal cost ₹ | credits | revenue ₹5/cr | margin @₹5 | revenue ₹4/cr | margin @₹4 | flag |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const x of list) console.log(`| ${x.name}${x.note ? ' (' + x.note + ')' : ''} | ${f(x.usd, 3)} | ${f(x.inr)} | ${x.credits} | ${f(x.credits * R5, 0)} | ${f(x.m5, 0)}% | ${f(x.credits * R4, 0)} | ${f(x.m4, 0)}% | ${x.flag ? `LOW → ≥${x.need} cr` : 'ok'} |`);
};
out('IMAGES', imageRows);
out('VIDEO (default option of each model)', vrows);
out('VIDEO TOOLS (10 s clip)', trows);
const all = [...imageRows, ...vrows, ...trows];
console.log('\nflagged @₹4 (<30%):', all.filter((x) => x.flag).length, 'of', all.length);
