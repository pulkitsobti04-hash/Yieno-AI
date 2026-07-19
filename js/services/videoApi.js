/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/videoApi.js — real video/image generation via yieno-ai-api.
// NOTE: API_BASE below intentionally still points at the *existing* live
// Railway hostname (novamorph-api-production...) — renaming the Railway
// service (and/or attaching a custom domain) is a manual step on Railway's
// dashboard. Update this constant only after that's done and you have the
// real new hostname; changing it preemptively will break every request.
// Never calls fal.ai directly from the browser; the API key lives only
// on the backend. This module only talks to our own /api/* endpoints.

const API_BASE = 'https://novamorph-api-production.up.railway.app';

const ANON_ID_KEY = 'nm_anon_id';
const POLL_INTERVAL_MS = 4000;
const POLL_TIMEOUT_MS = 3 * 60 * 1000; // ~3 minutes

// A stable per-browser identity so credits/daily caps can be enforced
// server-side without requiring a real account yet.
export function getAnonId() {
  let id = localStorage.getItem(ANON_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ANON_ID_KEY, id);
  }
  return id;
}

// A hobby-tier host (Railway) can take a while to wake from sleep — without
// a timeout, a cold-starting or unreachable server leaves any caller (e.g.
// the credits pill) hanging forever with no fallback ever kicking in.
async function apiFetch(path, { timeoutMs = 10000, ...options } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Anon-Id': getAnonId(),
        ...options.headers,
      },
    });
  } catch (err) {
    throw {
      error: err.name === 'AbortError'
        ? 'The server is taking too long to respond. Try again shortly.'
        : 'Could not reach the generation server. Check your connection and try again.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}

export async function fetchCredits() {
  return apiFetch('/api/credits');
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Submits a prompt for real video generation and polls until it
 * completes, fails, or times out.
 *
 * @param {string} prompt
 * @param {{ aspectRatio?: string, duration?: 5|10 }} opts
 * @param {{ onProgress?: (pct:number) => void }} callbacks
 * @returns {Promise<{ videoUrl: string, creditsRemaining: number }>}
 */
export async function generateVideo(prompt, opts = {}, { onProgress } = {}) {
  const body = {
    prompt,
    aspect_ratio: opts.aspectRatio || '16:9',
    duration: opts.duration === 10 ? 10 : 5,
  };

  const submitted = await apiFetch('/api/generate/video', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const jobId = submitted.job_id;
  const creditsRemaining = submitted.credits_remaining;
  const isFreeVideo = submitted.is_free_video;
  const freeVideosRemaining = submitted.free_videos_remaining;
  onProgress?.(2);

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);

    let status;
    try {
      status = await apiFetch(`/api/jobs/${jobId}`);
    } catch {
      continue; // network blip mid-poll — keep trying until the deadline
    }

    if (status.status === 'complete') {
      onProgress?.(100);
      return { videoUrl: status.video_url, creditsRemaining, isFreeVideo, freeVideosRemaining };
    }
    if (status.status === 'failed') {
      throw { error: status.error || 'Generation failed. Your credit was refunded.' };
    }
    if (typeof status.progress === 'number') onProgress?.(Math.max(2, status.progress));
  }

  throw { error: 'Generation is taking longer than expected. Check My Projects shortly, or try again.' };
}

/**
 * Submits a prompt for real image generation. Images resolve
 * synchronously (no polling needed).
 * @returns {Promise<{ imageUrl: string, creditsRemaining: number }>}
 */
export async function generateImage(prompt, opts = {}) {
  const data = await apiFetch('/api/generate/image', {
    method: 'POST',
    body: JSON.stringify({ prompt, aspect_ratio: opts.aspectRatio || '16:9' }),
  });
  return { imageUrl: data.image_url, creditsRemaining: data.credits_remaining };
}
