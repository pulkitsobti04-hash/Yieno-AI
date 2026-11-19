/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/agentApi.js — the private "Agent API": lets our own local tool (yieno-factory) generate through the site
// with ONE account's stars (AGENT_USER_ID). Server to server only: a shared secret, no cookies, no CORS, no UI, no link
// from anywhere on the site.
//
//   GET  /api/agent/balance        GET /api/agent/prices        GET /api/agent/job/:id        GET /api/agent/jobs?ids=a,b,c (up to 12)        GET /api/agent/app-update[?current=x.y.z]
//   POST /api/agent/write (Claude: the ONLY script writer) | image | video | tts | music | sfx | vision (Claude, pictures)
//   POST /api/agent/chat is kept for old callers only; the tool no longer uses it.
//
// It reuses the site's EXISTING code end to end: each generation endpoint runs the existing handler (api/image.js,
// api/video.js, api/sound.js, api/sound-tools.js, api/image-tools.js) in-process as the agent user, so prices, star
// deduction, charge-on-success / refund-on-failure and moderation are exactly the website's. This file only adds:
// authentication, a 60 requests/minute limit, a balance check before any call, idempotency, logging and response shaping.
//
// Vercel's Hobby plan allows 12 functions and the project is at 12, so this is not a function of its own: vercel.json
// rewrites /api/agent/* to api/site.js, which hands the request to handleAgent().
import crypto from 'node:crypto';
import { allow, clientIp } from './rateLimit.js';
import { getSupabase } from './supabase.js';
import { agentChat } from './groq.js';
import { claudeWrite, WriterError, resolveModel, schemaProblem } from './claudeWriter.js';
import { claudeVision, imageBlock, MAX_IMAGES } from './claudeVision.js';
import { invokeHandler, failureReason } from './agentInvoke.js';
import { buildPrices, estimateStars, IMAGE_MODELS, IMAGE_RESOLUTIONS, IMAGE_ASPECTS } from './agentPrices.js';
import { appUpdate } from './appUpdate.js';
import { uploadBuffer, generationKey } from './storage.js';
import { beginIdempotent, finishIdempotent, releaseIdempotent, logCall, updateJobCall } from './agentStore.js';
import imageHandler from '../image.js';
import imageToolsHandler from '../image-tools.js';
import videoHandler from '../video.js';
import videoStatusHandler from '../video-status.js';
import soundHandler from '../sound.js';
import soundStatusHandler from '../sound-status.js';
import soundToolsHandler from '../sound-tools.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY_RE = /^[A-Za-z0-9._:-]{8,128}$/;
const RATE = { windowSeconds: 60, max: 60 };
const MIN_KEY_LENGTH = 32;
const GENERIC_FAIL = 'The request could not be completed. Check /balance before retrying.';

// ------------------------------------------------------------------------------------------------ auth
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();

/** Constant-time check of `Authorization: Bearer <AGENT_API_KEY>`. */
export function checkAgentKey(req, env = process.env) {
  const expected = env.AGENT_API_KEY;
  const userId = env.AGENT_USER_ID;
  if (!expected || expected.length < MIN_KEY_LENGTH || !UUID.test(userId || '')) {
    return { ok: false, status: 503, error: 'The Agent API is not configured on the server.' };
  }
  const header = req.headers?.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return { ok: false, status: 401, error: 'Unauthorized' };
  // Compare fixed-length hashes so neither the value nor its length leaks through timing.
  const same = crypto.timingSafeEqual(digest(header.slice(7).trim()), digest(expected));
  return same ? { ok: true, userId } : { ok: false, status: 401, error: 'Unauthorized' };
}

// ------------------------------------------------------------------------------------------------ helpers
function send(res, status, body, headers = {}) {
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.status(status).json(body);
}

function routeOf(req) {
  const raw = Array.isArray(req.query?.agent) ? req.query.agent.join('/') : String(req.query?.agent ?? '');
  return raw.split('/').map((s) => s.trim()).filter(Boolean);
}

const stable = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const requestHash = (endpoint, body) => crypto.createHash('sha256').update(`${endpoint}\n${stable(body)}`).digest('hex');

async function getBalance(userId) {
  const { data, error } = await getSupabase().from('users').select('image_credits_daily, plan').eq('id', userId).maybeSingle();
  if (error) throw error;
  return { stars: typeof data?.image_credits_daily === 'number' ? data.image_credits_daily : 0, plan: data?.plan || 'free' };
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const str = (x) => (typeof x === 'string' ? x.trim() : '');

// ------------------------------------------------------------------------------------------------ endpoint plans
// prepare(body) -> { ok:false, error } | { ok:true, model, variant, call(userId) -> {status, body}, shape(result) -> body }
const fail = (error, status = 400) => ({ ok: false, status, error });

function prepareImage(body) {
  const prompt = str(body.prompt);
  if (!prompt) return fail('prompt is required.');
  if (prompt.length > 8000) return fail('prompt is too long (max 8000 characters).');
  const model = body.model === undefined ? 'standard' : body.model;
  if (!IMAGE_MODELS.includes(model)) return fail(`model must be one of: ${IMAGE_MODELS.join(', ')}.`);
  const aspect = body.aspect_ratio === undefined ? '16:9' : body.aspect_ratio;
  if (!IMAGE_ASPECTS.includes(aspect)) return fail(`aspect_ratio must be one of: ${IMAGE_ASPECTS.join(', ')}.`);
  if (body.resolution !== undefined && !IMAGE_RESOLUTIONS.includes(body.resolution)) return fail('resolution must be 1K, 2K or 4K.');
  const refs = body.reference_image_urls;
  if (refs !== undefined && (!Array.isArray(refs) || refs.length > 3 || !refs.every((u) => typeof u === 'string' && u))) {
    return fail('reference_image_urls must be a list of up to 3 image URLs returned earlier by this API.');
  }
  const limit = ['standard', 'premium'].includes(model) ? 3 : 1;
  if (refs && refs.length > limit) return fail(`model "${model}" accepts at most ${limit} reference image${limit > 1 ? 's' : ''}.`);

  const edit = Array.isArray(refs) && refs.length > 0;
  return {
    ok: true, model, variant: { aspect_ratio: aspect, resolution: body.resolution ?? null, references: edit ? refs.length : 0 },
    call: (userId) => (edit
      ? invokeHandler(imageToolsHandler, { userId, body: { tool: 'editImage', sourceImageUrl: refs[0], referenceImageUrls: refs.slice(1), prompt, quality: model } })
      : invokeHandler(imageHandler, { userId, body: { prompt, quality: model, aspect_ratio: aspect, resolution: body.resolution, style: body.style } })),
    shape: (r) => ({
      image_url: r.body.imageUrl, stars_charged: r.body.credits_deducted, model, aspect_ratio: aspect,
      resolution: body.resolution ?? null, mode: edit ? 'edit' : 'generate',
      ...(edit ? { note: 'The output keeps the framing of the first reference image.' } : {}),
    }),
  };
}

function prepareVideo(body) {
  const prompt = str(body.prompt);
  if (!prompt) return fail('prompt is required.');
  if (!str(body.model)) return fail('model is required (see GET /api/agent/prices).');
  if (body.image_url !== undefined && typeof body.image_url !== 'string') return fail('image_url must be a string.');
  // a start picture sent directly (a picture made elsewhere, e.g. in Flow): base64 PNG / JPG, at most ~3.3 MB (Vercel's body limit is 4.5 MB). It is copied into the user's own storage first.
  const b64 = str(body.image_base64);
  if (b64 && (body.image_url || b64.length > 4_400_000 || !/^[A-Za-z0-9+/=]+$/.test(b64))) return fail('send ONE of image_url or image_base64 (a PNG / JPG of at most about 3.3 MB).');
  if (body.audio !== undefined && typeof body.audio !== 'boolean') return fail('audio must be true or false.');
  const mode = (body.image_url || b64) ? 'image' : 'text';
  return {
    ok: true, model: body.model,
    variant: { mode, duration: body.duration ?? null, resolution: body.resolution ?? null, audio: body.audio === true, aspect_ratio: body.aspect_ratio ?? '16:9' },
    call: async (userId) => {
      let imageUrl = body.image_url || undefined;
      if (b64) {
        try {
          const buf = Buffer.from(b64, 'base64');
          const isPng = buf.length > 8 && buf.toString('latin1', 1, 4) === 'PNG';
          imageUrl = await uploadBuffer(buf, generationKey(userId, `video-input-${Math.random().toString(36).slice(2, 8)}`, isPng ? 'png' : 'jpg'), isPng ? 'image/png' : 'image/jpeg');
        } catch (err) {
          console.error('[agent] video could not store the start picture —', err?.message || err);
          return { status: 502, body: { error: 'Could not store the start picture. Nothing was charged.' } };
        }
      }
      return invokeHandler(videoHandler, { userId, body: {
        model: body.model, mode, prompt, aspectRatio: body.aspect_ratio || '16:9', duration: body.duration, resolution: body.resolution,
        imageUrl, withAudio: body.audio === true,
        soundType: body.sound_type, soundPrompt: body.sound_prompt,
      } });
    },
    shape: (r) => ({ job_id: r.body.generationId, type: 'video', status: 'pending', stars_charged: r.body.credits_deducted, model: body.model, mode }),
    job: (r) => r.body.generationId,
  };
}

// POST /lipsync { video_url, audio_url } -> a lip-synced copy of the clip (the website's own Lip Sync tool: same price, same checks, same refunds).
// The tool reads files from the user's OWN storage folder, so the two https URLs (the clip and the voice this API returned earlier) are copied there first.
const LIPSYNC_MAX_VIDEO = 40 * 1024 * 1024, LIPSYNC_MAX_AUDIO = 8 * 1024 * 1024;
const httpsUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(x.hostname) && x.hostname.includes('.'); } catch { return false; } };

async function fetchBytes(url, max) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length === 0 || buf.length > max) throw new Error('file size');
  return { buf, type: String(r.headers?.get?.('content-type') || '') };
}

function prepareLipsync(body) {
  const v = str(body.video_url), a = str(body.audio_url), b64 = str(body.video_base64), ab64 = str(body.audio_base64);
  // the clip is either an https URL this API returned, or (to bill only the seconds that are spoken) a trimmed MP4 sent as base64 (at most ~3.3 MB: Vercel's body limit is 4.5 MB)
  // the voice is either an https URL this API returned, or a voice made elsewhere (e.g. a free local TTS) sent as base64 (MP3 / WAV, at most ~1.5 MB)
  if ((ab64 && (a || ab64.length > 2_000_000 || !/^[A-Za-z0-9+/=]+$/.test(ab64))) || (!ab64 && !httpsUrl(a))) return fail('send ONE of audio_url (an https URL this API returned) or audio_base64 (an MP3 / WAV of at most about 1.5 MB).');
  if ((!b64 && !httpsUrl(v)) || (b64 && (v || b64.length > 4_400_000 || !/^[A-Za-z0-9+/=]+$/.test(b64)))) return fail('send ONE of video_url (an https URL this API returned) or video_base64 (a trimmed MP4, at most about 3.3 MB), plus the voice.');
  const quality = body.quality === 'pro' ? 'pro' : 'standard';
  return {
    ok: true, model: 'lip-sync', variant: { quality },
    call: async (userId) => {
      let vid, aud;
      try {
        [vid, aud] = await Promise.all([b64 ? Promise.resolve({ buf: Buffer.from(b64, 'base64'), type: 'video/mp4' }) : fetchBytes(v, LIPSYNC_MAX_VIDEO), ab64 ? Promise.resolve({ buf: Buffer.from(ab64, 'base64'), type: '' }) : fetchBytes(a, LIPSYNC_MAX_AUDIO)]);
        const wav = (aud.buf.length > 12 && aud.buf.toString('latin1', 0, 4) === 'RIFF') || /wav/i.test(aud.type) || /\.wav(\?|$)/i.test(a);
        const videoUrl = await uploadBuffer(vid.buf, generationKey(userId, `tool-video-${Math.random().toString(36).slice(2, 8)}`, 'mp4'), 'video/mp4');
        const audioUrl = await uploadBuffer(aud.buf, generationKey(userId, `tool-audio-${Math.random().toString(36).slice(2, 8)}`, wav ? 'wav' : 'mp3'), wav ? 'audio/wav' : 'audio/mpeg');
        return await invokeHandler(videoHandler, { userId, body: { tool: 'lip-sync', videoUrl, audioUrl, options: { quality, syncMode: 'cut_off' } } });
      } catch (err) {
        console.error('[agent] lipsync could not prepare the files —', err?.message || err);
        return { status: 502, body: { error: 'Could not fetch the clip or the voice. Nothing was charged.' } };
      }
    },
    shape: (r) => ({ job_id: r.body.generationId, type: 'video', status: 'pending', stars_charged: r.body.credits_deducted, model: 'lip-sync', mode: 'lipsync' }),
    job: (r) => r.body.generationId,
  };
}

function prepareTts(body) {
  const text = str(body.text);
  if (!text) return fail('text is required.');
  const voice = body.voice === undefined ? 'Rachel' : str(body.voice);
  return {
    ok: true, model: 'tts', variant: { voice, language: body.language ?? null, characters: text.length },
    call: (userId) => invokeHandler(soundToolsHandler, { userId, body: { tool: 'textToSpeech', text, voice } }),
    shape: (r) => ({
      audio_url: r.body.audioUrl, stars_charged: r.body.credits_deducted, voice, characters: text.length,
      ...(body.language ? { language: String(body.language), note: 'The voice reads the language of the text itself.' } : {}),
    }),
  };
}

function prepareSfx(body) {
  const prompt = str(body.prompt);
  if (!prompt) return fail('prompt is required.');
  if (body.duration !== undefined && !(Number(body.duration) > 0)) return fail('duration must be a number of seconds.');
  return {
    ok: true, model: 'sfx', variant: { duration: body.duration ?? null },
    call: (userId) => invokeHandler(soundToolsHandler, { userId, body: { tool: 'soundEffects', text: prompt, durationSeconds: body.duration } }),
    shape: (r) => ({ audio_url: r.body.audioUrl, stars_charged: r.body.credits_deducted, duration_s: Math.min(Math.max(Number(body.duration) || 10, 0.5), 10) }),
  };
}

function prepareMusic(body) {
  const model = body.model === undefined ? 'premium' : body.model;
  if (!['standard', 'premium'].includes(model)) return fail('model must be "standard" or "premium".');
  const prompt = str(body.prompt);
  if (model === 'premium' && !prompt) return fail('prompt is required.');
  if (model === 'standard' && (!str(body.lyrics) || !str(body.style))) return fail('the standard model needs lyrics and style.');
  if (body.duration !== undefined && !(Number(body.duration) > 0 && Number(body.duration) <= 300)) return fail('duration must be 1-300 seconds.');
  return {
    ok: true, model: `music-${model}`, variant: { requested_duration_s: body.duration ?? null },
    call: (userId) => invokeHandler(soundHandler, { userId, body: {
      quality: model, prompt, lyrics: body.lyrics, style: body.style, instrumental: body.instrumental === true,
    } }),
    shape: (r) => ({
      job_id: r.body.generationId, type: 'audio', status: 'pending', stars_charged: r.body.credits_deducted, model,
      note: 'The model decides the track length; duration is a request, not a guarantee.',
    }),
    job: (r) => r.body.generationId,
  };
}

function prepareChat(body) {
  let messages = body.messages;
  if (messages === undefined && str(body.prompt)) messages = [{ role: 'user', content: str(body.prompt) }];
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) return fail('messages must be a list of 1-40 { role, content } items.');
  for (const m of messages) {
    if (!isObj(m) || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content.trim() || m.content.length > 20000) {
      return fail('each message needs role "user" or "assistant" and a text content of at most 20000 characters.');
    }
  }
  if (body.system !== undefined && body.system !== null && (typeof body.system !== 'string' || body.system.length > 30000)) return fail('system must be text of at most 30000 characters.');
  const jsonMode = body.json_mode === true;
  const maxTokens = Math.min(Math.max(parseInt(body.max_tokens, 10) || 2048, 1), 8000);
  return {
    ok: true, model: 'chat', variant: { json_mode: jsonMode },
    call: async () => {
      try {
        const text = await agentChat({ messages: messages.map((m) => ({ role: m.role, content: m.content })), system: body.system, jsonMode, maxTokens, temperature: body.temperature });
        return { status: 200, body: { text } };
      } catch (err) {
        console.error('[agent] chat failed —', err?.message || err);
        return { status: err?.status === 429 ? 503 : 502, body: { error: 'The assistant is temporarily unavailable. Please try again.' } };
      }
    },
    shape: (r) => {
      let json = null;
      if (jsonMode) { try { json = JSON.parse(r.body.text); } catch { json = null; } }
      return { text: r.body.text, stars_charged: 0, ...(jsonMode ? { json, json_valid: json !== null } : {}) };
    },
  };
}


function prepareWrite(body) {
  let messages = body.messages;
  if (messages === undefined && str(body.prompt)) messages = [{ role: 'user', content: str(body.prompt) }];
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) return fail('messages must be a list of 1-40 { role, content } items.');
  for (const m of messages) {
    if (!isObj(m) || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content.trim() || m.content.length > 400000) {
      return fail('each message needs role "user" or "assistant" and a text content of at most 400000 characters.');
    }
  }
  if (messages[0].role !== 'user' || messages[messages.length - 1].role !== 'user') return fail('the first and the last message must have role "user".');
  if (body.system !== undefined && body.system !== null && (typeof body.system !== 'string' || body.system.length > 100000)) return fail('system must be text of at most 100000 characters.');
  // optional "model": "sonnet" (default) | "opus" - an allowlist of exactly two; optional "schema": a JSON schema -> structured output (Claude tool use)
  const picked = resolveModel(body.model);
  if (!picked) return fail('model must be "sonnet" or "opus".');
  const schema = body.schema === undefined || body.schema === null ? undefined : body.schema;
  const sp = schemaProblem(schema);
  if (sp) return fail(sp);
  const jsonMode = body.json_mode === true || schema !== undefined;
  const maxTokens = Math.min(Math.max(parseInt(body.max_tokens, 10) || 4096, 1), 8000);
  return {
    ok: true, model: 'write', variant: { json_mode: jsonMode, max_tokens: maxTokens, writer: picked.alias, schema: schema !== undefined },
    call: async () => {
      try {
        const r = await claudeWrite({ system: body.system || '', messages: messages.map((m) => ({ role: m.role, content: m.content })), jsonMode, maxTokens, model: picked.alias, schema });
        return { status: 200, body: r, usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens, cost_usd: r.costUsd } };
      } catch (err) {
        const e = err instanceof WriterError ? err : new WriterError('provider_down', 502, 'The writer is temporarily unavailable.');
        if (!(err instanceof WriterError)) console.error('[agent] write failed —', err?.message || err);
        else console.error(`[agent] write failed — ${e.reason}`);
        return { status: e.status, transient: ['rate_limited', 'overloaded', 'provider_timeout', 'provider_down'].includes(e.reason),
          headers: e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {},
          body: { error: e.message, reason: e.reason, ...(e.retryAfter ? { retry_after_s: e.retryAfter } : {}) } };
      }
    },
    shape: (r) => ({
      text: r.body.text, stars_charged: 0, model: r.body.model, input_tokens: r.body.inputTokens, output_tokens: r.body.outputTokens,
      cost_usd: r.body.costUsd, stop_reason: r.body.stopReason, truncated: r.body.truncated,
      ...(jsonMode ? { json: r.body.json, json_valid: r.body.jsonValid } : {}), ...(r.body.structuredVia ? { structured_via: r.body.structuredVia } : {}),
    }),
  };
}

function prepareVision(body) {
  const prompt = str(body.prompt);
  if (!prompt) return fail('prompt is required.');
  if (prompt.length > 8000) return fail('prompt is too long (max 8000 characters).');

  let images = body.images;
  if (images === undefined && body.image_urls !== undefined) images = body.image_urls;
  if (typeof images === 'string') images = [images];
  if (!Array.isArray(images) || !images.length || images.length > MAX_IMAGES) {
    return fail(`images must be a list of 1-${MAX_IMAGES} https URLs or data:image/ URIs (jpeg, png, gif or webp, at most 5 MB each).`);
  }

  for (const img of images) {
    if (typeof img !== 'string' || !img.trim()) return fail('each image must be a non-empty string URL or data URI.');
    try { imageBlock(img); } catch (e) { return fail(e.message); }      // Anthropic's picture limits, checked before any call
  }

  if (body.system !== undefined && body.system !== null && (typeof body.system !== 'string' || body.system.length > 30000)) {
    return fail('system must be text of at most 30000 characters.');
  }

  const jsonMode = body.json_mode === true;
  const maxTokens = Math.min(Math.max(parseInt(body.max_tokens, 10) || 2048, 1), 8000);

  return {
    ok: true, model: 'vision', variant: { images_count: images.length, json_mode: jsonMode },
    call: async () => {
      try {
        const r = await claudeVision({ images: images.map((i) => i.trim()), prompt, system: body.system, jsonMode, maxTokens });
        return { status: 200, body: r, usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens, cost_usd: r.costUsd } };
      } catch (err) {
        const e = err instanceof WriterError ? err : new WriterError('provider_down', 502, 'The vision model is temporarily unavailable.');
        if (!(err instanceof WriterError)) console.error('[agent] vision failed —', err?.message || err);
        else console.error(`[agent] vision failed — ${e.reason}`);
        return { status: e.status, transient: ['rate_limited', 'overloaded', 'provider_timeout', 'provider_down'].includes(e.reason),
          headers: e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {},
          body: { error: e.message, reason: e.reason, ...(e.retryAfter ? { retry_after_s: e.retryAfter } : {}) } };
      }
    },
    shape: (r) => ({
      text: r.body.text, stars_charged: 0, model: r.body.model, input_tokens: r.body.inputTokens, output_tokens: r.body.outputTokens,
      cost_usd: r.body.costUsd, stop_reason: r.body.stopReason, truncated: r.body.truncated,
      ...(jsonMode ? { json: r.body.json, json_valid: r.body.jsonValid } : {}),
    }),
  };
}

const GENERATION = {
  image: { prepare: prepareImage }, video: { prepare: prepareVideo }, lipsync: { prepare: prepareLipsync }, tts: { prepare: prepareTts },
  music: { prepare: prepareMusic }, sfx: { prepare: prepareSfx },
  chat: { prepare: prepareChat, keyOptional: true },
  write: { prepare: prepareWrite, keyOptional: true },      // Claude; costs USD (reported per call), no stars
  vision: { prepare: prepareVision, keyOptional: true },     // chat costs no stars: an Idempotency-Key is honoured but not required
};

// ------------------------------------------------------------------------------------------------ the shared pipeline
async function runGeneration(req, res, userId, endpoint) {
  const t0 = Date.now();
  const spec = GENERATION[endpoint];
  const body = req.body;
  if (!isObj(body)) return send(res, 400, { error: 'Send a JSON object body (Content-Type: application/json).' });

  const key = typeof req.headers?.['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : '';
  if (!key && !spec.keyOptional) return send(res, 400, { error: 'The Idempotency-Key header is required on generation requests.' });
  if (key && !KEY_RE.test(key)) return send(res, 400, { error: 'Idempotency-Key must be 8-128 characters: letters, digits, . _ : -' });

  const plan = spec.prepare(body);
  if (!plan.ok) {
    await logCall({ endpoint, status: 'rejected', idempotencyKey: key || null, error: plan.error, httpStatus: plan.status, durationMs: Date.now() - t0 });
    return send(res, plan.status, { error: plan.error });
  }
  const meta = { endpoint, model: plan.model, variant: plan.variant, idempotencyKey: key || null };

  // 1) claim the key: the same key never runs twice
  if (key) {
    let begin;
    try {
      begin = await beginIdempotent({ key, userId, endpoint, hash: requestHash(endpoint, body) });
    } catch (err) {
      console.error('[agent] idempotency store failed —', err?.message || err);
      return send(res, 503, { error: 'Idempotency store unavailable. Nothing was generated or charged.' });
    }
    if (begin.state === 'replay') {
      await logCall({ ...meta, status: 'replayed', stars: 0, httpStatus: begin.httpStatus, durationMs: Date.now() - t0 });
      return send(res, begin.httpStatus, begin.response, { 'Idempotent-Replay': 'true' });
    }
    if (begin.state === 'conflict') {
      return send(res, 422, { error: 'This Idempotency-Key was already used for a different request. Use a new key for a new request.' });
    }
    if (begin.state === 'in_progress') {
      return send(res, 409, { error: 'A request with this Idempotency-Key is still in progress (or did not finish). Check GET /balance and your jobs, then use a new key.' });
    }
  }
  const release = async () => { if (key) await releaseIdempotent({ key }).catch((e) => console.error('[agent] release failed —', e?.message || e)); };

  // 2) enough stars? asked BEFORE any generation call
  let est;
  try {
    est = await estimateStars(endpoint, body, userId);
    if (est > 0) {
      const { stars } = await getBalance(userId);
      if (stars < est) {
        await release();
        await logCall({ ...meta, status: 'blocked', stars: 0, error: `needs ${est}, has ${stars}`, httpStatus: 402, durationMs: Date.now() - t0 });
        return send(res, 402, { error: 'Not enough stars.', required_stars: est, balance_stars: stars });
      }
    }
  } catch (err) {
    console.error('[agent] balance check failed —', err?.message || err);
    await release();
    return send(res, 503, { error: 'Could not check the balance. Nothing was generated or charged.' });
  }

  // 3) the site's own handler does the work, the charge, and any refund
  let result;
  try {
    result = await plan.call(userId);
  } catch (err) {
    console.error(`[agent] ${endpoint} threw —`, err?.message || err);
    result = { status: 500, body: { error: GENERIC_FAIL } };
  }
  const ok = result.status >= 200 && result.status < 300;
  const reason = !ok && result.status >= 500 ? failureReason(result.logged) : null;
  const answer = ok ? plan.shape(result) : { error: result.body?.error || GENERIC_FAIL, ...(reason ? { reason } : {}),
    ...(result.body?.reason ? { reason: result.body.reason } : {}), ...(result.body?.retry_after_s ? { retry_after_s: result.body.retry_after_s } : {}) };
  const stars = ok ? (answer.stars_charged ?? 0) : 0;

  // 4) remember the answer. Anything that may have touched fal or the ledger (2xx, 5xx) is kept for good; a refusal that
  //    happened before any work (400/402/404/429) frees the key so the caller can fix the request and reuse it.
  if (key) {
    try {
      if (ok || (result.status >= 500 && !result.transient)) await finishIdempotent({ key, httpStatus: result.status, response: answer });
      else await releaseIdempotent({ key });
    } catch (err) {
      console.error('[agent] could not store the idempotent result —', err?.message || err);
    }
  }
  await logCall({
    ...meta, ...(result.usage ? { variant: { ...meta.variant, ...result.usage } } : {}), status: ok ? (plan.job ? 'pending' : 'ok') : 'error', stars, error: ok ? null : answer.error,
    jobId: ok && plan.job ? plan.job(result) : null, httpStatus: result.status, durationMs: Date.now() - t0,
  });
  return send(res, result.status, answer, result.headers || {});
}

// ------------------------------------------------------------------------------------------------ GET endpoints
async function balanceEndpoint(res, userId) {
  try {
    const { stars, plan } = await getBalance(userId);
    return send(res, 200, { balance_stars: stars, plan });
  } catch (err) {
    console.error('[agent] balance failed —', err?.message || err);
    return send(res, 503, { error: 'Could not read the balance.' });
  }
}

async function pricesEndpoint(res, userId) {
  try {
    return send(res, 200, await buildPrices(userId));
  } catch (err) {
    console.error('[agent] prices failed —', err?.message || err);
    return send(res, 503, { error: 'Could not build the price table.' });
  }
}

async function jobEndpoint(res, userId, id) {
  const r = await lookupJob(userId, id);
  return send(res, r.status, r.body);
}

// GET /api/agent/jobs?ids=a,b,c — the same answer as GET /job/:id for up to 12 jobs in ONE request (a worker with many clips in flight
// polls them together instead of one request per clip). Read-only: it moves nothing forward that GET /job/:id would not.
async function jobsEndpoint(req, res, userId) {
  const ids = String(req.query?.ids || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!ids.length || ids.length > 12) return send(res, 400, { error: 'ids must hold 1 to 12 comma-separated job ids.' });
  const jobs = {};
  for (const id of ids) {
    const r = await lookupJob(userId, id);
    jobs[id] = r.status === 200 ? r.body : { job_id: id, status: 'unknown', error: r.body?.error || 'lookup failed', http_status: r.status };
  }
  return send(res, 200, { jobs });
}

async function lookupJob(userId, id) {
  if (!UUID.test(id || '')) return { status: 400, body: { error: 'job id must be the job_id returned by /video or /music.' } };
  const db = getSupabase();
  const cols = 'id, type, status, output_url, credits_spent, provider_job';
  try {
    const { data: row, error } = await db.from('generations').select(cols).eq('id', id).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    if (!row) return { status: 404, body: { error: 'Job not found.' } };

    let settled = null;                                   // polling is what moves a job forward (and settles refunds)
    if (row.status === 'pending' && (row.type === 'video' || row.type === 'audio')) {
      const r = await invokeHandler(row.type === 'video' ? videoStatusHandler : soundStatusHandler, { method: 'GET', query: { generationId: id }, userId });
      settled = r.body;
    }
    const { data: fresh, error: e2 } = await db.from('generations').select(cols).eq('id', id).eq('user_id', userId).maybeSingle();
    if (e2) throw e2;
    const cur = fresh || row;
    const pj = cur.provider_job || {};

    let stars = cur.credits_spent ?? 0;
    if (cur.status === 'failed') stars = 0;
    else if (cur.status === 'complete' && settled?.audio === 'failed') stars = Math.max(0, stars - (pj.credits?.sound || 0));
    const out = {
      job_id: cur.id, type: cur.type, status: cur.status, result_url: cur.status === 'complete' ? cur.output_url : null,
      stars_charged: stars, stars_final: cur.status !== 'pending', error: null,
      ...(cur.status === 'pending' && settled?.stage ? { stage: settled.stage } : {}),
      ...(cur.status === 'complete' && cur.type === 'video' ? { details: { model: pj.model, mode: pj.mode || 'text', duration_s: pj.duration, resolution: pj.resolution ?? null, audio: pj.audioResult || 'none' } } : {}),
    };
    if (cur.status === 'failed') out.error = settled?.error || 'Generation failed. The stars were refunded.';
    if (cur.status !== 'pending') await updateJobCall(cur.id, { status: cur.status === 'complete' ? 'ok' : 'failed', stars, error: out.error });
    return { status: 200, body: out };
  } catch (err) {
    console.error('[agent] job lookup failed —', err?.message || err);
    return { status: 503, body: { error: 'Could not read the job right now. Try again.' } };
  }
}

// ------------------------------------------------------------------------------------------------ entry point
export default async function handleAgent(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = checkAgentKey(req);
  if (!auth.ok) {
    if (auth.status === 401) {
      // slow down key guessing: failed attempts per address are limited even before the main 60/min limit applies
      if (!(await allow(`agentfail:${clientIp(req)}`, { windowSeconds: 60, max: 20 }, { always: true }))) {
        return send(res, 429, { error: 'Too many failed attempts.' }, { 'Retry-After': '60' });
      }
      return send(res, 401, { error: auth.error }, { 'WWW-Authenticate': 'Bearer' });
    }
    return send(res, auth.status, { error: auth.error });
  }
  const { userId } = auth;

  if (!(await allow('agent:requests', RATE, { always: true }))) {
    return send(res, 429, { error: 'Rate limit: 60 requests per minute.' }, { 'Retry-After': String(RATE.windowSeconds) });
  }

  const [name, arg] = routeOf(req);
  const method = req.method;
  const known = { balance: 'GET', prices: 'GET', 'app-update': 'GET', job: 'GET', jobs: 'GET', chat: 'POST', write: 'POST', vision: 'POST', image: 'POST', video: 'POST', lipsync: 'POST', tts: 'POST', music: 'POST', sfx: 'POST' };
  if (!name || !known[name]) return send(res, 404, { error: 'Not found' });
  if (method !== known[name]) return send(res, 405, { error: `Use ${known[name]} for /${name}.` }, { Allow: known[name] });

  if (name === 'balance') return balanceEndpoint(res, userId);
  if (name === 'prices') return pricesEndpoint(res, userId);
  if (name === 'job') return jobEndpoint(res, userId, arg);
  if (name === 'jobs') return jobsEndpoint(req, res, userId);
  if (name === 'app-update') {
    const cur = typeof req.query?.current === 'string' ? req.query.current.slice(0, 32) : '';
    const r = await appUpdate({ current: cur });
    return send(res, r.status, r.body);
  }
  return runGeneration(req, res, userId, name);
}
