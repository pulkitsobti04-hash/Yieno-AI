/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// js/services/novaApi.js — Gemini image/video + Groq chat, via our own
// same-origin /api/* Vercel functions. Never calls Google/Groq directly
// from the browser. Reuses the same anonymous identity as videoApi.js
// (novamorph-api) so both backends recognize the same visitor.
import { getAnonId } from './videoApi.js';

const POLL_INTERVAL_MS = 4000;
const POLL_TIMEOUT_MS = 3 * 60 * 1000; // ~3 minutes

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function apiFetch(path, options = {}) {
  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Anon-Id': getAnonId(),
        ...options.headers,
      },
    });
  } catch (err) {
    throw { error: 'Could not reach the generation server. Check your connection and try again.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}

/**
 * Generates an image via /api/image. Resolves synchronously (no polling).
 * @returns {Promise<{ imageUrl: string }>}
 */
export async function generateImage(prompt) {
  const data = await apiFetch('/api/image', {
    method: 'POST',
    body: JSON.stringify({ prompt }),
  });
  return { imageUrl: data.imageUrl };
}

/**
 * Submits a prompt for Veo video generation and polls until it completes,
 * fails, or times out.
 * @param {(status: string) => void} onStatus called with a human-readable status string
 * @returns {Promise<{ videoUrl: string }>}
 */
export async function generateVideo(prompt, { onStatus } = {}) {
  const submitted = await apiFetch('/api/video', {
    method: 'POST',
    body: JSON.stringify({ prompt }),
  });
  const jobId = submitted.job_id;
  onStatus?.('Generating… ~30-60s');

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);

    let status;
    try {
      status = await apiFetch(`/api/video-status?id=${encodeURIComponent(jobId)}`);
    } catch {
      continue; // network blip mid-poll — keep trying until the deadline
    }

    if (status.status === 'done') {
      onStatus?.('Done');
      return { videoUrl: status.videoUrl };
    }
    if (status.status === 'error') {
      throw { error: status.message || 'Generation failed. Your credit was refunded.' };
    }
    onStatus?.('Generating… still working');
  }

  throw { error: 'Generation is taking longer than expected. Please try again.' };
}

/**
 * Streams a chat response from /api/chat.
 * @param {{role:'user'|'assistant', content:string}[]} messages
 * @param {(token: string) => void} onToken called for each streamed token
 * @param {AbortSignal} [signal]
 */
export async function streamChat(messages, onToken, signal) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Anon-Id': getAnonId(),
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
