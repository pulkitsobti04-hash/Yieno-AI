/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/claudeVision.js — pictures for the Agent API: Anthropic Messages API (Claude), used by POST /api/agent/vision.
// Claude only: no Groq here. (The website's own public chat keeps Groq; that is another file.) Plain fetch, no SDK.
//
// Env:  ANTHROPIC_API_KEY (required)   CLAUDE_VISION_MODEL (default: the current Claude Sonnet, same default as the writer)
//       CLAUDE_VISION_PRICE_IN / _OUT (USD per 1M tokens, optional override)   CLAUDE_VISION_EFFORT (low|medium|high, default low)
//
// Anthropic's image limits, enforced here BEFORE the call so a bad picture is a clear 400, not a vague failure:
//   - jpeg, png, gif or webp;  at most 5 MB per image (API limit);  at most 100 images per request (this route allows 8);
//   - an image's long side is scaled down by Claude above ~1568 px, so bigger pictures only cost time: send grids of about 640-1280 px;
//   - a picture costs about (width x height) / 750 tokens: a 2x2 grid of four 640x360 scene frames (1280x720) is ~1,230 tokens in total.
import { extractJson, costUsd as writerCost, DEFAULT_WRITER_MODEL, WriterError } from './claudeWriter.js';

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const TIMEOUT_MS = 55_000;                           // the function limit is 60 s
export const MAX_IMAGES = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const JSON_RULE = '\n\nOUTPUT FORMAT: reply with ONE valid JSON value and nothing else - no prose before or after, no markdown fence.';

export const visionModel = (env = process.env) => (env.CLAUDE_VISION_MODEL || '').trim() || DEFAULT_WRITER_MODEL;

/** USD for one call; CLAUDE_VISION_PRICE_IN/OUT override the built-in per-model table (then CLAUDE_WRITER_PRICE_*). */
export function visionCostUsd(model, inputTokens, outputTokens, env = process.env) {
  const e = { ...env };
  if (env.CLAUDE_VISION_PRICE_IN) e.CLAUDE_WRITER_PRICE_IN = env.CLAUDE_VISION_PRICE_IN;
  if (env.CLAUDE_VISION_PRICE_OUT) e.CLAUDE_WRITER_PRICE_OUT = env.CLAUDE_VISION_PRICE_OUT;
  return writerCost(model, inputTokens, outputTokens, e);
}

/** One picture (https URL or data:image/...;base64,...) -> an Anthropic image block. Throws WriterError('bad_request') for a picture Claude would refuse. */
export function imageBlock(src) {
  const s = String(src || '').trim();
  const m = s.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (m) {
    const type = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    if (!MEDIA_TYPES.has(type)) throw new WriterError('bad_request', 400, `Claude reads jpeg, png, gif or webp pictures (got ${type}).`);
    const data = m[2].replace(/\s+/g, '');
    const bytes = Math.floor((data.length * 3) / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
    if (bytes > MAX_IMAGE_BYTES) throw new WriterError('bad_request', 400, `a picture is ${(bytes / 1048576).toFixed(1)} MB; the limit is 5 MB. Send it smaller.`);
    return { type: 'image', source: { type: 'base64', media_type: type, data } };
  }
  if (/^https:\/\//i.test(s)) return { type: 'image', source: { type: 'url', url: s } };
  throw new WriterError('bad_request', 400, 'each picture must be an https URL or a data:image/(jpeg|png|gif|webp);base64 URI.');
}

function mapError(status, payload, headers) {
  const type = payload?.error?.type || '';
  const msg = String(payload?.error?.message || '');
  const ra = parseInt(headers?.get?.('retry-after'), 10);
  const retryAfter = Number.isFinite(ra) && ra > 0 ? ra : null;
  if (status === 429) return new WriterError('rate_limited', 429, 'The vision model is rate limited. Wait and send the same request again.', retryAfter || 20);
  if (status === 529 || type === 'overloaded_error') return new WriterError('overloaded', 503, 'The vision model is overloaded right now. Wait and send the same request again.', retryAfter || 15);
  if (status === 401 || status === 403 || type === 'authentication_error' || type === 'permission_error') return new WriterError('auth', 502, 'The vision key was rejected by the provider.');
  if (/credit balance|billing|usage limit/i.test(msg)) return new WriterError('provider_balance', 502, 'The vision account has no balance left.');
  if (status === 400 || status === 413 || status === 422) return new WriterError('bad_request', 400, `The vision model rejected the request${msg ? ` (${msg.slice(0, 140)})` : ''}.`);
  return new WriterError('provider_down', 502, 'The vision model is temporarily unavailable.');
}

/**
 * One Claude vision call. Returns { text, json?, jsonValid?, model, inputTokens, outputTokens, costUsd, stopReason, truncated }.
 * Throws WriterError (the same reasons as the writer: rate_limited / overloaded / auth / provider_balance / bad_request / provider_timeout / provider_down).
 */
export async function claudeVision({ images, prompt, system, jsonMode = false, maxTokens = 2048 }, { env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const apiKey = (env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) throw new WriterError('auth', 503, 'The vision model is not configured on the server.');
  if (!Array.isArray(images) || !images.length || images.length > MAX_IMAGES) throw new WriterError('bad_request', 400, `send 1-${MAX_IMAGES} pictures.`);
  const model = visionModel(env);
  const content = [...images.map(imageBlock), { type: 'text', text: String(prompt) }];       // pictures first, then the question (Anthropic's recommendation)
  const body = {
    model, max_tokens: maxTokens, messages: [{ role: 'user', content }],
    system: `${system || ''}${jsonMode ? JSON_RULE : ''}`.trim() || undefined,
    output_config: { effort: ['low', 'medium', 'high'].includes(env.CLAUDE_VISION_EFFORT) ? env.CLAUDE_VISION_EFFORT : 'low' },
  };
  if (/sonnet-5-5/.test(model)) body.thinking = { type: 'between_tools' };       // describing a picture needs no hidden reasoning: faster, cheaper (same setting as the writer)

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(API_URL, {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': API_VERSION },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw new WriterError('provider_timeout', 504, 'The vision model took too long. Send fewer or smaller pictures.');
    throw new WriterError('provider_down', 502, 'Could not reach the vision model.');
  } finally {
    clearTimeout(timer);
  }
  let payload = null;
  try { payload = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) throw mapError(res.status, payload, res.headers);
  if (payload?.stop_reason === 'refusal') throw new WriterError('refused', 422, 'The vision model declined this picture.');
  const text = (payload?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  const inputTokens = payload?.usage?.input_tokens || 0;
  const outputTokens = payload?.usage?.output_tokens || 0;
  const out = {
    text, model: payload?.model || model, inputTokens, outputTokens, costUsd: visionCostUsd(model, inputTokens, outputTokens, env),
    stopReason: payload?.stop_reason || null, truncated: payload?.stop_reason === 'max_tokens',
  };
  if (jsonMode) { const j = extractJson(text); out.json = j; out.jsonValid = j !== null && !out.truncated; }
  return out;
}
