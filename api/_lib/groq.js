/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/groq.js — chat completions via Groq's OpenAI-compatible API.
// Model list confirmed via console.groq.com/docs/models at build time.
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Groq retires models without notice — llama-3.3-70b-versatile started
// returning 404 model_not_found and every Groq feature (AI Chat, edit-prompt
// translation, Create Image enhancement) silently fell back for weeks. Every
// failure below is now logged (search Vercel logs for "[groq]"), and the model
// can be swapped without a deploy via the GROQ_CHAT_MODEL env var.
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'qwen/qwen3.8-27b';

function logGroqFailure(fn, reason, extra = {}) {
  console.error(`[groq] ${fn} failed (model ${CHAT_MODEL}): ${reason}`, Object.keys(extra).length ? extra : '');
}

async function logGroqHttpFailure(fn, res) {
  const body = await res.json().catch(() => null);
  logGroqFailure(fn, `HTTP ${res.status}`, { code: body?.error?.code, message: body?.error?.message });
}

const SYSTEM_PROMPT = `You are the friendly, expert Yieno AI assistant for the Yieno AI creative platform.
You help creators generate high-quality AI images, videos, voiceovers, and write great prompts.

Guidelines:
1. Speak in a clear, helpful, friendly, human tone.
2. NEVER output markdown tables (pipes |---|), pseudo-code, or confusing bracket templates (e.g. "[product name]"). Users find technical syntax and tables overwhelming.
3. When suggesting prompts, provide 2-3 complete, ready-to-copy prompt examples in simple quotes so users can immediately paste them into the generator.
4. Keep answers short, direct, and easy to read with simple bullet points and clean paragraphs.
5. Always be practical and focused on helping the user get their desired creative output quickly.`;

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
    logGroqFailure('streamChat', `HTTP ${res.status}`, { code: errBody.error?.code, message: errBody.error?.message });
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

/**
 * Expands a short user edit instruction (e.g. "change to red") into a rich visual prompt for diffusion.
 */
export async function expandEditPrompt(instruction, toolName) {
  const key = process.env.GROQ_API_KEY;
  if (!key || !instruction || !instruction.trim()) return instruction;

  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        max_tokens: 80,
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: `You are an expert AI visual prompt translator for image generation models.
The user is giving an image editing or background replacement command.
Your task: Convert their command into a rich, cinema-grade visual scene description of the final image.
- If the user specifies a subject or character (e.g. "Doctor Doom", "perfume bottle", "sneaker"), preserve and highlight that subject.
- Translate conversational phrases (e.g. "keep look of this image same but change background to red") into: "The subject isolated with sharp clarity, positioned against an intense crimson red background with dramatic red rim lighting and volumetric atmosphere, 8k resolution".
- Output ONLY the visual description string in 1 sentence. No quotes, no conversational text.`,
          },
          {
            role: 'user',
            content: `Tool: ${toolName}. User command: "${instruction}". Visual description:`,
          },
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text && text.length > 5) {
        return text.replace(/^["']|["']$/g, '');
      }
      logGroqFailure('expandEditPrompt', 'empty completion', { finish: data?.choices?.[0]?.finish_reason });
    } else {
      await logGroqHttpFailure('expandEditPrompt', res);
    }
  } catch (err) {
    logGroqFailure('expandEditPrompt', err?.name === 'TimeoutError' ? 'timeout' : (err?.message || err));
  }
  return instruction;
}

// ── Create Image prompt enhancement ─────────────────────────────────────
// Only the text the user asked for may appear in the image, and poster / menu
// / card style requests must come back balanced. Fal's image models take no
// negative prompt, so both rules are phrased positively.

// Used verbatim (a) as the fallback when Groq is unavailable or the prompt is
// too long to rewrite, so the guardrails never depend on the LLM being up.
const GUARDRAIL_LINE = 'Only the quoted text appears; no other text, prices or filler copy. Balanced composition, main subject fills the frame, no large empty areas.';

// Poster-style request, or text the user put in (double or curly) quotes.
// Straight single quotes are ignored on purpose: apostrophes ("Today's") would
// false-match.
const LAYOUT_WORDS = /\b(poster|menu|card|banner|flyer|cover|thumbnail|ad|advert|advertisement|billboard|invitation)\b/i;
const QUOTED_TEXT = /["“”][^"“”]{2,}["“”]/;

function needsGuardrail(prompt) {
  return QUOTED_TEXT.test(prompt) || LAYOUT_WORDS.test(prompt);
}

function withGuardrailFallback(prompt) {
  return needsGuardrail(prompt) ? `${prompt.trim()} ${GUARDRAIL_LINE}` : prompt;
}

/**
 * Master visual prompt enhancer for Create Image. Expands short prompts into
 * detailed prompts while preserving the subject and the user's exact quoted
 * text. Prompts over 220 characters are treated as already crafted and are not
 * rewritten; when the rewrite is skipped or Groq fails, the fixed guardrail
 * line is appended (only if the prompt is poster-like or contains quoted text).
 */
export async function enhanceGenerationPrompt(userPrompt, style = 'Photo') {
  const key = process.env.GROQ_API_KEY;
  if (!userPrompt || !userPrompt.trim()) return userPrompt;
  if (!key) return withGuardrailFallback(userPrompt);

  // Preserve user-crafted long prompts (>220 chars)
  if (userPrompt.trim().length > 220) return withGuardrailFallback(userPrompt);

  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        max_tokens: 160,
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: `You rewrite a user's image idea into ONE prompt for a text-to-image model.
Rules:
1. Preserve 100% of the user's subject, scene and action. Keep any text they put in quotes EXACTLY as written, and say where it goes.
2. Enrich only with lighting, colour palette, lens/depth and surface texture. Never add objects, people, brands or settings they did not ask for. Match the aesthetic: ${style}.
3. TEXT: the only readable text in the image is what the user explicitly asked for. Never invent extra words: no menu items, price lists, addresses, slogans, small print, placeholder or filler copy. Keep any headline short.
4. LAYOUT (only for a poster, menu, card, banner, flyer, cover, ad, or text over an image): ask for a balanced composition where the main visual subject fills most of the frame as the hero, the headline is concise and sits in one clear zone, and there are no large empty areas and no cramped subject. Text and imagery are proportioned to each other, inside safe margins.
5. Output one plain paragraph, max 60 words. No quotes around it, no explanation.`,
          },
          {
            role: 'user',
            content: `Prompt: "${userPrompt}". Master visual prompt:`,
          },
        ],
      }),
      signal: AbortSignal.timeout(3500),
    });

    if (res.ok) {
      const data = await res.json();
      const enhanced = data?.choices?.[0]?.message?.content?.trim();
      if (enhanced && enhanced.length > 10) {
        return enhanced.replace(/^["']|["']$/g, '');
      }
      logGroqFailure('enhanceGenerationPrompt', 'empty completion', { finish: data?.choices?.[0]?.finish_reason });
    } else {
      await logGroqHttpFailure('enhanceGenerationPrompt', res);
    }
  } catch (err) {
    logGroqFailure('enhanceGenerationPrompt', err?.name === 'TimeoutError' ? 'timeout' : (err?.message || err));
  }
  return withGuardrailFallback(userPrompt);
}


/**
 * One non-streaming completion for the Agent API: the caller supplies the system prompt (may be long) and can ask for
 * JSON output. Same key, same model and same failure logging as the chat above. Returns the text.
 */
export async function agentChat({ messages, system, jsonMode = false, maxTokens = 2048, temperature = 0.7 }) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('Groq is not configured (GROQ_API_KEY missing)');
  const body = {
    model: CHAT_MODEL,
    max_tokens: maxTokens,
    temperature,
    messages: [{ role: 'system', content: system || SYSTEM_PROMPT }, ...messages],
  };
  if (jsonMode) body.response_format = { type: 'json_object' };
  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55000),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    logGroqFailure('agentChat', `HTTP ${res.status}`, { code: errBody.error?.code, message: errBody.error?.message });
    const err = new Error(errBody.error?.message || `Groq chat API error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string') throw new Error('Groq returned no text');
  return text;
}


/**
 * Vision completion for the Agent API using Groq's vision-capable model (qwen/qwen3.8-27b).
 * Takes up to 8 image URLs or base64 data URIs and a text prompt.
 * Returns text (and parses JSON if jsonMode is requested).
 */
export async function agentVision({ images, prompt, system, jsonMode = false, maxTokens = 2048, temperature = 0.2 }) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('Groq is not configured (GROQ_API_KEY missing)');
  if (!Array.isArray(images) || !images.length || images.length > 8) {
    throw new Error('images must be a list of 1-8 image URLs or data URIs');
  }
  const content = [
    { type: 'text', text: prompt },
    ...images.map((u) => ({ type: 'image_url', image_url: { url: u } })),
  ];
  const messages = [];
  if (system) messages.push({ role: 'system', content: String(system) });
  messages.push({ role: 'user', content });

  const body = {
    model: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
    max_tokens: maxTokens,
    temperature,
    messages,
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55000),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    logGroqFailure('agentVision', `HTTP ${res.status}`, { code: errBody.error?.code, message: errBody.error?.message });
    const err = new Error(errBody.error?.message || `Groq vision API error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string') throw new Error('Groq returned no text');
  return text;
}
