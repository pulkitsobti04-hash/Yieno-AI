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
 * Joins the video-launch email waitlist via /api/notify-video. No account
 * required for this one — it's a zero-friction capture, not a gated action.
 */
export async function notifyVideoWaitlist(email) {
  const res = await fetch('/api/notify-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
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
