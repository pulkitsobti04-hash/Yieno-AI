/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/falai.js — official client for fal.ai's queue API, wired to
// Google's Nano Banana 2 model (generation + editing), used consistently
// across every image feature rather than mixing providers.
//
// Confirmed directly against fal.ai's own docs/OpenAPI schema before
// writing this (not guessed):
//   - Model IDs: 'fal-ai/nano-banana-2' (text-to-image),
//     'fal-ai/nano-banana-2/edit' (image + prompt -> edited image).
//   - Auth: `Authorization: Key $FAL_KEY` (not "Bearer").
//   - Submit: POST https://queue.fal.run/{model-id} -> { request_id,
//     status_url, response_url, cancel_url, queue_position }.
//   - Poll: GET status_url -> { status: IN_QUEUE|IN_PROGRESS|COMPLETED,
//     error?, error_type? }. On COMPLETED, GET response_url for the actual
//     result: { images: [{ url, file_name, content_type, width, height }],
//     description }.
//   - Edit endpoint's image field is `image_urls` (array of real hosted
//     URLs, NOT base64/data-URIs) — the browser sends us base64, so
//     editNanoBananaImage() uploads it to Supabase Storage first to get a
//     real URL fal.ai can fetch.
//   - Pricing confirmed on fal.ai's model page: $0.08/image at the default
//     1K resolution (not ~$0.06 — that rate is the 512px tier). Scales with
//     `resolution`: 512px ~$0.06, 1K $0.08, 2K ~$0.12, 4K ~$0.16.
//
// This client uses the queue (submit + poll), fal's own recommended
// pattern, rather than the simpler-looking sync `fal.run` endpoint — it
// polls internally within one Vercel function invocation so the frontend
// contract (single request -> single response) never has to change.
const FAL_QUEUE_BASE = 'https://queue.fal.run';
const MODEL_GENERATE = 'fal-ai/nano-banana-2';
const MODEL_EDIT = 'fal-ai/nano-banana-2/edit';

// Keeps the internal poll loop safely inside Vercel's 30s function budget
// (see vercel.json) alongside the moderation/credit/upload work around it.
const POLL_INTERVAL_MS = 1200;
const MAX_POLL_MS = 22000;

export function getFalApiKey() {
  // FAL_AI_API_KEY included because that's the actual name the key got set
  // under in this project's .env (not FAL_KEY, despite .env.example and
  // every error message here saying FAL_KEY) — accepting both avoids a
  // silent "not configured" failure over a naming mismatch alone.
  return (process.env.FAL_KEY || process.env.FAL_API_KEY || process.env.FAL_AI_API_KEY || '').trim();
}

// fal.ai's error fields (`detail`, `error`, `message`) aren't reliably
// plain strings — confirmed live: a validation failure returns
// `{"detail":[{"type":"missing","loc":["body","prompt"],"msg":"Field
// required"}]}`, an ARRAY of objects. `new Error(thatArray)` silently
// stringifies it to the literal text "[object Object]" via JS's default
// object-to-string coercion, which is exactly what showed up in a Face Swap
// error toast — not a fallback bug in the toast code, a bad Error(...) call
// here. This normalizes any shape fal.ai might send into an actual
// readable string before it ever reaches `new Error(...)`.
function extractFalErrorMessage(value) {
  if (value == null) return null;
  if (typeof value === 'string') {
    if (/safety|content_policy|nsfw|copyright|moderation|prohibited/i.test(value)) {
      return `${value} (Prompt or image was flagged by safety policy. Please try a neutral, non-copyrighted instruction.)`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    const parts = value.map(extractFalErrorMessage).filter(Boolean);
    return parts.length ? parts.join('; ') : null;
  }
  if (typeof value === 'object') {
    // FastAPI-style validation item: { loc: ['body','prompt'], msg: '...' }
    if (typeof value.msg === 'string') {
      const field = Array.isArray(value.loc) ? value.loc.filter(l => l !== 'body').join('.') : null;
      return field ? `${field}: ${value.msg}` : value.msg;
    }
    if (typeof value.message === 'string') return extractFalErrorMessage(value.message);
    if (typeof value.error === 'string') return extractFalErrorMessage(value.error);
    if (typeof value.detail === 'string') return extractFalErrorMessage(value.detail);
    if (typeof value.reason === 'string') return extractFalErrorMessage(value.reason);
    if (typeof value.error === 'object' && value.error !== null) return extractFalErrorMessage(value.error);
    if (Array.isArray(value.detail)) return extractFalErrorMessage(value.detail);

    // Last resort: still a real, readable string — never a bare object
    // reference reaching new Error() (and from there, [object Object]).
    try {
      const str = JSON.stringify(value);
      return str === '{}' ? null : str.slice(0, 300);
    } catch {
      return null;
    }
  }
  return String(value);
}

function authHeaders() {
  const key = getFalApiKey();
  if (!key) {
    throw new Error('No fal.ai API key configured on the server. Add FAL_KEY (or FAL_AI_API_KEY) to your Vercel Environment Variables.');
  }
  return { Authorization: `Key ${key}`, 'Content-Type': 'application/json' };
}

async function submitFalJob(modelId, input) {
  const res = await fetch(`${FAL_QUEUE_BASE}/${modelId}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`fal.ai submit returned an unparseable response (${res.status}): ${text.slice(0, 300)}`);
  }
  if (!res.ok) {
    const msg = extractFalErrorMessage(json?.detail) || extractFalErrorMessage(json?.error) || extractFalErrorMessage(json?.message);
    throw new Error(msg || `fal.ai submit failed with HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  if (!json.status_url || !json.response_url) {
    throw new Error(`fal.ai submit response is missing status_url/response_url: ${text.slice(0, 300)}`);
  }
  return { requestId: json.request_id, statusUrl: json.status_url, responseUrl: json.response_url };
}

async function pollFalJob({ statusUrl, responseUrl }) {
  const headers = authHeaders();
  const deadline = Date.now() + MAX_POLL_MS;

  while (Date.now() < deadline) {
    const statusRes = await fetch(statusUrl, { headers, signal: AbortSignal.timeout(10000) });
    const statusText = await statusRes.text();
    let status;
    try {
      status = JSON.parse(statusText);
    } catch {
      throw new Error(`fal.ai status check returned an unparseable response (${statusRes.status}): ${statusText.slice(0, 300)}`);
    }
    if (!statusRes.ok) {
      const msg = extractFalErrorMessage(status?.detail) || extractFalErrorMessage(status?.error);
      throw new Error(msg || `fal.ai status check failed with HTTP ${statusRes.status}: ${statusText.slice(0, 300)}`);
    }
    if (status.error || status.error_type) {
      throw new Error(extractFalErrorMessage(status.error) || `fal.ai job failed (${status.error_type})`);
    }

    if (status.status === 'COMPLETED') {
      const resultRes = await fetch(responseUrl, { headers, signal: AbortSignal.timeout(15000) });
      const resultText = await resultRes.text();
      let result;
      try {
        result = JSON.parse(resultText);
      } catch {
        throw new Error(`fal.ai result fetch returned an unparseable response (${resultRes.status}): ${resultText.slice(0, 300)}`);
      }
      if (!resultRes.ok) {
        const msg = extractFalErrorMessage(result?.detail) || extractFalErrorMessage(result?.error);
        throw new Error(msg || `fal.ai result fetch failed with HTTP ${resultRes.status}: ${resultText.slice(0, 300)}`);
      }
      if (result.error || result.error_type) {
        throw new Error(extractFalErrorMessage(result.error) || `fal.ai generation failed (${result.error_type})`);
      }
      const images = Array.isArray(result.images) ? result.images : [];
      if (!images.length || !images[0]?.url) {
        throw new Error(`fal.ai returned no image output: ${resultText.slice(0, 300)}`);
      }
      return images;
    }

    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));
  }

  throw new Error(`fal.ai generation timed out after ${MAX_POLL_MS / 1000}s (Nano Banana 2 is usually fast — this likely means the queue is backed up right now).`);
}

/**
 * Text-to-image via Nano Banana 2. Returns the raw fal.ai `images` array
 * ([{ url, file_name, content_type, width, height }, ...]).
 */
export async function generateNanoBananaImage({ prompt, aspectRatio = 'auto', resolution = '1K', numImages = 1 }) {
  const submitted = await submitFalJob(MODEL_GENERATE, {
    prompt,
    aspect_ratio: aspectRatio,
    resolution,
    num_images: Math.min(Math.max(Number(numImages) || 1, 1), 4),
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

/**
 * Image editing via Nano Banana 2's edit variant — `imageUrls` must be
 * real, publicly-fetchable HTTPS URLs (fal.ai fetches them server-side),
 * not base64/data-URIs. Returns the raw fal.ai `images` array.
 */
export async function editNanoBananaImage({ prompt, imageUrls, aspectRatio = 'auto', resolution = '1K' }) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  if (!urls.length || !urls[0]) {
    throw new Error('editNanoBananaImage requires at least one source image URL.');
  }
  const submitted = await submitFalJob(MODEL_EDIT, {
    prompt,
    image_urls: urls,
    aspect_ratio: aspectRatio,
    resolution,
    num_images: 1,
    output_format: 'png',
  });
  return pollFalJob(submitted);
}
