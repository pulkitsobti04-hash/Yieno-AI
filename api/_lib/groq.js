/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/groq.js — chat completions via Groq's OpenAI-compatible API.
// Model list confirmed via console.groq.com/docs/models at build time.
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Cheapest/fastest current general-purpose chat model per Groq's pricing.
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b';

const SYSTEM_PROMPT = `You are the Yieno AI assistant. You help users get the
most out of Yieno AI's creation studio (video, image, voice, automation)
and help them write better generation prompts. Keep answers concise and
practical. If asked about anything unrelated to Yieno AI or AI content
creation, politely redirect to what you can help with.`;

/**
 * Streams a Groq chat completion. Calls onChunk(text) for each token chunk
 * as it arrives; resolves when the stream ends.
 */
export async function streamChat(messages, onChunk) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('Groq is not configured (GROQ_API_KEY missing)');

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      max_tokens: 1024,
      stream: true,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok || !res.body) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody.error?.message || `Groq chat API error ${res.status}`);
    err.status = res.status;
    throw err;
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
        const token = parsed.choices?.[0]?.delta?.content;
        if (token) onChunk(token);
      } catch {
        // Ignore malformed keep-alive chunks.
      }
    }
  }
}
