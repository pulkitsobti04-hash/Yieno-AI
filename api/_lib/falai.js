/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/falai.js — official client for fal.ai's queue API. Both Create
// Image (api/image.js's QUALITY_TIERS) and every edit tool — Change
// Background, Upscale, Expand, Edit Image, Face Swap, Image Variations
// (api/image-tools.js's EDIT_TIERS) — expose the same five-tier selector,
// backed by five fal.ai-hosted models: Nano Banana 2 (Standard), Nano
// Banana Pro (Premium Quality), GPT Image 2 (Sharp Detail), Grok Imagine
// (Creative), FLUX.2 [pro] (Studio Pro). None of these real model names are
// ever shown to users.
//
// Confirmed directly against fal.ai's own docs/OpenAPI schema before
// writing this (not guessed):
//   - Model IDs: 'fal-ai/nano-banana-2' (text-to-image),
//     'fal-ai/nano-banana-2/edit' (image + prompt -> edited image),
//     'fal-ai/nano-banana-pro' (higher-quality text-to-image — same request/
//     response schema as nano-banana-2, confirmed field-for-field via its
//     OpenAPI spec, just a pricier model).
//   - Nano Banana Pro pricing confirmed on fal.ai's model page: $0.15/image
//     at 1K/2K, $0.30/image at 4K (double rate) — notably NOT the same
//     $0.08 rate as the base model, see api/_lib/credits.js's imagePremium.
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
const MODEL_GENERATE_PRO = 'fal-ai/nano-banana-pro';
// "Sharp Detail" and "Creative" Create Image presets — confirmed real model
// IDs via fal.ai's own OpenAPI specs (GET /api/openapi/queue/openapi.json?
// endpoint_id=<id>), not guessed. Neither name is ever shown to users; see
// api/image.js's QUALITY_TIERS.
const MODEL_GENERATE_SHARP = 'openai/gpt-image-2';
const MODEL_GENERATE_CREATIVE = 'xai/grok-imagine-image/quality/text-to-image';
const MODEL_GENERATE_STUDIO = 'fal-ai/flux-2-pro'; // "Studio Pro" preset (Black Forest Labs' FLUX.2 [pro])

// Edit-mode (image + prompt -> edited image) counterparts of the four
// non-default Create Image tiers, wired into every edit tool (Change
// Background, Upscale, Expand, Edit Image, Face Swap, Image Variations) —
// see api/image-tools.js's EDIT_TIERS. Every one of these, confirmed via
// live OpenAPI spec fetch, uses the identical `image_urls` field as
// MODEL_EDIT below, so no new request-shape surprises versus generate mode.
const MODEL_EDIT_PRO = 'fal-ai/nano-banana-pro/edit';
const MODEL_EDIT_SHARP = 'openai/gpt-image-2/edit';
const MODEL_EDIT_CREATIVE = 'xai/grok-imagine-image/quality/edit';
const MODEL_EDIT_STUDIO = 'fal-ai/flux-2-pro/edit';

// Keeps the internal poll loop safely inside Vercel's function budget (see
// vercel.json) alongside the moderation/credit/upload work around it.
const POLL_INTERVAL_MS = 1200;
const MAX_POLL_MS = 22000;
// Upscale forces 4K output, which real-world testing showed routinely
// exceeds 22s (the request never even reached a logged completion/error —
// it was still hanging past 56s client-side). api/image-tools.js passes
// this explicitly for tool==='upscale' via editNanoBananaImage/
// editGrokImage's `maxPollMs` param. Paired with vercel.json's
// api/image-tools.js maxDuration raised to 60s, this leaves ~15s of
// headroom for the moderation/credit/upload/download work around the poll.
export const MAX_POLL_MS_UPSCALE = 45000;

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

// ── FAL_DRY_RUN ─────────────────────────────────────────────────────────
// FAL_DRY_RUN=1 makes every fal.ai SUBMIT in this file a no-op: the payload is
// logged (never the key) and a fake queue handle is returned instead. Status
// checks on such a handle (checkFalAudioJob / checkFalVideoJob) return a mock
// "completed" result, and cancel is skipped, so a whole video job — including
// the audio + merge steps — can be driven end to end with zero network calls
// to fal.ai and zero spend. The older blocking helpers (pollFalJob,
// pollFalAudioJob: images, TTS, sound effects) refuse a dry handle outright
// instead of pretending, so an image call under the flag fails loudly.
// With the flag unset (production) none of this code path runs.
export function isFalDryRun() {
  return process.env.FAL_DRY_RUN === '1';
}

const DRY_PREFIX = 'dry-run://';

function isDryHandle(h) {
  return typeof h?.statusUrl === 'string' && h.statusUrl.startsWith(DRY_PREFIX);
}

function assertNotDryHandle(h) {
  if (isDryHandle(h)) throw new Error('FAL_DRY_RUN: this helper has no mock — no fal.ai call was made.');
}

function dryRunSubmit(modelId, input) {
  const id = `dry_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  console.log(`[FAL_DRY_RUN] would submit ${modelId} ->`, JSON.stringify(input));
  return {
    requestId: id,
    statusUrl: `${DRY_PREFIX}${id}/status`,
    responseUrl: `${DRY_PREFIX}${id}/response`,
    cancelUrl: null,
  };
}

async function submitFalJob(modelId, input) {
  if (isFalDryRun()) return dryRunSubmit(modelId, input);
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
  return { requestId: json.request_id, statusUrl: json.status_url, responseUrl: json.response_url, cancelUrl: json.cancel_url || null };
}

async function pollFalJob({ statusUrl, responseUrl }, maxPollMs = MAX_POLL_MS) {
  assertNotDryHandle({ statusUrl });
  const headers = authHeaders();
  const deadline = Date.now() + maxPollMs;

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

  throw new Error(`fal.ai generation timed out after ${maxPollMs / 1000}s (Nano Banana 2 is usually fast — this likely means the queue is backed up right now).`);
}

/**
 * Text-to-image via Nano Banana 2 (default) or Nano Banana Pro (pass
 * `premium: true` — the "Premium Quality" preset). Same request/response
 * schema for both models, confirmed via their OpenAPI specs — only the
 * model ID and price differ. Returns the raw fal.ai `images` array
 * ([{ url, file_name, content_type, width, height }, ...]).
 */
export async function generateNanoBananaImage({ prompt, aspectRatio = 'auto', resolution = '1K', numImages = 1, premium = false }) {
  const submitted = await submitFalJob(premium ? MODEL_GENERATE_PRO : MODEL_GENERATE, {
    prompt,
    aspect_ratio: aspectRatio,
    resolution,
    num_images: Math.min(Math.max(Number(numImages) || 1, 1), 4),
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

// Aspect-ratio id (matches ImageStudio.js's IMAGE_ASPECT_RATIOS) -> the
// `image_size` value for GPT Image 2 and FLUX.2 [pro]. Both accept either a
// preset (square_hd, square, portrait_4_3, portrait_16_9, landscape_4_3,
// landscape_16_9) or an explicit { width, height } (confirmed via both models'
// OpenAPI schemas: multiples of 16; FLUX.2 [pro] max area 4,194,304 and max
// edge 2560; GPT Image 2 aspect <= 3:1 and 655,360-8,294,400 pixels). No preset
// exists for 4:5 or 21:9, and mapping them to the nearest preset returned the
// wrong shape (4:5 came back 3:4, so the result card had to crop it), so those
// two use exact custom sizes. Both are kept under 1 megapixel because FLUX.2 [pro]
// bills per megapixel ($0.03 first MP + $0.015 each additional MP): the presets
// they replace are 768x1024 (0.79 MP, for 4:5) and 1024x576 (0.59 MP, for 21:9),
// so staying under 1 MP keeps them in the same first-MP billing band.
const IMAGE_SIZE_PRESET_MAP = {
  '1:1': 'square_hd',
  '9:16': 'portrait_16_9',
  '16:9': 'landscape_16_9',
  '4:5': { width: 832, height: 1040 },
  '3:4': 'portrait_4_3',
  '21:9': { width: 1344, height: 576 },
};

// Aspect-ratio id -> Grok Imagine's `aspect_ratio` enum, confirmed via its
// OpenAPI spec: 2:1, 20:9, 19.5:9, 16:9, 4:3, 3:2, 1:1, 2:3, 3:4, 9:16,
// 9:19.5, 9:20, 1:2. No exact 4:5/21:9 match — mapped to the closest ratio.
const GROK_ASPECT_MAP = {
  '1:1': '1:1',
  '9:16': '9:16',
  '16:9': '16:9',
  '4:5': '3:4',
  '3:4': '3:4',
  '21:9': '20:9',
};

/**
 * Text-to-image via OpenAI's GPT Image 2 — the "Sharp Detail" preset (label
 * deliberate, real model name never shown to users). Confirmed schema is
 * NOT the Nano Banana shape: `image_size` (preset enum), not
 * `aspect_ratio`/`resolution`. Always requests quality:'medium' — pinned on purpose: 'high' is about 4x the
 * cost ($0.211 vs $0.053 at 1024x1024) and api/_lib/falCosts.js prices medium.
 */
export async function generateGptImage({ prompt, aspectRatio = 'auto', numImages = 1 }) {
  const submitted = await submitFalJob(MODEL_GENERATE_SHARP, {
    prompt,
    image_size: IMAGE_SIZE_PRESET_MAP[aspectRatio] || 'auto',
    quality: 'medium', // pinned: 'high' costs 4x more (api/_lib/falCosts.js prices medium)
    num_images: Math.min(Math.max(Number(numImages) || 1, 1), 4),
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

/**
 * Text-to-image via Black Forest Labs' FLUX.2 [pro] — the "Studio Pro"
 * preset (label deliberate, real model name never shown to users). Named
 * "Studio Pro" rather than something cinematic-sounding because that's how
 * BFL itself positions this model on its fal.ai page: "zero-configuration
 * quality," "studio-grade images," built for high-volume production
 * pipelines, not a dramatic/cinematic look. Confirmed via its OpenAPI spec:
 * request field is `image_size` (same preset enum as GPT Image 2, no
 * 'auto' option here), megapixel-based pricing confirmed on its model page
 * ($0.03 first MP + $0.015/additional MP) — api/_lib/credits.js's
 * imageStudio is priced against its documented 4-megapixel ceiling.
 */
export async function generateFluxImage({ prompt, aspectRatio = 'auto', numImages = 1 }) {
  const submitted = await submitFalJob(MODEL_GENERATE_STUDIO, {
    prompt,
    image_size: IMAGE_SIZE_PRESET_MAP[aspectRatio] || 'landscape_4_3',
    num_images: Math.min(Math.max(Number(numImages) || 1, 1), 4),
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

/**
 * Text-to-image via xAI's Grok Imagine — the "Creative" preset (label
 * deliberate, real model name never shown to users). Confirmed via its
 * OpenAPI spec: resolution enum is only 1k/2k (no 4K tier). Always requests
 * '2k' (its highest tier, still only $0.07/image — the cheapest model wired
 * here) so output quality doesn't quietly vary by request.
 */
export async function generateGrokImage({ prompt, aspectRatio = 'auto', numImages = 1 }) {
  const submitted = await submitFalJob(MODEL_GENERATE_CREATIVE, {
    prompt,
    aspect_ratio: GROK_ASPECT_MAP[aspectRatio] || '1:1',
    resolution: '2k',
    num_images: Math.min(Math.max(Number(numImages) || 1, 1), 4),
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

/**
 * Image editing via Nano Banana 2's edit variant (default) or Nano Banana
 * Pro's (pass `premium: true` — the "Premium Quality" preset). `imageUrls`
 * must be real, publicly-fetchable HTTPS URLs (fal.ai fetches them
 * server-side), not base64/data-URIs. Returns the raw fal.ai `images` array.
 */
export async function editNanoBananaImage({ prompt, imageUrls, aspectRatio = 'auto', resolution = '1K', premium = false, maxPollMs }) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  if (!urls.length || !urls[0]) {
    throw new Error('editNanoBananaImage requires at least one source image URL.');
  }
  const submitted = await submitFalJob(premium ? MODEL_EDIT_PRO : MODEL_EDIT, {
    prompt,
    image_urls: urls,
    aspect_ratio: aspectRatio,
    resolution,
    num_images: 1,
    output_format: 'png',
  });
  return pollFalJob(submitted, maxPollMs);
}

/**
 * Image editing via OpenAI's GPT Image 2 — the "Sharp Detail" preset.
 * Confirmed via its OpenAPI spec: same `image_urls`/`quality` shape as its
 * generate sibling, no `resolution`/`aspect_ratio` fields — image_size
 * always 'auto' here since edit tools have no aspect-ratio selector of
 * their own (the source image's framing carries through).
 */
export async function editGptImage({ prompt, imageUrls }) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  if (!urls.length || !urls[0]) throw new Error('editGptImage requires at least one source image URL.');
  const submitted = await submitFalJob(MODEL_EDIT_SHARP, {
    prompt,
    image_urls: urls,
    image_size: 'auto',
    quality: 'medium', // pinned: 'high' costs 4x more (api/_lib/falCosts.js prices medium)
    num_images: 1,
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

/**
 * Image editing via xAI's Grok Imagine — the "Creative" preset. Confirmed
 * via its OpenAPI spec: accepts up to 3 `image_urls`, resolution enum is
 * only 1k/2k (no 4K) — always requests '2k', same reasoning as its generate
 * sibling.
 */
export async function editGrokImage({ prompt, imageUrls, maxPollMs }) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  if (!urls.length || !urls[0]) throw new Error('editGrokImage requires at least one source image URL.');
  const submitted = await submitFalJob(MODEL_EDIT_CREATIVE, {
    prompt,
    image_urls: urls.slice(0, 3),
    resolution: '2k',
    num_images: 1,
    output_format: 'jpeg',
  });
  return pollFalJob(submitted, maxPollMs);
}

/**
 * Image editing via Black Forest Labs' FLUX.2 [pro] — the "Studio Pro"
 * preset. Confirmed via its OpenAPI spec: `image_urls` + `image_size`
 * (accepts 'auto' here, unlike its generate sibling).
 */
export async function editFluxImage({ prompt, imageUrls }) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  if (!urls.length || !urls[0]) throw new Error('editFluxImage requires at least one source image URL.');
  const submitted = await submitFalJob(MODEL_EDIT_STUDIO, {
    prompt,
    image_urls: urls,
    image_size: 'auto',
    output_format: 'png',
  });
  return pollFalJob(submitted);
}

// ── Sound (Create Music, Text to Speech, Sound Effects) ────────────────
//
// Confirmed directly against fal.ai's own live OpenAPI specs before writing
// this (not guessed), same as every model above:
//   - Model IDs: 'fal-ai/minimax-music/v1.5' (text-to-music, "Standard"),
//     'fal-ai/elevenlabs/music' (text-to-music, "Premium Quality"),
//     'fal-ai/elevenlabs/tts/eleven-v3' (text-to-speech),
//     'fal-ai/elevenlabs/sound-effects/v2' (text-to-sound-effect).
//   - MiniMax Music v1.5 pricing confirmed on its model page: $0.03/
//     generation. Its input schema genuinely requires BOTH `prompt` (the
//     actual lyrics, 10-600 chars, supports [verse]/[chorus]/etc section
//     tags) AND `lyrics_prompt` (a separate style/genre-control field,
//     10-3000 chars, confusingly named) — there is no single free-text box
//     for this model, unlike ElevenLabs Music below. See
//     js/components/SoundStudio.js for how the UI splits these two fields.
//   - ElevenLabs Music pricing confirmed on its model page: $0.60 per
//     output-audio-minute, rounded up to the nearest minute. Its
//     `music_length_ms` field has NO fixed default (confirmed via its
//     parameter description: "if not provided, the model will choose a
//     length based on the prompt") — so startElevenLabsMusic() always
//     sends a fixed 60000 (60s = 1 billed minute) explicitly, making the
//     real cost per generation a known $0.60 rather than an unpredictable
//     model-chosen length. api/_lib/credits.js's createMusicPremium (30
//     credits) is priced against exactly this fixed duration.
//   - ElevenLabs TTS (Eleven v3) pricing confirmed on its model page: $0.10
//     per 1,000 characters. Default voice is "Rachel"; other confirmed
//     presets include Aria, Roger, Sarah, Laura, Charlie, George, Callum,
//     River, Liam, Charlotte, Alice, Matilda, Will, Jessica, Eric, Chris,
//     Brian, Daniel, Lily, Bill.
//   - ElevenLabs Sound Effects v2 pricing confirmed on its model page:
//     $0.002/second. `duration_seconds` accepts 0.5-22s; the model
//     auto-determines a length if omitted.
//   - All four return `{ audio: { url, content_type, file_name, file_size } }`
//     (a single File object, NOT an `images` array) — see pollFalAudioJob()
//     below, a sibling of pollFalJob() that reads `audio` instead of
//     `images`.
const MODEL_MUSIC_STANDARD = 'fal-ai/minimax-music/v1.5';
const MODEL_MUSIC_PREMIUM = 'fal-ai/elevenlabs/music';
const MODEL_TTS = 'fal-ai/elevenlabs/tts/eleven-v3';
const MODEL_SOUND_EFFECTS = 'fal-ai/elevenlabs/sound-effects/v2';

// ElevenLabs Music has no fixed default length (see comment above) — this
// fixed 60s is what api/_lib/credits.js's createMusicPremium price is built
// on. Changing this value without re-deriving that price would silently
// break the pricing math.
const ELEVENLABS_MUSIC_LENGTH_MS = 60000;

// Sibling of pollFalJob() (above) for the four audio models, which return a
// single `{ audio: {...} }` File object rather than an `images` array.
async function pollFalAudioJob({ statusUrl, responseUrl }, maxPollMs = MAX_POLL_MS) {
  assertNotDryHandle({ statusUrl });
  const headers = authHeaders();
  const deadline = Date.now() + maxPollMs;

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
      if (!result.audio?.url) {
        throw new Error(`fal.ai returned no audio output: ${resultText.slice(0, 300)}`);
      }
      return result.audio;
    }

    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));
  }

  throw new Error(`fal.ai generation timed out after ${maxPollMs / 1000}s.`);
}

// ── Create Music: submit-then-poll ─────────────────────────────────────
// Music is the one Sound tool that can't finish inside a single request:
// measured against the live models, MiniMax Music v1.5 takes ~89s and
// ElevenLabs Music ~14s, versus a 22s poll budget and a 30s function limit.
// So these two only SUBMIT and return the queue handle ({ requestId,
// statusUrl, responseUrl, cancelUrl }); api/sound.js stores it server-side on
// the generation row and api/sound-status.js checks it later via
// checkFalAudioJob() — see api/_lib/soundJobs.js.

/**
 * Submits a "Standard" Create Music job (MiniMax Music v1.5). Requires real
 * lyrics (`prompt`) separately from a style/genre description
 * (`lyrics_prompt`) — see the file-header comment above for why these can't
 * be collapsed into one field. Returns the queue handle immediately.
 */
export async function startMiniMaxMusic({ lyrics, style }) {
  if (!lyrics || !style) {
    throw new Error('startMiniMaxMusic requires both lyrics and a style description.');
  }
  return submitFalJob(MODEL_MUSIC_STANDARD, {
    prompt: lyrics,
    lyrics_prompt: style,
  });
}

/**
 * Submits a "Premium Quality" Create Music job (ElevenLabs Music). Always
 * requests a fixed ELEVENLABS_MUSIC_LENGTH_MS (60s) clip — see that
 * constant's comment for why. Returns the queue handle immediately.
 */
export async function startElevenLabsMusic({ prompt, instrumental = false }) {
  return submitFalJob(MODEL_MUSIC_PREMIUM, {
    prompt,
    music_length_ms: ELEVENLABS_MUSIC_LENGTH_MS,
    force_instrumental: !!instrumental,
  });
}

/**
 * One non-blocking look at a submitted audio job. Never throws — returns:
 *   { state: 'pending', stage: 'queued' | 'composing' }
 *   { state: 'completed', audio: { url, content_type, ... } }
 *   { state: 'failed', error }   — the job itself failed (or the provider
 *                                   rejected the handle); safe to refund
 *   { state: 'unknown' }         — a network blip / provider 5xx / 429: says
 *                                   nothing about the job, so callers must
 *                                   NOT treat it as a failure (refunding on a
 *                                   transient blip would give away a song
 *                                   that then finishes anyway)
 */
export async function checkFalAudioJob({ statusUrl, responseUrl }) {
  if (isDryHandle({ statusUrl })) return { state: 'completed', audio: { url: 'https://dry-run.invalid/mock-audio.mp3', content_type: 'audio/mpeg' } };
  const headers = authHeaders();

  let statusRes, status;
  try {
    statusRes = await fetch(statusUrl, { headers, signal: AbortSignal.timeout(10000) });
    status = await statusRes.json().catch(() => null);
  } catch {
    return { state: 'unknown' };
  }
  if (!statusRes.ok) {
    if (statusRes.status >= 500 || statusRes.status === 429) return { state: 'unknown' };
    const msg = extractFalErrorMessage(status?.detail) || extractFalErrorMessage(status?.error);
    return { state: 'failed', error: new Error(msg || `fal.ai status check failed with HTTP ${statusRes.status}`) };
  }
  if (status?.error || status?.error_type) {
    return { state: 'failed', error: new Error(extractFalErrorMessage(status.error) || `fal.ai job failed (${status.error_type})`) };
  }
  if (status?.status !== 'COMPLETED') {
    return { state: 'pending', stage: status?.status === 'IN_QUEUE' ? 'queued' : 'composing' };
  }

  let resultRes, result;
  try {
    resultRes = await fetch(responseUrl, { headers, signal: AbortSignal.timeout(15000) });
    result = await resultRes.json().catch(() => null);
  } catch {
    return { state: 'unknown' };
  }
  if (!resultRes.ok) {
    if (resultRes.status >= 500 || resultRes.status === 429) return { state: 'unknown' };
    const msg = extractFalErrorMessage(result?.detail) || extractFalErrorMessage(result?.error);
    return { state: 'failed', error: new Error(msg || `fal.ai result fetch failed with HTTP ${resultRes.status}`) };
  }
  if (result?.error || result?.error_type) {
    return { state: 'failed', error: new Error(extractFalErrorMessage(result.error) || `fal.ai generation failed (${result.error_type})`) };
  }
  if (!result?.audio?.url) {
    return { state: 'failed', error: new Error('fal.ai returned no audio output') };
  }
  return { state: 'completed', audio: result.audio };
}

/** Best-effort cancel of a queued/running job (a no-op if it already finished). Never throws. */
export async function cancelFalJob(cancelUrl) {
  if (!cancelUrl || isFalDryRun()) return;
  try {
    await fetch(cancelUrl, { method: 'PUT', headers: authHeaders(), signal: AbortSignal.timeout(8000) });
  } catch {}
}

/**
 * Text-to-speech via ElevenLabs Eleven v3. `text` is expected to already be
 * capped by the caller (api/sound-tools.js caps at 500 chars — see
 * api/_lib/credits.js's textToSpeech comment for why that cap exists).
 * Returns `{ url, content_type, file_name, file_size }`.
 */
export async function generateElevenLabsTTS({ text, voice = 'Rachel' }) {
  const submitted = await submitFalJob(MODEL_TTS, {
    text,
    voice,
  });
  return pollFalAudioJob(submitted);
}

/**
 * Text-to-sound-effect via ElevenLabs Sound Effects v2. `durationSeconds` is
 * expected to already be capped by the caller (api/sound-tools.js caps at
 * 10s — see api/_lib/credits.js's soundEffects comment for why); clamped
 * again here defensively against the model's real 0.5-22s range.
 * Returns `{ url, content_type, file_name, file_size }`.
 */
export async function generateElevenLabsSoundEffects({ text, durationSeconds }) {
  const submitted = await submitFalJob(MODEL_SOUND_EFFECTS, {
    text,
    ...(durationSeconds ? { duration_seconds: Math.min(Math.max(Number(durationSeconds), 0.5), 22) } : {}),
  });
  return pollFalAudioJob(submitted);
}

// ── Video (Text to Video) ───────────────────────────────────────────────
//
// Endpoints, input schemas and prices are in api/_lib/credits.js's
// VIDEO_MODELS (single config map). Every video model returns
// `{ video: { url, ... } }`, as does the ffmpeg merge endpoint below. Like
// music, a clip can't finish inside one request, so these only SUBMIT and
// return a queue handle; api/_lib/videoJobs.js stores it on the generation row
// and checks it later with checkFalVideoJob(). Under FAL_DRY_RUN=1 (see the
// block near submitFalJob) none of this touches the network.
const MODEL_MERGE_AUDIO_VIDEO = 'fal-ai/ffmpeg-api/merge-audio-video'; // $0.0002 per output second

/** Submits a text-to-video job for `endpoint` with an already-built `input` body. */
export async function startVideoJob(endpoint, input) {
  return submitFalJob(endpoint, input);
}

/** Submits a Sound Effects clip (ElevenLabs Sound Effects v2) without waiting for it. */
export async function startSoundEffectsJob({ text, durationSeconds }) {
  return submitFalJob(MODEL_SOUND_EFFECTS, {
    text,
    ...(durationSeconds ? { duration_seconds: Math.min(Math.max(Number(durationSeconds), 0.5), 22) } : {}),
  });
}

/** Submits an ffmpeg merge of a (silent) video and an audio track. */
export async function startMergeAudioVideo({ videoUrl, audioUrl }) {
  return submitFalJob(MODEL_MERGE_AUDIO_VIDEO, { video_url: videoUrl, audio_url: audioUrl });
}

/**
 * One non-blocking look at a submitted video-output job (a text-to-video job
 * or a merge). Same contract as checkFalAudioJob(): 'pending' | 'completed'
 * (with `video`) | 'failed' (safe to refund) | 'unknown' (transient — never a
 * reason to fail or refund).
 */
export async function checkFalVideoJob({ statusUrl, responseUrl }) {
  if (isDryHandle({ statusUrl })) return { state: 'completed', video: { url: 'https://dry-run.invalid/mock-video.mp4', content_type: 'video/mp4' } };
  const headers = authHeaders();

  let statusRes, status;
  try {
    statusRes = await fetch(statusUrl, { headers, signal: AbortSignal.timeout(10000) });
    status = await statusRes.json().catch(() => null);
  } catch {
    return { state: 'unknown' };
  }
  if (!statusRes.ok) {
    if (statusRes.status >= 500 || statusRes.status === 429) return { state: 'unknown' };
    const msg = extractFalErrorMessage(status?.detail) || extractFalErrorMessage(status?.error);
    return { state: 'failed', error: new Error(msg || `fal.ai status check failed with HTTP ${statusRes.status}`) };
  }
  if (status?.error || status?.error_type) {
    return { state: 'failed', error: new Error(extractFalErrorMessage(status.error) || `fal.ai job failed (${status.error_type})`) };
  }
  if (status?.status !== 'COMPLETED') {
    return { state: 'pending', stage: status?.status === 'IN_QUEUE' ? 'queued' : 'rendering' };
  }

  let resultRes, result;
  try {
    resultRes = await fetch(responseUrl, { headers, signal: AbortSignal.timeout(15000) });
    result = await resultRes.json().catch(() => null);
  } catch {
    return { state: 'unknown' };
  }
  if (!resultRes.ok) {
    if (resultRes.status >= 500 || resultRes.status === 429) return { state: 'unknown' };
    const msg = extractFalErrorMessage(result?.detail) || extractFalErrorMessage(result?.error);
    return { state: 'failed', error: new Error(msg || `fal.ai result fetch failed with HTTP ${resultRes.status}`) };
  }
  if (result?.error || result?.error_type) {
    return { state: 'failed', error: new Error(extractFalErrorMessage(result.error) || `fal.ai generation failed (${result.error_type})`) };
  }
  if (!result?.video?.url) {
    return { state: 'failed', error: new Error('fal.ai returned no video output') };
  }
  return { state: 'completed', video: result.video };
}
