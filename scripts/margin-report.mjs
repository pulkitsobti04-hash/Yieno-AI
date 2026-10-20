// Prints the margin table (fal cost vs stars charged at Rs5 and Rs4 a star) from the repo's own price tables.
//   node scripts/margin-report.mjs
// Both sides come from code: fal USD from api/_lib/falCosts.js (each entry names the fal.ai page it was read
// from), stars from what the server really charges. USD->INR = 100 (includes the forex fee). Margin here is on
// gross rupees; GST and Razorpay fees are applied in the stricter check, scripts/price-guard.mjs.
import { IMAGE_GENERATE_COSTS, IMAGE_EDIT_COSTS, SOUND_COSTS, VIDEO_COSTS, starsForUsd } from '../api/_lib/falCosts.js';
import { VIDEO_MODELS, CREDIT_COSTS, videoCreditBreakdown } from '../api/_lib/credits.js';
import { resolveImageCharge } from '../api/image.js';

const FX = 100, R5 = 5, R4 = 4;
const f = (n, d = 2) => Number(n).toFixed(d);
const rows = [];
const row = (name, usd, stars) => {
  const inr = usd * FX;
  rows.push({ name, usd, stars, m5: (stars * R5 - inr) / (stars * R5) * 100, m4: (stars * R4 - inr) / (stars * R4) * 100 });
};

for (const [q, e] of Object.entries(IMAGE_GENERATE_COSTS)) {
  if (e.byResolution) for (const [res, usd] of Object.entries(e.byResolution)) row(`${e.endpoint} generate ${res}`, usd, resolveImageCharge(q, res).stars);
  else row(`${e.endpoint} generate`, e.usd, resolveImageCharge(q, undefined).stars);
}
const editType = { standard: 'editImage', premium: 'editPremium', sharp: 'editSharp', creative: 'editCreative', studio: 'editStudio' };
for (const [q, e] of Object.entries(IMAGE_EDIT_COSTS)) row(`${e.endpoint} edit${e.byResolution ? ' 1K' : ''}`, e.byResolution ? e.byResolution['1K'] : e.usd, CREDIT_COSTS[editType[q]]);
row(`${IMAGE_EDIT_COSTS.standard.endpoint} upscale 4K`, IMAGE_EDIT_COSTS.standard.byResolution['4K'], CREDIT_COSTS.upscale);
row(`${IMAGE_EDIT_COSTS.premium.endpoint} upscale 4K`, IMAGE_EDIT_COSTS.premium.byResolution['4K'], CREDIT_COSTS.upscalePremium);
row(SOUND_COSTS.createMusic.endpoint, SOUND_COSTS.createMusic.usd, CREDIT_COSTS.createMusic);
row(SOUND_COSTS.createMusicPremium.endpoint, SOUND_COSTS.createMusicPremium.usd, CREDIT_COSTS.createMusicPremium);
row(`${SOUND_COSTS.textToSpeech.endpoint} (500 chars)`, SOUND_COSTS.textToSpeech.usdPerThousandChars * 0.5, CREDIT_COSTS.textToSpeech);
row(`${SOUND_COSTS.soundEffects.endpoint} (10 s)`, SOUND_COSTS.soundEffects.usdPerSecond * 10, CREDIT_COSTS.soundEffects);

for (const [id, m] of Object.entries(VIDEO_MODELS)) {
  for (const withAudio of m.audioMode === 'toggle' ? [false, true] : [false]) {
    const usd = VIDEO_COSTS[id].perSecond({ resolution: m.defaultResolution, withAudio }) * m.defaultDuration;
    row(`${id} ${m.defaultDuration}s ${m.defaultResolution || ''}${m.audioMode === 'toggle' ? (withAudio ? ' audio' : ' no-audio') : ''}`, usd, videoCreditBreakdown(id, { withAudio }).total);
  }
}

console.log(`1 star = $0.02 of fal cost (starsForUsd). USD->INR ${FX}.\n`);
console.log(`${'item'.padEnd(66)} ${'fal $'.padEnd(8)} ${'stars'.padEnd(6)} ${'@Rs5'.padEnd(8)} @Rs4`);
for (const r of rows) console.log(`${r.name.padEnd(66)} ${f(r.usd, 4).padEnd(8)} ${String(r.stars).padEnd(6)} ${(f(r.m5, 1) + '%').padEnd(8)} ${f(r.m4, 1)}%`);
console.log(`\nstarsForUsd(0.08) = ${starsForUsd(0.08)} (sanity check of the rule)`);
