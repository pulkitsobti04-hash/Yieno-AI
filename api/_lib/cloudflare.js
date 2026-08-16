/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/cloudflare.js — text-to-image via Cloudflare Workers AI (free
// tier: 10,000 neurons/day, resets midnight UTC).
//
// Model id + input/output schema confirmed live against
// developers.cloudflare.com/workers-ai/models/flux-1-schnell/ at build time:
//   input:  { prompt: string (1-2048 chars), steps?: integer (default 4, max 8) }
//   output (REST /ai/run/ endpoint): { success, result: { image: <base64> }, errors, messages }
// FLUX-class models return base64 JSON (not raw bytes) via this endpoint,
// but the response is still parsed defensively below in case that changes.
const MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';

function apiUrl(accountId) {
  return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${MODEL_ID}`;
}

/**
 * Generate an image. Returns { base64, mimeType }.
 */
export async function generateImage(prompt) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) {
    throw new Error('Cloudflare is not configured (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN missing)');
  }

  const res = await fetch(apiUrl(accountId), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt, steps: 4 }),
    signal: AbortSignal.timeout(30000),
  });

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.errors?.[0]?.message || `Cloudflare image API error ${res.status}`);
    }
    throw new Error(`Cloudflare image API error ${res.status}`);
  }

  // Expected shape for flux-1-schnell: JSON with result.image (base64). Some
  // Workers AI models instead return raw image bytes with an image/*
  // content-type — handled here too since the shape isn't guaranteed to stay
  // the same if the model is swapped later.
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

/** Generates a real source-image transformation using Workers AI img2img with FLUX fallback. */
export async function transformImage(prompt, imageB64, { strength = 0.5, width = 512, height = 512 } = {}) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) throw new Error('Cloudflare is not configured');

  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const safeStrength = Math.min(Math.max(Number(strength) || 0.5, 0.2), 0.75);

  try {
    const model = '@cf/runwayml/stable-diffusion-v1-5-img2img';
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        image_b64: cleanB64,
        strength: safeStrength,
        num_steps: 20,
        guidance: 7.5,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (res.ok) {
      const type = res.headers.get('content-type') || '';
      if (type.includes('application/json')) {
        const data = await res.json();
        const img = data?.result?.image || data?.result;
        if (img && typeof img === 'string') {
          return { base64: img, mimeType: 'image/png' };
        }
      } else {
        const ab = await res.arrayBuffer();
        if (ab.byteLength > 100) {
          return {
            base64: Buffer.from(ab).toString('base64'),
            mimeType: type.startsWith('image/') ? type : 'image/png',
          };
        }
      }
    } else {
      const errText = await res.text().catch(() => '');
      console.warn('[Cloudflare img2img returned non-200]:', res.status, errText);
    }
  } catch (err) {
    console.warn('[Cloudflare img2img exception]:', err?.message);
  }

  // Fallback to FLUX-1-schnell
  return generateImage(prompt);
}
