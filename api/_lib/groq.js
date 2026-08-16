/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/groq.js — chat completions via Groq's OpenAI-compatible API.
// Model list confirmed via console.groq.com/docs/models at build time.
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const CHAT_MODEL = process.env.GROQ_CHAT_MODEL || 'llama-3.3-70b-versatile';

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
    }
  } catch {
    // Fallback to raw instruction
  }
  return instruction;
}

/**
 * Master visual prompt enhancer for FLUX-1-schnell & Diffusion models.
 * Expands basic user prompts into cinema-grade, highly detailed, photorealistic prompts.
 */
export async function enhanceGenerationPrompt(userPrompt, style = 'Photo') {
  const key = process.env.GROQ_API_KEY;
  if (!key || !userPrompt || !userPrompt.trim()) return userPrompt;

  // Preserve user-crafted long prompts (>220 chars)
  if (userPrompt.trim().length > 220) return userPrompt;

  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        max_tokens: 90,
        temperature: 0.35,
        messages: [
          {
            role: 'system',
            content: `You are an expert AI prompt engineer for FLUX-1-schnell and photorealistic diffusion models.
Your job is to expand the user's idea into a single, masterfully detailed visual prompt.
Rules:
1. Preserve 100% of the user's core subject, characters, action, and scene.
2. Enrich with cinematic lighting, volumetric atmosphere, exact color grading, camera lens depth, and intricate surface textures.
3. Match the visual aesthetic: ${style}.
4. Output ONLY the raw enhanced prompt string in one sentence (max 40 words). No conversational text, no quotes.`,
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
    }
  } catch {
    // Fallback to original prompt
  }
  return userPrompt;
}


