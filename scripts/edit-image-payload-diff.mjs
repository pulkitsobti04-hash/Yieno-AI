// Edit Image: what is sent to the edit model BEFORE vs AFTER the fix. DRY RUN: FAL_DRY_RUN=1 is forced,
// so editNanoBananaImage() only LOGS its request body (no network, no spend). Run:
//   node scripts/edit-image-payload-diff.mjs
//
// This shows the payload-level change only. It cannot show image quality — that has to be judged by
// looking at real edited photos (manual test).
process.env.FAL_DRY_RUN = '1';
globalThis.fetch = () => { throw new Error('REAL NETWORK CALL ATTEMPTED'); };
process.env.SUPABASE_URL = 'https://example.supabase.co';

const { editNanoBananaImage } = await import('../api/_lib/falai.js');
const { buildEditPrompt } = await import('../api/image-tools.js');

// Capture the request body falai logs for each call.
async function payloadOf(args) {
  let captured = null;
  const orig = console.log;
  console.log = (...a) => { if (String(a[0]).startsWith('[FAL_DRY_RUN]')) captured = JSON.parse(a[1].replace(/^->\s*/, '')); };
  try { await editNanoBananaImage(args); } catch { /* the legacy poller refuses a dry handle — expected */ }
  console.log = orig;
  return captured;
}

const instruction = 'make the jacket dark red';
const folder = 'https://example.supabase.co/storage/v1/object/public/generations/<user>';

// ── BEFORE ───────────────────────────────────────────────────────────────────────────────
// Browser (js/components/LiveImageToolPage.js, old prepareImageBase64): a 3000x2000 upload was
// shrunk to 512 px wide and re-saved as JPEG q0.85, then sent as base64. api/image-tools.js
// stored those JPEG bytes as "image-input-<ts>.png", then rewrote the instruction through
// Groq expandEditPrompt (a "scene description of the final image") and appended a generic suffix.
// The Groq reply varies per call and cannot be run offline, so the line below is the example the
// Groq system prompt itself gives for this kind of command (api/_lib/groq.js:118), not a recording.
const groqStandIn = 'The subject isolated with sharp clarity, positioned against an intense crimson red background with dramatic red rim lighting and volumetric atmosphere, 8k resolution';
const before = await payloadOf({
  prompt: `${groqStandIn}, high quality, seamless blend, photorealistic, 8k`,
  imageUrls: [`${folder}/image-input-1760000000000.png`],
});

// ── AFTER ────────────────────────────────────────────────────────────────────────────────
const after1 = await payloadOf({
  prompt: await buildEditPrompt('editImage', instruction),
  imageUrls: [`${folder}/image-input-n6fcwm-1760000000000.jpg`],
});
// A second edit: same ORIGINAL file, instructions listed in order (what the page sends).
const second = `Apply all of these changes to the image, in this order: 1. ${instruction} 2. add soft evening light`;
const after2 = await payloadOf({
  prompt: await buildEditPrompt('editImage', second),
  imageUrls: [`${folder}/image-input-n6fcwm-1760000000000.jpg`],
});

const show = (title, p) => { console.log(`\n── ${title}`); console.log(JSON.stringify(p, null, 2)); };
show('BEFORE (3000x2000 upload, first edit): source = 512px JPEG stored as .png; prompt = Groq scene description + suffix', before);
show('AFTER  (first edit): source = the original file, byte for byte; prompt = the instruction + preservation clause', after1);
show('AFTER  (second edit via "Refine again"): the SAME original file; all instructions in order', after2);

console.log('\n── What changed, field by field');
const rows = [
  ['image_urls[0]', 'resized 512px JPEG (named .png)', 'the user\'s original file, unchanged'],
  ['source on a re-edit', 'the previous model output (re-painted again)', 'the original file (+ every instruction so far)'],
  ['prompt', 'Groq "cinema-grade scene description" + "8k" suffix', 'the user\'s words + "keep the face, identity and skin texture; change only what was asked; photorealistic, not cartoon"'],
  ['resolution / output_format', before.resolution + ' / ' + before.output_format, after1.resolution + ' / ' + after1.output_format + ' (unchanged)'],
  ['endpoint', 'fal-ai/nano-banana-2/edit', 'fal-ai/nano-banana-2/edit (unchanged — already the edit endpoint)'],
];
for (const [f, b, a] of rows) console.log(`  ${f.padEnd(26)} BEFORE: ${b}\n  ${''.padEnd(26)} AFTER:  ${a}`);
console.log('\nPayload-level fix only. Edit quality is NOT verified here — it needs a manual test with real photos.');
