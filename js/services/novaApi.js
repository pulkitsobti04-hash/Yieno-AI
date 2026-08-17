/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/novaApi.js — Cloudflare Workers AI image + Groq chat, via our
// own same-origin /api/* Vercel functions. Never calls Cloudflare/Groq
// directly from the browser. Both require a real signed-in Supabase user —
// there's no anonymous path, so every call attaches the current session's
// access token as a Bearer header.
import { getAccessToken } from './supabaseClient.js';

async function apiFetch(path, options = {}) {
  const token = await getAccessToken();
  if (!token) {
    throw { error: 'Sign in to continue.', needsAuth: true };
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
    throw { error: 'Could not reach the generation server. Check your connection and try again.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { ...data, status: res.status };
  return data;
}

/**
 * Generates an image via /api/image (Kie.ai Flux 2 Pro / Cloudflare fallback).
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
    }),
  });
  return { imageUrl: data.imageUrl, credits_deducted: data.credits_deducted, near_capacity: data.near_capacity };
}

export async function transformImage(tool, imageB64, prompt = '', options = {}) {
  const data = await apiFetch('/api/image-tools', {
    method: 'POST',
    body: JSON.stringify({ tool, imageB64, prompt, strength: options?.strength }),
  });
  // usedFallback: true means the source image couldn't be edited (Cloudflare
  // img2img/inpainting failed) and this is a fresh text-to-image render
  // instead — the subject was NOT preserved. Callers must tell the user,
  // not present it as if their photo had been edited. fallbackReason is the
  // actual Cloudflare HTTP status/error text, for diagnosing why.
  return { imageUrl: data.imageUrl, usedFallback: !!data.usedFallback, fallbackReason: data.fallbackReason || null };
}

/**
 * Submits a video generation job via /api/video. Stubbed on the server
 * (api/video.js returns 503 'not_available') until fal.ai/Kling billing is
 * funded — this function is the drop-in call site VideoStudio.js already
 * uses, so activating video later is a backend change only, not a frontend
 * rewrite.
 * @returns {Promise<{ videoUrl: string }>}
 */
export async function generateVideo(prompt, { aspectRatio, duration } = {}) {
  const data = await apiFetch('/api/video', {
    method: 'POST',
    body: JSON.stringify({ prompt, aspectRatio, duration }),
  });
  return { videoUrl: data.videoUrl };
}

/**
 * Polls a video job's status via /api/video-status. Stubbed on the server
 * the same way as generateVideo() above — kept here so the real poll loop
 * (once video is live) is a drop-in, not a new code path.
 * @returns {Promise<{ status: string, videoUrl?: string }>}
 */
export async function getVideoStatus(jobId) {
  const data = await apiFetch(`/api/video-status?id=${encodeURIComponent(jobId)}`, { method: 'GET' });
  return data;
}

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
