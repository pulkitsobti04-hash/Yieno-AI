/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/cloudflare.js — text-to-image via Cloudflare Workers AI (FLUX-1-schnell & SD 1.5)
import { buildCenterSubjectMaskBase64 } from './mask.js';

const MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';

function apiUrl(accountId, model = MODEL_ID) {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
}

/**
 * POSTs to a Workers AI model, retrying once on HTTP 429 error code 3040
 * ("Capacity temporarily exceeded") — live testing found this clears up
 * within seconds under real load for FLUX (confirmed: attempt 1-3 all
 * 429'd, attempt 4 succeeded), so giving up on the first 429 leaves working
 * capacity on the table. Error code 4006 ("daily free allocation used up")
 * is NOT retried — that only clears at the next UTC day.
 *
 * Deliberately just ONE retry with a short delay, not several: changeBg's
 * fallback chain can call up to 4 different models in sequence
 * (inpainting → composite's FLUX call → img2img → img2img's own FLUX
 * fallback), all inside one 30s Vercel function — a live test with 2
 * retries at 4s each burned 26s on img2img's retries alone before it even
 * reached the FLUX fallback. A bounded single retry trades a bit of
 * recovery odds for not timing out the whole request instead.
 */
async function postWorkersAI(url, token, body, { timeoutMs = 30000, retries = 1, retryDelayMs = 2000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 429 && attempt < retries) {
      const ct = res.headers.get('content-type') || '';
      let code = null;
      if (ct.includes('application/json')) {
        const data = await res.clone().json().catch(() => ({}));
        code = data?.errors?.[0]?.code;
      }
      if (code === 3040) {
        await new Promise(r => setTimeout(r, retryDelayMs));
        continue;
      }
    }
    return res;
  }
}

/**
 * Generate an image. Returns { base64, mimeType }.
 */
export async function generateImage(prompt, { steps = 8 } = {}) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) {
    throw new Error('Cloudflare is not configured (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN missing)');
  }

  const numSteps = Math.min(Math.max(Number(steps) || 8, 4), 8);
  const res = await postWorkersAI(apiUrl(accountId), token, { prompt, steps: numSteps }, { timeoutMs: 35000 });

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.errors?.[0]?.message || `Cloudflare image API error ${res.status}`);
    }
    throw new Error(`Cloudflare image API error ${res.status}`);
  }

  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!data.success || !data.result?.image) {
      throw new Error(data.errors?.[0]?.message || 'Cloudflare returned no image data');
    }
    return { base64: data.result.image, mimeType: 'image/png' };
  }

  const arrayBuffer = await res.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  const mimeType = contentType.startsWith('image/') ? contentType : 'image/png';
  return { base64, mimeType };
}

/**
 * Generates a real source-image transformation using Workers AI img2img,
 * falling back to FLUX-1-schnell text-to-image if img2img fails or returns
 * an unrecognized shape. That fallback never sees `imageB64` — it's a
 * fresh render from the prompt text alone, so it will NOT preserve the
 * subject. Callers must check `usedFallback` and tell the user, rather
 * than presenting the result as if their source image had been edited.
 */
export async function transformImage(prompt, imageB64, { strength = 0.35, width = 512, height = 512 } = {}) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw new Error('Cloudflare is not configured');

  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const safeStrength = Math.min(Math.max(Number(strength) || 0.35, 0.15), 0.75);
  let fallbackReason = null;

  try {
    const model = '@cf/runwayml/stable-diffusion-v1-5-img2img';
    const res = await postWorkersAI(apiUrl(accountId, model), token, {
      prompt,
      image_b64: cleanB64,
      strength: safeStrength,
      num_steps: 20,
      guidance: 7.5,
    });

    if (res.ok) {
      const type = res.headers.get('content-type') || '';
      if (type.includes('application/json')) {
        const data = await res.json();
        const img = data?.result?.image || data?.result;
        if (img && typeof img === 'string') {
          return { base64: img, mimeType: 'image/png', usedFallback: false };
        }
        fallbackReason = 'img2img returned no recognizable image field';
      } else {
        const ab = await res.arrayBuffer();
        if (ab.byteLength > 100) {
          return {
            base64: Buffer.from(ab).toString('base64'),
            mimeType: type.startsWith('image/') ? type : 'image/png',
            usedFallback: false,
          };
        }
        fallbackReason = `img2img returned a ${ab.byteLength}-byte body`;
      }
    } else {
      const errText = await res.text().catch(() => '');
      fallbackReason = `img2img HTTP ${res.status}: ${errText.slice(0, 200)}`;
    }
  } catch (err) {
    fallbackReason = `img2img exception: ${err?.message}`;
  }

  // Every path above either returned already or fell through to here with
  // fallbackReason set — log it so a run of these in Vercel's function logs
  // makes it obvious whether img2img is working at all, not just that some
  // requests happened to look a bit off.
  console.warn('[Cloudflare img2img fallback → text-to-image]:', fallbackReason);
  const flux = await generateImage(prompt, { steps: 8 });
  return { ...flux, usedFallback: true, fallbackReason };
}

/**
 * Change-background via Workers AI inpainting: a masked region gets
 * repainted from `prompt`, everything outside the mask is left pixel-exact.
 * Unlike plain img2img (whole-canvas `strength`, no way to say "change here,
 * not there"), this is the only pure-AI path that can preserve the subject.
 * The mask (see mask.js) is a heuristic centered ellipse — there's no
 * segmentation model on Workers AI to detect the real subject — so this
 * works best on single-centered-subject photos (portraits, product shots,
 * posters) and degrades for off-center or multi-subject sources.
 *
 * Request shape found by testing directly against the live endpoint —
 * Cloudflare's own docs are wrong/incomplete here:
 *   - the mask field is `mask` (a raw array of the mask PNG's file bytes,
 *     i.e. Array.from(pngBuffer)), NOT `mask_b64` or `mask_image` as the
 *     docs imply — both of those get rejected with "missing required input".
 *   - `image` must ALSO be a raw byte array in the same form, not
 *     `image_b64` (base64 string). Mixing a base64 `image_b64` with an
 *     array `mask` is accepted (200 OK) but the model then barely applies
 *     the mask at all — confirmed by testing partial masks that produced
 *     near-zero visible change. Sending both as matching raw arrays is what
 *     made the model actually respect the masked region.
 *
 * Throws (does not silently fall back) so the caller can decide the next
 * step — the daily Cloudflare Workers AI free-tier quota (10,000
 * neurons/day) was exhausted mid-tuning here, so guidance/feather below are
 * a reasoned middle point between two verified live results (guidance 7.5
 * under-applied the mask; guidance 9 respected it but produced a noisy
 * texture and a dark ring at the mask edge) rather than a fully confirmed
 * optimum — re-verify once quota resets.
 *
 * negative_prompt below fixes a real failure mode found live: without it,
 * this SD1.5 checkpoint sometimes ignores the requested color/theme
 * entirely and fills the masked region with an ornate decorative
 * border/mandala pattern instead — confirmed reproduced, then confirmed
 * fixed by excluding exactly those terms. No fixed seed is set, so output
 * still varies run to run (sometimes the requested color applies strongly,
 * sometimes subtly) — that's inherent model randomness, not something this
 * negative_prompt addresses.
 */
export async function inpaintBackground(prompt, imageB64, { strength = 1.0 } = {}) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw new Error('Cloudflare is not configured');

  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const imageArr = Array.from(Buffer.from(cleanB64, 'base64'));
  const maskSize = 512;
  const maskB64 = buildCenterSubjectMaskBase64(maskSize, { feather: 30 });
  const maskArr = Array.from(Buffer.from(maskB64, 'base64'));

  const model = '@cf/runwayml/stable-diffusion-v1-5-inpainting';
  const res = await postWorkersAI(apiUrl(accountId, model), token, {
    prompt,
    negative_prompt: 'pattern, ornate, decorative border, frame, mandala, tribal design, maze, text, logo, symbols, intricate linework',
    image: imageArr,
    mask: maskArr,
    width: maskSize,
    height: maskSize,
    strength: Math.min(Math.max(Number(strength) || 1.0, 0.5), 1),
    num_steps: 20,
    guidance: 8.5,
  });

  if (res.ok) {
    const type = res.headers.get('content-type') || '';
    if (type.includes('application/json')) {
      const data = await res.json();
      const img = data?.result?.image || data?.result;
      if (img && typeof img === 'string') {
        return { base64: img, mimeType: 'image/png', usedFallback: false };
      }
      throw new Error('inpainting returned no recognizable image field');
    }
    const ab = await res.arrayBuffer();
    if (ab.byteLength > 100) {
      return {
        base64: Buffer.from(ab).toString('base64'),
        mimeType: type.startsWith('image/') ? type : 'image/png',
        usedFallback: false,
      };
    }
    throw new Error(`inpainting returned a ${ab.byteLength}-byte body`);
  }
  const errText = await res.text().catch(() => '');
  throw new Error(`inpainting HTTP ${res.status}: ${errText.slice(0, 200)}`);
}
