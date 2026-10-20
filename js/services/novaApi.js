/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/novaApi.js — AI generation & Groq chat, via our own
// same-origin /api/* Vercel functions (this file never talks to a
// third-party AI provider directly — that's entirely server-side, so
// switching providers never requires a frontend change here). Both require
// a real signed-in Supabase user — every call attaches the current
// session's access token as a Bearer header.
import { getAccessToken } from './supabaseClient.js';

async function apiFetch(path, options = {}) {
  const token = await getAccessToken();
  if (!token) {
    const authErr = new Error('Sign in to continue.');
    authErr.needsAuth = true;
    authErr.error = 'Sign in to continue.';
    authErr.status = 401;
    throw authErr;
  }

  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch (err) {
    const netErr = new Error('Could not reach the generation server. Check your connection and try again.');
    netErr.status = 0;
    netErr.error = netErr.message;
    throw netErr;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    let errorMsg = data?.error || data?.message || data?.detail;
    if (typeof errorMsg === 'object' && errorMsg !== null) {
      if (Array.isArray(errorMsg)) {
        errorMsg = errorMsg.map(x => (typeof x === 'object' ? x.msg || x.message || JSON.stringify(x) : String(x))).join('; ');
      } else if (typeof errorMsg.message === 'string') {
        errorMsg = errorMsg.message;
      } else if (typeof errorMsg.error === 'string') {
        errorMsg = errorMsg.error;
      } else {
        try { errorMsg = JSON.stringify(errorMsg); } catch { errorMsg = 'Request failed'; }
      }
    }
    const finalMsg = errorMsg || (res.status === 429 ? 'Too many requests. Please try again shortly.' : `Server error (${res.status})`);
    const err = new Error(finalMsg);
    err.status = res.status;
    err.error = finalMsg;
    err.data = data;
    if (res.status === 401 || data?.needsAuth) err.needsAuth = true;
    throw err;
  }
  return data;
}

/**
 * Real, currently-configured credit cost per Create Image quality tier —
 * fetched from the server (which reads the same CREDIT_COSTS table
 * deductCredits() charges against) so the tier selector's displayed prices
 * can never drift from what's actually charged. Unauthenticated (it's
 * pricing, not user data), so it works even before sign-in resolves.
 * @returns {Promise<Record<string, number>>} e.g. { standard: 1, premium: 4, sharp: 6, creative: 1 }
 */
export async function getImageQualityPricing() {
  return (await getImageGenerationConfig()).pricing;
}

/**
 * Prices per quality tier AND the resolution rules the server enforces (which resolutions exist,
 * what each adds to the price, which models honour one). The 2K / 4K buttons read this, so the
 * total shown on Generate is the total the server charges.
 * @returns {Promise<{ pricing: Record<string, number>, resolution: { tiers: string[], extra: Record<string, number>, supportedQualities: string[] } | null }>}
 */
export async function getImageGenerationConfig() {
  const res = await fetch('/api/image');
  if (!res.ok) throw new Error(`Could not load pricing (${res.status})`);
  const data = await res.json();
  return { pricing: data.pricing || {}, resolution: data.resolution || null };
}

/**
 * Generates an image via /api/image.
 * @returns {Promise<{ imageUrl: string, credits_deducted?: number }>}
 */
export async function generateImage(prompt, options = {}) {
  const data = await apiFetch('/api/image', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      aspect_ratio: options?.aspectRatio || options?.aspect_ratio || '1:1',
      style: options?.style || 'Photo',
      resolution: options?.resolution || '1K',
      quality: options?.quality || 'standard',
    }),
  });
  return { imageUrl: data.imageUrl, credits_deducted: data.credits_deducted, near_capacity: data.near_capacity };
}

/**
 * Whether an image URL can be used as a "Refine this image" source: only files
 * in our own generations storage (what Create Image and every edit tool save
 * results to) — api/image-tools.js re-checks that the file is also in the
 * caller's OWN folder. A result that fell back to a provider URL (a rare
 * upload failure) is not refinable.
 */
export function isRefinableImageUrl(url) {
  return typeof url === 'string' && url.includes('/storage/v1/object/public/generations/');
}

/**
 * Runs an edit tool. The source is normally a base64 image (`imageB64`, from an
 * upload or preset); pass `options.sourceImageUrl` instead to refine an image
 * that's already in the user's storage — the server uses that URL directly, so
 * nothing is re-uploaded or downscaled.
 */
export async function transformImage(tool, imageB64, prompt = '', options = {}) {
  const sourceImageUrl = options?.sourceImageUrl || undefined;
  const data = await apiFetch('/api/image-tools', {
    method: 'POST',
    body: JSON.stringify({
      tool,
      imageB64: sourceImageUrl ? undefined : imageB64,
      sourceImageUrl,
      prompt,
      strength: options?.strength,
      quality: options?.quality || 'standard',
    }),
  });
  return { imageUrl: data.imageUrl, usedFallback: !!data.usedFallback, fallbackReason: data.fallbackReason || null };
}

/**
 * Real, currently-configured credit cost per quality tier for a given edit
 * tool (Change Background, Upscale, Expand, Edit Image, Face Swap, Image
 * Variations) — same real-pricing pattern as getImageQualityPricing().
 * @returns {Promise<Record<string, number>>}
 */
export async function getEditQualityPricing(tool) {
  const res = await fetch(`/api/image-tools?tool=${encodeURIComponent(tool)}`);
  if (!res.ok) throw new Error(`Could not load pricing (${res.status})`);
  const data = await res.json();
  return data.pricing || {};
}

/**
 * Real, currently-configured credit cost per Create Music quality tier —
 * same real-pricing pattern as getImageQualityPricing().
 * @returns {Promise<Record<string, number>>} e.g. { standard: 2, premium: 30 }
 */
export async function getSoundQualityPricing() {
  const res = await fetch('/api/sound');
  if (!res.ok) throw new Error(`Could not load pricing (${res.status})`);
  const data = await res.json();
  return data.pricing || {};
}

/**
 * Step 1 of Create Music: submits a job via /api/sound and returns as soon as
 * it's queued (a song takes 15s–2min, longer than one request can wait — see
 * api/sound.js). Standard needs `lyrics` + `style` (two real, separate
 * required fields — see api/_lib/falai.js); Premium Quality needs one
 * free-text `prompt` + optional `instrumental` toggle. Only send the fields
 * the selected tier actually uses. Credits are deducted here.
 * @returns {Promise<{ generationId: string, credits_deducted?: number }>}
 */
export async function submitMusic(options = {}) {
  const data = await apiFetch('/api/sound', {
    method: 'POST',
    body: JSON.stringify({
      quality: options?.quality || 'standard',
      lyrics: options?.lyrics,
      style: options?.style,
      prompt: options?.prompt,
      instrumental: !!options?.instrumental,
    }),
  });
  return { generationId: data.generationId, credits_deducted: data.credits_deducted };
}

// Client-side wait limit for one Create Music job. The server enforces its own
// 15-minute cutoff (api/_lib/soundJobs.js STALE_MS) and refunds anything still
// unfinished then — so giving up here at 10 minutes never strands credits.
export const MUSIC_POLL_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Step 2 of Create Music: polls /api/sound-status until the job finishes.
 * Resolves `{ audioUrl }` on success, or `null` if `shouldContinue()` turned
 * false (the caller stopped watching). Rejects with:
 *   - `{ jobFailed: true, error }`  the job failed; credits already refunded
 *   - `{ timedOut: true, error }`   gave up waiting; the server keeps going
 *   - the raw apiFetch error (needsAuth / 404 / repeated network failure)
 * A few consecutive network blips are tolerated — a blip says nothing about
 * the job, which the server owns.
 * @param {string} generationId
 * @param {{ onStage?: (stage: string) => void, shouldContinue?: () => boolean, timeoutMs?: number }} [opts]
 */
export async function pollMusic(generationId, { onStage, shouldContinue = () => true, timeoutMs = MUSIC_POLL_TIMEOUT_MS } = {}) {
  const started = Date.now();
  let consecutiveErrors = 0;

  while (shouldContinue()) {
    if (Date.now() - started > timeoutMs) {
      throw { timedOut: true, error: "This is taking longer than usual. Your track keeps generating — reopen this page in a few minutes to pick it up. If it fails, your stars are refunded automatically." };
    }
    try {
      const s = await apiFetch(`/api/sound-status?generationId=${encodeURIComponent(generationId)}`, { method: 'GET' });
      consecutiveErrors = 0;
      if (s.status === 'complete' && s.audioUrl) return { audioUrl: s.audioUrl };
      if (s.status === 'failed') {
        throw { jobFailed: true, error: s.error || 'Music generation failed. Your stars have been refunded.' };
      }
      onStage?.(s.stage);
    } catch (err) {
      if (err?.jobFailed) throw err;
      if (err?.needsAuth || err?.status === 401 || err?.status === 400 || err?.status === 404) throw err;
      if (++consecutiveErrors >= 6) throw err;
    }
    // Poll every 3s for the first minute, then ease off to 5s.
    await new Promise(r => setTimeout(r, Date.now() - started < 60_000 ? 3000 : 5000));
  }
  return null;
}

/**
 * Real, currently-configured credit cost for a Sound tool (Text to Speech,
 * Sound Effects) — each has exactly one price (no tier selector), but the
 * response shape matches getEditQualityPricing()'s for consistency.
 * @returns {Promise<Record<string, number>>} e.g. { standard: 2 }
 */
export async function getSoundToolPricing(tool) {
  const res = await fetch(`/api/sound-tools?tool=${encodeURIComponent(tool)}`);
  if (!res.ok) throw new Error(`Could not load pricing (${res.status})`);
  const data = await res.json();
  // Text to Speech is priced per character: the server also sends its stars-per-1,000-characters rate.
  return { ...(data.pricing || {}), ...(typeof data.perThousandChars === 'number' ? { perThousandChars: data.perThousandChars } : {}) };
}

/**
 * Generates spoken audio via /api/sound-tools (tool: 'textToSpeech').
 * @returns {Promise<{ audioUrl: string, credits_deducted?: number }>}
 */
export async function generateSpeech(text, voice = 'Rachel') {
  const data = await apiFetch('/api/sound-tools', {
    method: 'POST',
    body: JSON.stringify({ tool: 'textToSpeech', text, voice }),
  });
  return { audioUrl: data.audioUrl, credits_deducted: data.credits_deducted };
}

/**
 * Generates a sound effect clip via /api/sound-tools (tool: 'soundEffects').
 * @returns {Promise<{ audioUrl: string, credits_deducted?: number }>}
 */
export async function generateSoundEffect(text, durationSeconds = 10) {
  const data = await apiFetch('/api/sound-tools', {
    method: 'POST',
    body: JSON.stringify({ tool: 'soundEffects', text, durationSeconds }),
  });
  return { audioUrl: data.audioUrl, credits_deducted: data.credits_deducted };
}

/**
 * Real, currently-configured Text to Video price table (per model, with and
 * without audio) — same real-pricing pattern as getImageQualityPricing(). The
 * shared cache lives in js/services/videoPricing.js; this is the plain fetch.
 * @returns {Promise<{ models: object[], soundCredits: object, musicEnabled: boolean }>}
 */
export async function getVideoPricing() {
  const res = await fetch('/api/video');
  if (!res.ok) throw new Error(`Could not load pricing (${res.status})`);
  return res.json();
}

// Client-side wait limit for one video job. The server enforces its own
// 20-minute cutoff (api/_lib/videoJobs.js STALE_MS) and refunds anything still
// unfinished then — so giving up here at 15 minutes never strands credits.
export const VIDEO_POLL_TIMEOUT_MS = 15 * 60 * 1000;

/**
 * Text to Video / Image to Video, both steps. Submits a job via /api/video (credits are
 * deducted there), then polls /api/video-status until it finishes.
 *
 * Resolves `{ videoUrl, audio, muted, audioError?, credits_deducted }`:
 *   audio  'none' | 'included' | 'added' | 'failed'
 *   muted  true → the user chose "Without audio" on a model whose audio can't
 *          be switched off; play it muted (the file still has the track)
 *   audioError  set when the sound step failed but the silent video was
 *          delivered (sound credits already refunded)
 * Rejects with:
 *   - `{ jobFailed: true, error }`  the job failed; credits already refunded
 *   - `{ timedOut: true, error }`   gave up waiting; the server keeps going
 *   - the raw apiFetch error (needsAuth / 402 / 429 / network)
 * Resolves `null` if `shouldContinue()` turned false.
 * @param {{ mode?: 'text'|'image', prompt: string, model: string, aspectRatio?: string, duration?: number, resolution?: string|null,
 *   imageUrl?: string, withAudio?: boolean, soundPrompt?: string, onStage?: (stage: string) => void, shouldContinue?: () => boolean, timeoutMs?: number }} opts
 */
export async function generateVideo(opts = {}) {
  const {
    mode = 'text', prompt = '', model, aspectRatio = '16:9', duration, resolution = null, imageUrl = null,
    withAudio = false, soundPrompt = '',
    onStage, shouldContinue = () => true, timeoutMs = VIDEO_POLL_TIMEOUT_MS,
  } = opts;
  return runVideoJob({
    mode, prompt, model, aspectRatio, duration, resolution, imageUrl,
    withAudio: !!withAudio, soundType: 'effects', soundPrompt,
  }, { onStage, shouldContinue, timeoutMs });
}

/**
 * Edit Video, Motion Sync, Lip Sync, Relight: starts the job with the uploaded files' URLs and waits for it
 * the same way as generateVideo. The server reads the real length of the clip and prices it from that.
 */
export async function generateVideoTool(opts = {}) {
  const { tool, prompt = '', videoUrl = null, imageUrl = null, audioUrl = null, referenceImageUrl = null, options = {},
    onStage, shouldContinue = () => true, timeoutMs = VIDEO_POLL_TIMEOUT_MS } = opts;
  return runVideoJob({ tool, prompt, videoUrl, imageUrl, audioUrl, referenceImageUrl, options }, { onStage, shouldContinue, timeoutMs });
}

/** Uploads the user's own video / audio / image file for a video tool straight to storage. */
export async function uploadVideoToolFile(file, kind) {
  return uploadOriginalFile(file, '/api/video', kind);
}

/** Asks the server what it really found in an uploaded file (length, size, shape) — used to show the true price before generating. */
export async function inspectVideoToolFile(kind, url) {
  return apiFetch('/api/video', { method: 'POST', body: JSON.stringify({ action: 'inspect', kind, url }) });
}

async function runVideoJob(body, { onStage, shouldContinue, timeoutMs }) {
  const init = await apiFetch('/api/video', { method: 'POST', body: JSON.stringify(body) });
  const generationId = init.generationId;
  if (!generationId) throw { error: 'Invalid response from the video service.' };

  const started = Date.now();
  let consecutiveErrors = 0;
  while (shouldContinue()) {
    if (Date.now() - started > timeoutMs) {
      throw { timedOut: true, error: 'This is taking longer than usual. Your video keeps generating — reopen this page in a few minutes to pick it up. If it fails, your stars are refunded automatically.' };
    }
    try {
      const s = await apiFetch(`/api/video-status?generationId=${encodeURIComponent(generationId)}`, { method: 'GET' });
      consecutiveErrors = 0;
      if (s.status === 'complete' && s.videoUrl) {
        return { videoUrl: s.videoUrl, audio: s.audio, muted: !!s.muted, audioError: s.audioError || null, credits_deducted: init.credits_deducted, seconds: s.seconds };
      }
      if (s.status === 'failed') {
        throw { jobFailed: true, error: s.error || 'Video generation failed. Your stars have been refunded.' };
      }
      onStage?.(s.stage);
    } catch (err) {
      if (err?.jobFailed) throw err;
      if (err?.needsAuth || err?.status === 401 || err?.status === 400 || err?.status === 404) throw err;
      if (++consecutiveErrors >= 6) throw err;
    }
    // Poll every 3s for the first two minutes, then ease off to 6s.
    await new Promise(r => setTimeout(r, Date.now() - started < 120_000 ? 3000 : 6000));
  }
  return null;
}

/**
 * Image to Video, step 0: puts a picture the user chose from their computer into
 * their own storage folder. Two requests: POST /api/video {action:'upload-url'} (checks the declared
 * type and size and returns a short-lived signed upload URL), then the file goes
 * straight to storage — a serverless function can't take a 10 MB body. The real
 * checks (true file type, pixel size, ownership) happen on the server when the
 * video is requested. Resolves `{ url }`, the file's public URL; that string is
 * what generateVideo({ imageUrl }) takes.
 * @param {File|Blob} file
 */
export async function uploadVideoInputImage(file) {
  return uploadOriginalImage(file, '/api/video');
}

/**
 * Edit Image: puts the user's ORIGINAL file (never shrunk or re-encoded) into their
 * own storage folder, same two-step flow as above via /api/image-tools. Resolves
 * `{ url }`, which transformImage() takes as `sourceImageUrl`.
 * @param {File|Blob} file
 */
export async function uploadEditSourceImage(file) {
  return uploadOriginalImage(file, '/api/image-tools');
}

async function uploadOriginalFile(file, endpoint, kind = 'image') {
  const init = await apiFetch(endpoint, {
    method: 'POST',
    body: JSON.stringify({ action: 'upload-url', kind, contentType: file.type, size: file.size }),
  });
  let put;
  try {
    put = await fetch(init.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: file });
  } catch {
    throw { error: 'The upload was interrupted. Check your connection and try again.' };
  }
  if (!put.ok) throw { error: `The ${kind === 'image' ? 'image' : kind === 'video' ? 'video' : 'audio file'} could not be uploaded. Please try again.` };
  return { url: init.publicUrl };
}
const uploadOriginalImage = (file, endpoint) => uploadOriginalFile(file, endpoint, 'image');

/**
 * Joins a "notify me" waitlist for a not-yet-live tool via /api/site (POST).
 * No account required — it's a zero-friction capture, not a gated action.
 * @param {string} email
 * @param {string} [tool] toolsConfig.js view id, e.g. 'video-frame'. Defaults
 * to 'video' to match the original video-only waitlist's existing rows.
 */
export async function notifyVideoWaitlist(email, tool = 'video') {
  const res = await fetch('/api/site', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, tool }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
}

/**
 * Streams a chat response from /api/chat.
 * @param {{role:'user'|'assistant', content:string}[]} messages
 * @param {(token: string) => void} onToken called for each streamed token
 * @param {AbortSignal} [signal]
 */
export async function streamChat(messages, onToken, signal) {
  const token = await getAccessToken();
  if (!token) {
    throw { error: 'Sign in to chat with the assistant.', needsAuth: true };
  }

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw { error: data.error || 'Chat is unavailable right now.' };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') return;
      try {
        const parsed = JSON.parse(payload);
        if (parsed.error) throw { error: parsed.error };
        if (parsed.token) onToken(parsed.token);
      } catch (e) {
        if (e?.error) throw e;
        // Ignore malformed keep-alive chunks.
      }
    }
  }
}
