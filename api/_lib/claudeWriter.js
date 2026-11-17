/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/claudeWriter.js — the ONE script writer of the Agent API: Anthropic Messages API (Claude), used by POST /api/agent/write.
// Groq stays only for /vision. Plain fetch (no SDK dependency, so the function bundle and the test stub stay simple).
//
// Env:  ANTHROPIC_API_KEY (required)   CLAUDE_WRITER_MODEL (default below)   CLAUDE_WRITER_PRICE_IN / _OUT (USD per 1M tokens, optional override)
//       CLAUDE_WRITER_OPUS_MODEL (the id the request alias "opus" maps to, default below)
//       CLAUDE_WRITER_EFFORT (low|medium|high, default medium)   CLAUDE_WRITER_THINKING ("on" to leave Claude's own thinking on; default off)
export const DEFAULT_WRITER_MODEL = 'claude-sonnet-5-5';
export const DEFAULT_OPUS_MODEL = 'claude-opus-5-5';
const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
export const WRITER_TIMEOUT_MS = 285_000;
const TIMEOUT_MS = WRITER_TIMEOUT_MS;                          // api/site.js may run 300 s (vercel.json, Hobby + Fluid compute): answer with a clear reason 15 s before it is cut off
const PRICES = {                                      // USD per 1M tokens (input, output) - Anthropic's published first-party rates
  'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-sonnet-4-6': [3, 15],
  'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5],
};

export const writerModel = (env = process.env) => (env.CLAUDE_WRITER_MODEL || '').trim() || DEFAULT_WRITER_MODEL;

/** The models a REQUEST may choose (POST /write "model"): an allowlist of exactly two. Nothing else is ever sent to the provider. */
export const allowedModels = (env = process.env) => ({ sonnet: writerModel(env), opus: (env.CLAUDE_WRITER_OPUS_MODEL || '').trim() || DEFAULT_OPUS_MODEL });

/** "sonnet" | "opus" (or exactly one of those two model ids) -> the model id to call; undefined/null -> the default (sonnet); anything else -> null (refuse). */
export function resolveModel(requested, env = process.env) {
  const al = allowedModels(env);
  if (requested === undefined || requested === null || requested === '') return { alias: 'sonnet', model: al.sonnet };
  if (typeof requested !== 'string') return null;                        // an array / object / number is never coerced into an alias
  const r = requested.trim().toLowerCase();
  if (r === 'sonnet' || r === al.sonnet.toLowerCase()) return { alias: 'sonnet', model: al.sonnet };
  if (r === 'opus' || r === al.opus.toLowerCase()) return { alias: 'opus', model: al.opus };
  return null;
}

const SCHEMA_MAX_CHARS = 30000;
/** A JSON schema for structured output (Claude tool use): an object at the root, at most 30000 characters. Returns an error text, or null if fine. */
export function schemaProblem(schema) {
  if (schema === undefined || schema === null) return null;
  if (typeof schema !== 'object' || Array.isArray(schema)) return 'schema must be a JSON schema object.';
  if (schema.type !== undefined && schema.type !== 'object') return 'schema must describe an object (type "object") at the root.';
  let text;
  try { text = JSON.stringify(schema); } catch { return 'schema must be valid JSON.'; }
  if (text.length > SCHEMA_MAX_CHARS) return `schema is too large (max ${SCHEMA_MAX_CHARS} characters).`;
  return null;
}

export function priceFor(model, env = process.env) {
  const [i, o] = PRICES[model] || PRICES[DEFAULT_WRITER_MODEL];
  if (model !== writerModel(env)) return { in: i, out: o };            // the env price override belongs to the DEFAULT model only: it must never misprice Opus
  const inEnv = parseFloat(env.CLAUDE_WRITER_PRICE_IN); const outEnv = parseFloat(env.CLAUDE_WRITER_PRICE_OUT);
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
  if (status === 400 || status === 413 || status === 422) {
    console.error(`[writer] provider ${status} ${type}: ${msg.slice(0, 300)}`);       // the provider's reason goes to the server log only, never to the caller
    return new WriterError('bad_request', 400, 'The writer rejected the request (too long or malformed).');
  }
  return new WriterError('provider_down', 502, 'The writer is temporarily unavailable.');
}

/**
 * STRUCTURED OUTPUT (POST /write "schema"). Three ways, tried in this order; the first one the model accepts is remembered for this server instance:
 *   native  output_config.format = { type: 'json_schema', schema }  (Anthropic's structured outputs: the reply IS schema-valid JSON text)
 *   tool    ONE tool whose input_schema is the schema, tool_choice { type: 'auto' } plus a strict "you must call the tool" instruction. NEVER tool_choice 'tool' / 'any':
 *           the current models refuse both with a 400 ("tool_choice: type "tool" and "any" are not supported for this model"). If no tool call comes back, plain.
 *   plain   the schema is described in the system prompt and the reply is parsed as JSON text (extractJson), exactly like json_mode.
 * Structured calls never carry thinking or effort (neither is allowed next to forced / structured output on these models). A 400 costs nothing, so falling back is free.
 */
const thinkingRefused = new Set();                                   // models that answered 400 to the thinking switch (remembered per server instance)
export const resetThinkingMemory = () => thinkingRefused.clear();
const STRUCTURED_ORDER = ['native', 'tool', 'plain'];
let structuredFrom = 0;                                              // index into STRUCTURED_ORDER: how far down the chain this instance has had to go
export const structuredMode = () => STRUCTURED_ORDER[structuredFrom];
export const resetStructuredMode = () => { structuredFrom = 0; };

/** additionalProperties:false on every object (structured outputs require closed objects); the caller's schema is not modified. */
export function strictify(schema) {
  const walk = (n) => {
    if (Array.isArray(n)) return n.map(walk);
    if (!n || typeof n !== 'object') return n;
    const out = {};
    for (const [k, v] of Object.entries(n)) out[k] = (k === 'properties' && v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, walk(pv)])) : walk(v);
    if ((out.type === 'object' || out.properties) && out.additionalProperties === undefined) out.additionalProperties = false;
    return out;
  };
  return walk(schema);
}

const TOOL_RULE = '\n\nYou MUST answer by calling the `respond` tool exactly once, with the complete answer as its input. Do not write any text outside the tool call.';
const schemaRule = (schema) => `\n\nOUTPUT FORMAT: reply with ONE valid JSON object that matches this JSON schema, and nothing else - no prose, no markdown fence:\n${JSON.stringify(schema)}`;

/** One HTTP request to the provider within the overall deadline. Returns the parsed payload; throws WriterError. */
async function callProvider(body, { apiKey, fetchImpl, deadline }) {
  const left = deadline - Date.now();
  if (left < 3000) throw new WriterError('provider_timeout', 504, 'The writer took too long. Ask for a shorter piece and try again.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), left);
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
  return payload;
}

/**
 * One Claude call. Returns { text, json?, jsonValid?, model, inputTokens, outputTokens, costUsd, stopReason, truncated, structuredVia? }.
 * Throws WriterError. temperature is never sent (the current Sonnet refuses non-default sampling values).
 * `model`: "sonnet" | "opus" (see resolveModel; default sonnet). `schema`: a JSON schema -> STRUCTURED OUTPUT (see above).
 * Cost: every attempt that returns tokens is billed and ALL of them are added up (a 400 is not billed).
 */
export async function claudeWrite({ system, messages, jsonMode = false, maxTokens = 4096, model: requestedModel, schema }, { env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const apiKey = (env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) throw new WriterError('auth', 503, 'The writer is not configured on the server.');
  const picked = resolveModel(requestedModel, env);
  if (!picked) throw new WriterError('bad_request', 400, 'model must be "sonnet" or "opus".');
  const { model } = picked;
  const structured = schema !== undefined && schema !== null;
  if (structured && schemaProblem(schema)) throw new WriterError('bad_request', 400, schemaProblem(schema));
  const deadline = Date.now() + TIMEOUT_MS;
  const ctx = { apiKey, fetchImpl, deadline };
  const base = { model, max_tokens: maxTokens, messages };
  const effort = ['low', 'medium', 'high'].includes(env.CLAUDE_WRITER_EFFORT) ? env.CLAUDE_WRITER_EFFORT : 'medium';
  const sys = (extra = '') => `${system || ''}${extra}`.trim() || undefined;
  let inputTokens = 0; let outputTokens = 0;
  const finish = (payload, text, extra = {}) => {
    inputTokens += payload?.usage?.input_tokens || 0; outputTokens += payload?.usage?.output_tokens || 0;
    return {
      text, model: payload?.model || model, inputTokens, outputTokens, costUsd: costUsd(model, inputTokens, outputTokens, env),
      stopReason: payload?.stop_reason || null, truncated: payload?.stop_reason === 'max_tokens', ...extra,
    };
  };
  const textOf = (p) => (p?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();

  if (!structured) {                                                      // the ordinary path
    const body = { ...base, system: sys(jsonMode ? JSON_RULE : ''), output_config: { effort } };
    // Writing needs no hidden reasoning: faster, cheaper. It matters MOST on Opus: hidden reasoning counts against max_tokens, so with it on, a scene that needs 600 tokens of
    // text used up its whole 1,800-3,000 token budget thinking and came back cut off (measured: 1,714-3,000 output tokens for ~500 tokens of visible script).
    const thinkingOff = /(sonnet|opus)-5-5/.test(model) && env.CLAUDE_WRITER_THINKING !== 'on' && !thinkingRefused.has(model);
    if (thinkingOff) body.thinking = { type: 'between_tools' };
    let payload;
    try {
      payload = await callProvider(body, ctx);
    } catch (err) {
      if (thinkingOff && err instanceof WriterError && err.reason === 'bad_request') {      // this model refuses the switch (a 400: not billed): remember it and send the same request without it
        thinkingRefused.add(model);
        delete body.thinking;
        payload = await callProvider(body, ctx);
      } else throw err;
    }
    const text = textOf(payload);
    const out = finish(payload, text);
    if (jsonMode) { const j = extractJson(text); out.json = j; out.jsonValid = j !== null && !out.truncated; }
    return out;
  }

  // ---- structured: walk down the chain from the mode this instance last succeeded with
  for (let i = structuredFrom; i < STRUCTURED_ORDER.length; i += 1) {
    const mode = STRUCTURED_ORDER[i];
    let payload;
    try {
      if (mode === 'native') {
        payload = await callProvider({ ...base, system: sys(), output_config: { format: { type: 'json_schema', schema: strictify(schema) } } }, ctx);
        const text = textOf(payload);
        const out = finish(payload, text, { structured: true, structuredVia: 'native' });
        const j = out.truncated ? null : extractJson(text);
        out.json = j; out.jsonValid = j !== null;
        return out;
      }
      if (mode === 'tool') {
        payload = await callProvider({ ...base, system: sys(TOOL_RULE), tools: [{ name: 'respond', description: 'Return the answer as structured data that matches the schema.', input_schema: { type: 'object', ...schema } }],
          tool_choice: { type: 'auto' } }, ctx);
        const toolUse = (payload?.content || []).find((b) => b.type === 'tool_use');
        if (toolUse) {
          const out = finish(payload, JSON.stringify(toolUse.input ?? {}), { structured: true, structuredVia: 'tool' });
          out.json = out.truncated ? null : (toolUse.input ?? null); out.jsonValid = out.json !== null;
          return out;
        }
        finish(payload, '');                                              // the model answered in text instead of calling the tool: that was billed; fall through to plain
        continue;
      }
      payload = await callProvider({ ...base, system: sys(schemaRule(schema)) }, ctx);          // no effort, no thinking
      const text = textOf(payload);
      const out = finish(payload, text, { structured: true, structuredVia: 'plain' });
      const j = extractJson(text); out.json = j; out.jsonValid = j !== null && !out.truncated;
      return out;
    } catch (err) {
      if (err instanceof WriterError && err.reason === 'bad_request' && i < STRUCTURED_ORDER.length - 1) {   // the model refused this form (a 400: not billed): remember it, try the next
        structuredFrom = Math.max(structuredFrom, i + 1);
        continue;
      }
      throw err;
    }
  }
  throw new WriterError('provider_down', 502, 'The writer is temporarily unavailable.');
}
