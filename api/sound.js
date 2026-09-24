/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/sound.js — POST { lyrics, style, prompt, instrumental, quality } →
// generates a music clip via the fal.ai model tied to `quality` and returns
// a permanently-hosted audio URL. The real model names never appear in any
// response this handler sends — see QUALITY_TIERS below and
// api/_lib/falai.js for the confirmed model IDs/pricing/schema per tier.
//
// Standard (MiniMax Music v1.5) and Premium Quality (ElevenLabs Music) take
// genuinely different real inputs — Standard needs real lyrics AND a
// separate style/genre field, Premium takes one free-text prompt (see
// api/_lib/falai.js's file-header comment) — so this handler reads both
// shapes from the body rather than forcing one field name across both.
//
// Same control flow as api/image.js: deduct-upfront, refund-on-failure, no
// fallback to a different model if the selected tier's fal.ai call fails.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveAudioQuota, releaseAudioQuota, CREDIT_COSTS } from './_lib/credits.js';
import { generateMiniMaxMusic, generateElevenLabsMusic } from './_lib/falai.js';
import { rehostFalResult } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

const QUALITY_TIERS = {
  standard: { creditType: 'createMusic', generate: (a) => generateMiniMaxMusic({ lyrics: a.lyrics, style: a.style }) },
  premium:  { creditType: 'createMusicPremium', generate: (a) => generateElevenLabsMusic({ prompt: a.prompt, instrumental: a.instrumental }) },
};

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  // GET returns the real, currently-configured credit cost per quality tier
  // — same pattern as api/image.js's GET handler, reading straight from
  // CREDIT_COSTS so the Create Music selector UI can never drift from what's
  // actually charged. No auth needed: it's pricing, not user data.
  if (req.method === 'GET') {
    const pricing = Object.fromEntries(
      Object.entries(QUALITY_TIERS).map(([tier, { creditType }]) => [tier, CREDIT_COSTS[creditType]])
    );
    res.status(200).json({ pricing });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to generate music.' });
    return;
  }
  const { userId } = identity;

  const qualityKey = req.body?.quality || 'standard';
  const tier = QUALITY_TIERS[qualityKey];
  if (!tier) {
    res.status(400).json({ error: `Unknown quality "${qualityKey}".` });
    return;
  }

  // Each tier has its own required real fields (see file header) — validate
  // and moderate whichever ones this tier actually uses, and build one
  // combined string for the `generations.prompt` column / moderation check.
  let generateArgs;
  let promptForRecord;
  if (qualityKey === 'standard') {
    const lyricsMod = moderatePrompt(req.body?.lyrics);
    if (!lyricsMod.ok) return res.status(400).json({ error: `Lyrics: ${lyricsMod.error}` });
    const styleMod = moderatePrompt(req.body?.style);
    if (!styleMod.ok) return res.status(400).json({ error: `Style: ${styleMod.error}` });
    if (lyricsMod.prompt.length < 10) return res.status(400).json({ error: 'Lyrics must be at least 10 characters.' });
    if (styleMod.prompt.length < 10) return res.status(400).json({ error: 'Style description must be at least 10 characters.' });
    generateArgs = { lyrics: lyricsMod.prompt, style: styleMod.prompt };
    promptForRecord = `${lyricsMod.prompt}\n\n[style] ${styleMod.prompt}`;
  } else {
    const mod = moderatePrompt(req.body?.prompt);
    if (!mod.ok) return res.status(400).json({ error: mod.error });
    generateArgs = { prompt: mod.prompt, instrumental: !!req.body?.instrumental };
    promptForRecord = mod.prompt;
  }

  let quota;
  try {
    quota = await reserveAudioQuota(userId);
  } catch (err) {
    res.status(503).json({ error: 'Generation quota system unavailable' });
    return;
  }
  if (quota.result === 'USER_CAP') {
    res.status(429).json({ error: 'Daily generation limit reached. Try again tomorrow.' });
    return;
  }
  if (quota.result === 'GLOBAL_CAP') {
    res.status(503).json({ error: 'High demand right now — capacity resets at midnight UTC. Please try again shortly.' });
    return;
  }

  let deducted;
  try {
    deducted = await deductCredits(userId, tier.creditType);
  } catch (err) {
    await releaseAudioQuota(userId);
    res.status(503).json({ error: 'Credits system unavailable' });
    return;
  }
  if (!deducted.success) {
    await releaseAudioQuota(userId);
    res.status(402).json({ error: 'Not enough credits' });
    return;
  }

  const supabase = getSupabase();
  const { data: pendingRow } = await supabase.from('generations').insert({
    user_id: userId,
    type: 'audio',
    status: 'pending',
    prompt: promptForRecord,
    credits_spent: deducted.amount,
  }).select('id').single();

  try {
    const audio = await tier.generate(generateArgs);
    // rehostFalResult() retries the source fetch once and only falls back to
    // fal.ai's direct URL once that source has been confirmed reachable (an
    // upload-side hiccup on our end); if the source itself is dead, it
    // throws FAL_RESULT_UNREACHABLE, which the catch below turns into a
    // refund and an honest error instead of a silent charge.
    const url = await rehostFalResult(audio.url, userId, 'audio', 'sound');

    await supabase.from('generations')
      .update({ status: 'complete', output_url: url })
      .eq('id', pendingRow?.id);

    res.status(200).json({
      audioUrl: url,
      credits_deducted: deducted.amount,
    });
  } catch (err) {
    console.error('[fal.ai Music Generation Error]:', err?.message || err);
    await refundCredits(userId, deducted.amount, pendingRow?.id ?? null);
    await releaseAudioQuota(userId);
    await supabase.from('generations').update({ status: 'failed' }).eq('id', pendingRow?.id);
    const errorText = err?.code === 'FAL_RESULT_UNREACHABLE'
      ? "The generated music could not be retrieved. Please try again — you haven't been charged."
      : (typeof err?.message === 'string' ? err.message : (typeof err === 'string' ? err : 'Music generation failed. Credits refunded.'));
    res.status(502).json({
      error: errorText,
    });
  }
}
