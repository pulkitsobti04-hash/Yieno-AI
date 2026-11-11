/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/claudeWriter.js — the ONE script writer of the Agent API: Anthropic Messages API (Claude), used by POST /api/agent/write.
// Groq stays only for /vision. Plain fetch (no SDK dependency, so the function bundle and the test stub stay simple).
//
// Env:  ANTHROPIC_API_KEY (required)   CLAUDE_WRITER_MODEL (default below)   CLAUDE_WRITER_PRICE_IN / _OUT (USD per 1M tokens, optional override)
//       CLAUDE_WRITER_EFFORT (low|medium|high, default medium)   CLAUDE_WRITER_THINKING ("on" to leave Claude's own thinking on; default off)
export const DEFAULT_WRITER_MODEL = 'claude-sonnet-5-5';
const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const TIMEOUT_MS = 55_000;                           // the function limit is 60 s: answer with a clear reason instead of being cut off
const PRICES = {                                      // USD per 1M tokens (input, output) - Anthropic's published first-party rates
  'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-sonnet-4-6': [3, 15],
  'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5],
};

export const writerModel = (env = process.env) => (env.CLAUDE_WRITER_MODEL || '').trim() || DEFAULT_WRITER_MODEL;

export function priceFor(model, env = process.env) {
  const inEnv = parseFloat(env.CLAUDE_WRITER_PRICE_IN); const outEnv = parseFloat(env.CLAUDE_WRITER_PRICE_OUT);
  const [i, o] = PRICES[model] || PRICES[DEFAULT_WRITER_MODEL];
  return { in: Number.isFinite(inEnv) ? inEnv : i, out: Number.isFinite(outEnv) ? outEnv : o };
}

export const costUsd = (model, inputTokens, outputTokens, env = process.env) => {
  const p = priceFor(model, env);
  return Math.round(((inputTokens * p.in + outputTokens * p.out) / 1e6) * 1e6) / 1e6;
};

/** A failure with a provider-neutral reason the tool can act on. */
export class WriterError extends Error {
  constructor(reason, status, message, retryAfter = null) { super(message); this.reason = reason; this.status = status; this.retryAfter = retryAfter; }
}

/** Pull one JSON value out of model text (tolerates a ```json fence or a sentence around it). null if there is none. */
export function extractJson(text) {
  const t = String(text || '').trim();
  const tryParse = (s) => { try { return JSON.parse(s); } catch { return undefined; } };
  let v = tryParse(t);
  if (v !== undefined) return v;
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) { v = tryParse(fence[1].trim()); if (v !== undefined) return v; }
  for (const [open, close] of [['{', '}'], ['[', ']']]) {
    const a = t.indexOf(open); const b = t.lastIndexOf(close);
    if (a !== -1 && b > a) { v = tryParse(t.slice(a, b + 1)); if (v !== undefined) return v; }
  }
  return null;
}

const JSON_RULE = '\n\nOUTPUT FORMAT: reply with ONE valid JSON value and nothing else - no prose before or after, no markdown fence.';

function mapError(status, payload, headers) {
  const type = payload?.error?.type || '';
  const msg = String(payload?.error?.message || '');
  const ra = parseInt(headers?.get?.('retry-after'), 10);
  const retryAfter = Number.isFinite(ra) && ra > 0 ? ra : null;
  if (status === 429) return new WriterError('rate_limited', 429, 'The writer is rate limited. Wait and send the same request again.', retryAfter || 20);
  if (status === 529 || type === 'overloaded_error') return new WriterError('overloaded', 503, 'The writer is overloaded right now. Wait and send the same request again.', retryAfter || 15);
  if (status === 401 || status === 403 || type === 'authentication_error' || type === 'permission_error') return new WriterError('auth', 502, 'The writer key was rejected by the provider.');
  if (/credit balance|billing|usage limit/i.test(msg)) return new WriterError('provider_balance', 502, 'The writer account has no balance left.');
  if (status === 400 || status === 413 || status === 422) return new WriterError('bad_request', 400, 'The writer rejected the request (too long or malformed).');
  return new WriterError('provider_down', 502, 'The writer is temporarily unavailable.');
}

/**
 * One Claude call. Returns { text, json?, jsonValid?, model, inputTokens, outputTokens, costUsd, stopReason, truncated }.
 * Throws WriterError. temperature is never sent (the current Sonnet refuses non-default sampling values).
 */
export async function claudeWrite({ system, messages, jsonMode = false, maxTokens = 4096 }, { env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const apiKey = (env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) throw new WriterError('auth', 503, 'The writer is not configured on the server.');
  const model = writerModel(env);
  const body = {
    model, max_tokens: maxTokens, messages,
    system: `${system || ''}${jsonMode ? JSON_RULE : ''}`.trim() || undefined,
    output_config: { effort: ['low', 'medium', 'high'].includes(env.CLAUDE_WRITER_EFFORT) ? env.CLAUDE_WRITER_EFFORT : 'medium' },
  };
  if (/sonnet-5-5/.test(model) && env.CLAUDE_WRITER_THINKING !== 'on') body.thinking = { type: 'between_tools' };   // writing needs no hidden reasoning: faster, cheaper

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
    if (err?.name === 'AbortError') throw new WriterError('provider_timeout', 504, 'The writer took too long. Ask for a shorter piece and try again.');
    throw new WriterError('provider_down', 502, 'Could not reach the writer.');
  } finally {
    clearTimeout(timer);
  }
  let payload = null;
  try { payload = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) throw mapError(res.status, payload, res.headers);

  if (payload?.stop_reason === 'refusal') throw new WriterError('refused', 422, 'The writer declined this request.');
  const text = (payload?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  const inputTokens = payload?.usage?.input_tokens || 0;
  const outputTokens = payload?.usage?.output_tokens || 0;
  const out = {
    text, model: payload?.model || model, inputTokens, outputTokens, costUsd: costUsd(model, inputTokens, outputTokens, env),
    stopReason: payload?.stop_reason || null, truncated: payload?.stop_reason === 'max_tokens',
  };
  if (jsonMode) { const j = extractJson(text); out.json = j; out.jsonValid = j !== null && !out.truncated; }
  return out;
}
