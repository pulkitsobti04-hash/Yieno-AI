/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/sound.js — Create Music. Two-step (submit-then-poll) because a song
// can't finish inside one request: measured live, Standard (MiniMax Music
// v1.5) takes ~89s and Premium (ElevenLabs Music) ~14s, against a 30s
// function limit.
//
//   GET                       → { pricing: { standard, premium } }
//   POST { quality, lyrics, style, prompt, instrumental }
//                             → 202 { generationId, credits_deducted }
//   (then poll GET /api/sound-status?generationId=… — see api/sound-status.js)
//
// The real model names never appear in any response — see QUALITY_TIERS
// below and api/_lib/falai.js for the confirmed model IDs/pricing/schema per
// tier. Standard and Premium Quality take genuinely different real inputs
// (Standard: real lyrics AND a separate style/genre field; Premium: one
// free-text prompt), so this handler reads both shapes from the body.
//
// Billing is unchanged from the synchronous Image pattern — deduct-upfront,
// refund-on-failure, no fallback to a different model — except that the
// "failure" can now happen later, inside api/_lib/soundJobs.js, which owns
// the pending → complete/failed transition (and its idempotent refund).
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveAudioQuota, releaseAudioQuota, CREDIT_COSTS } from './_lib/credits.js';
import { startMiniMaxMusic, startElevenLabsMusic, cancelFalJob } from './_lib/falai.js';
import { resolveStaleJobs } from './_lib/soundJobs.js';
import { getSupabase } from './_lib/supabase.js';

const QUALITY_TIERS = {
  standard: { creditType: 'createMusic', start: (a) => startMiniMaxMusic({ lyrics: a.lyrics, style: a.style }) },
  premium:  { creditType: 'createMusicPremium', start: (a) => startElevenLabsMusic({ prompt: a.prompt, instrumental: a.instrumental }) },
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
  if (await limited(req, res, `gen:${identity.userId}`, { windowSeconds: 60, max: 20 })) return;

  const qualityKey = req.body?.quality || 'standard';
  const tier = QUALITY_TIERS[qualityKey];
  if (!tier) {
    res.status(400).json({ error: `Unknown quality "${qualityKey}".` });
    return;
  }

  // Each tier has its own required real fields (see file header) — validate
  // and moderate whichever ones this tier actually uses, and build one
  // combined string for the `generations.prompt` column / moderation check.
  let startArgs;
  let promptForRecord;
  if (qualityKey === 'standard') {
    const lyricsMod = moderatePrompt(req.body?.lyrics);
    if (!lyricsMod.ok) return res.status(400).json({ error: `Lyrics: ${lyricsMod.error}` });
    const styleMod = moderatePrompt(req.body?.style);
    if (!styleMod.ok) return res.status(400).json({ error: `Style: ${styleMod.error}` });
    if (lyricsMod.prompt.length < 10) return res.status(400).json({ error: 'Lyrics must be at least 10 characters.' });
    if (lyricsMod.prompt.length > 600) return res.status(400).json({ error: 'Lyrics must be 600 characters or fewer.' });
    if (styleMod.prompt.length < 10) return res.status(400).json({ error: 'Style description must be at least 10 characters.' });
    startArgs = { lyrics: lyricsMod.prompt, style: styleMod.prompt };
    promptForRecord = `${lyricsMod.prompt}\n\n[style] ${styleMod.prompt}`;
  } else {
    const mod = moderatePrompt(req.body?.prompt);
    if (!mod.ok) return res.status(400).json({ error: mod.error });
    startArgs = { prompt: mod.prompt, instrumental: !!req.body?.instrumental };
    promptForRecord = mod.prompt;
  }

  // Settle any of this user's own abandoned jobs first (closed the tab
  // mid-generation and never came back): refunds a stuck credit, or files a
  // finished track into their Library. Best-effort — never blocks or fails
  // this request.
  await resolveStaleJobs(userId);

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

  // Refunds + releases + marks the row failed. Used only for failures that
  // happen right here in the submit step (before any job exists to settle).
  const abort = async (logLabel, err, clientMessage) => {
    console.error(`[fal.ai Music Submit Error] ${logLabel}:`, err?.message || err);
    await refundCredits(userId, deducted.amount, pendingRow?.id ?? null);
    await releaseAudioQuota(userId);
    if (pendingRow?.id) await supabase.from('generations').update({ status: 'failed' }).eq('id', pendingRow.id);
    res.status(502).json({ error: clientMessage });
  };

  let job;
  try {
    job = await tier.start(startArgs);
  } catch (err) {
    return abort('submit', err, 'Music generation failed to start. Your credits have been refunded.');
  }

  // Without the saved handle nothing could ever finish or refund this job —
  // so if that write fails, cancel it at the provider and refund now.
  if (!pendingRow?.id) {
    await cancelFalJob(job.cancelUrl);
    return abort('no generation row', new Error('generations insert failed'), 'Music generation failed to start. Your credits have been refunded.');
  }
  const { error: saveErr } = await supabase.from('generations')
    .update({ provider_job: { tier: qualityKey, requestId: job.requestId, statusUrl: job.statusUrl, responseUrl: job.responseUrl, cancelUrl: job.cancelUrl } })
    .eq('id', pendingRow.id);
  if (saveErr) {
    await cancelFalJob(job.cancelUrl);
    return abort('save provider_job', saveErr, 'Music generation failed to start. Your credits have been refunded.');
  }

  res.status(202).json({
    generationId: pendingRow.id,
    credits_deducted: deducted.amount,
  });
}
