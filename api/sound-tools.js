/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/sound-tools.js — POST { tool, text, voice, durationSeconds } → Text to
// Speech / Sound Effects. Unlike Create Music (api/sound.js), each of these
// tools has exactly one real model behind it — there is no quality-tier
// selector because there is nothing to select between (see
// api/_lib/credits.js's textToSpeech/soundEffects comments for the real
// per-tool cost this reflects).
//
// Both tools are flat-price-with-cap, not scaled per-character/per-second —
// matching the Image section's "Generate — X credits" pattern. The caps
// (500 chars for TTS, 10s for Sound Effects) are enforced here, server-side,
// never trusting a client-sent value, since they're what the flat price is
// built on.
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCreditsAmount, refundCredits, reserveAudioQuota, releaseAudioQuota, CREDIT_COSTS } from './_lib/credits.js';
import { ttsStars, soundEffectsStars, TTS_CHAR_CAP, SFX_DURATION_CAP, starsForUsd, SOUND_COSTS } from './_lib/falCosts.js';
import { generateElevenLabsTTS, generateElevenLabsSoundEffects } from './_lib/falai.js';
import { rehostFalResult } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';
import { publicErrorMessage } from './_lib/publicError.js';


// Confirmed preset voices on ElevenLabs Eleven v3's fal.ai OpenAPI spec.
// "Rachel" is the model's own default.
const TTS_VOICES = [
  'Aditi', 'Ananya', 'Kabir', 'Arjun', 'Priya', 'Neerja', 'Nikhil', 'Dev',
  'Rachel', 'Aria', 'Roger', 'Sarah', 'Laura', 'Charlie', 'George', 'Callum',
  'River', 'Liam', 'Charlotte', 'Alice', 'Matilda', 'Will', 'Jessica', 'Eric',
  'Chris', 'Brian', 'Daniel', 'Lily', 'Bill',
];

// fal's ElevenLabs v3 does NOT know the Indian preset NAMES ("Voice not found: Neerja"). Each name that has a tested voice maps to its ElevenLabs voice id
// (tested 2026-11-18, one line each, pitch-checked: Neerja = a young woman, Dev = an adult man, Arjun = a mature male elder, Priya = a mature woman, Nikhil = a crisp adult man, tested 2026-11-18 with 2 other candidates).
// An Indian preset with no tested id is refused UP FRONT (400, nothing charged) instead of failing at the provider: no silent switch to a non-Indian voice.
export const INDIAN_VOICE_IDS = { Neerja: '2F1KINpxsttim2WfMbVs', Dev: 'LQ2auZHpAQ9h4azztqMT', Arjun: 'iBRcUZbbi4hxPMzDCm71', Priya: 'HSdLdxNgP1KF3yQK3IkB', Nikhil: 'cf9tC611hEQi8k5sX1Hr' };
export const UNVERIFIED_INDIAN_VOICES = ['Aditi', 'Ananya', 'Kabir'];

const TOOLS = {
  textToSpeech: {
    creditType: 'textToSpeech',
    // Priced per character: stars per 1K characters, rounded up, minimum 1 (api/_lib/falCosts.js).
    // Computed from the real text BEFORE anything is charged, so the charge is exactly what the page showed.
    cost(body) {
      const mod = moderatePrompt(body?.text);
      if (!mod.ok) return { ok: false, status: 400, error: mod.error };
      if (UNVERIFIED_INDIAN_VOICES.includes(String(body?.voice || '').trim())) {
        return { ok: false, status: 400, error: `The voice ${String(body.voice).trim()} has no working voice id yet. Choose another voice (nothing was charged).` };
      }
      if (mod.prompt.length > TTS_CHAR_CAP) {
        return { ok: false, status: 400, error: `Text is too long (max ${TTS_CHAR_CAP} characters per generation). Split it into multiple generations.` };
      }
      return { ok: true, amount: ttsStars(mod.prompt.length) };
    },
    async generate(body) {
      const mod = moderatePrompt(body?.text);
      if (!mod.ok) throw { status: 400, error: mod.error };
      if (mod.prompt.length > TTS_CHAR_CAP) {
        throw { status: 400, error: `Text is too long (max ${TTS_CHAR_CAP} characters per generation). Split it into multiple generations.` };
      }
      const voice = (body?.voice && typeof body.voice === 'string' && body.voice.trim()) ? body.voice.trim() : (TTS_VOICES.includes(body?.voice) ? body.voice : 'Rachel');
      const audio = await generateElevenLabsTTS({ text: mod.prompt, voice: INDIAN_VOICE_IDS[voice] || voice });
      return { audio, promptForRecord: mod.prompt };
    },
  },
  soundEffects: {
    creditType: 'soundEffects',
    cost(body) {
      const mod = moderatePrompt(body?.text);
      if (!mod.ok) return { ok: false, status: 400, error: mod.error };
      const seconds = Math.min(Math.max(Number(body?.durationSeconds) || SFX_DURATION_CAP, 0.5), SFX_DURATION_CAP);
      return { ok: true, amount: soundEffectsStars(seconds) };
    },
    async generate(body) {
      const mod = moderatePrompt(body?.text);
      if (!mod.ok) throw { status: 400, error: mod.error };
      const durationSeconds = Math.min(Math.max(Number(body?.durationSeconds) || SFX_DURATION_CAP, 0.5), SFX_DURATION_CAP);
      const audio = await generateElevenLabsSoundEffects({ text: mod.prompt, durationSeconds });
      return { audio, promptForRecord: mod.prompt };
    },
  },
};

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  // GET ?tool=<id> returns the real, currently-configured credit cost for
  // that tool — read straight from CREDIT_COSTS, the same lookup
  // deductCredits() uses, so the UI can never drift from what's actually
  // charged. No auth needed. Each tool has exactly one price (no tier
  // selector — see file header), but the shape stays { pricing: {...} } to
  // match api/image-tools.js's GET response shape.
  if (req.method === 'GET') {
    const tool = req.query?.tool;
    if (!tool || !TOOLS[tool]) {
      return res.status(400).json({ error: 'A valid ?tool= is required.' });
    }
    const body = { pricing: { standard: CREDIT_COSTS[TOOLS[tool].creditType] } };
    if (tool === 'textToSpeech') {
      // `standard` is the price at the character cap; the page shows the live price as the user types.
      body.perThousandChars = starsForUsd(SOUND_COSTS.textToSpeech.usdPerThousandChars);
      body.maxChars = TTS_CHAR_CAP;
    }
    return res.status(200).json(body);
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const identity = await resolveIdentity(req);
  if (!identity) return res.status(401).json({ error: 'Sign in to generate audio.' });
  if (await limited(req, res, `gen:${identity.userId}`, { windowSeconds: 60, max: 20 })) return;

  const { tool } = req.body || {};
  const cfg = TOOLS[tool];
  if (!cfg) return res.status(400).json({ error: 'A valid tool is required.' });

  const priced = cfg.cost(req.body);
  if (!priced.ok) return res.status(priced.status).json({ error: priced.error });

  const quota = await reserveAudioQuota(identity.userId);
  if (quota.result !== 'OK') return res.status(429).json({ error: 'Generation capacity is unavailable. Please try again later.' });

  const charge = await deductCreditsAmount(identity.userId, priced.amount, cfg.creditType);
  if (!charge.success) {
    await releaseAudioQuota(identity.userId);
    return res.status(402).json({ error: `Not enough credits (${charge.amount || 1} required for ${tool})` });
  }

  const db = getSupabase();
  const { data: row } = await db.from('generations').insert({
    user_id: identity.userId,
    type: 'audio',
    status: 'pending',
    prompt: (req.body?.text || '').toString().slice(0, 2000) || tool,
    credits_spent: charge.amount,
  }).select('id').single();

  try {
    const { audio, promptForRecord } = await cfg.generate(req.body);
    if (promptForRecord) {
      await db.from('generations').update({ prompt: promptForRecord }).eq('id', row?.id);
    }

    // rehostFalResult() retries the source fetch once and only falls back to
    // fal.ai's direct URL once that source has been confirmed reachable (an
    // upload-side hiccup on our end); if the source itself is dead, it
    // throws FAL_RESULT_UNREACHABLE, which the catch below turns into a
    // refund and an honest error instead of a confusing generic one.
    const url = await rehostFalResult(audio.url, identity.userId, 'audio', `sound-tools:${tool}`);
    await db.from('generations').update({ status: 'complete', output_url: url }).eq('id', row?.id);

    return res.status(200).json({
      audioUrl: url,
      credits_deducted: charge.amount,
    });
  } catch (err) {
    // cfg.generate() throws { status, error } for validation failures (bad
    // input, never charged for the fal.ai call) — those still need the
    // credit refunded since deductCredits() already ran above.
    console.error(`[sound-tools:${tool}] generation failed —`, err?.message || err?.error || err);
    await refundCredits(identity.userId, charge.amount, row?.id ?? null);
    await releaseAudioQuota(identity.userId);
    await db.from('generations').update({ status: 'failed' }).eq('id', row?.id);
    if (err?.status && err?.error) {
      return res.status(err.status).json({ error: err.error });
    }
    const errorText = err?.code === 'FAL_RESULT_UNREACHABLE'
      ? "The generated audio could not be retrieved. Please try again — you haven't been charged."
      : publicErrorMessage(err, 'Audio generation failed. Your credits have been refunded.');
    return res.status(502).json({ error: errorText });
  }
}
