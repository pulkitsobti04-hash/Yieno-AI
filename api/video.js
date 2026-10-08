/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video.js — Text to Video.
//
//   GET                                   → { models: [...] } per-model credit prices
//   POST { model, prompt, aspectRatio, withAudio, soundType, soundPrompt }
//                                         → 202 { generationId, credits_deducted }
//   (then poll GET /api/video-status?generationId=… — see api/video-status.js)
//
// Prices come straight from VIDEO_MODELS in api/_lib/credits.js (the same
// table that is charged), so the UI can never drift from the bill. The
// provider's name never appears in any response. Job creation, billing order
// and refunds live in api/_lib/videoJobs.js.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { VIDEO_MODELS, VIDEO_SOUND_CREDITS, VIDEO_ASPECT_RATIOS, isVideoMusicEnabled, isVideoModelEnabled } from './_lib/credits.js';
import { startVideo, resolveStaleVideoJobs, publicVideoModel } from './_lib/videoJobs.js';
import { getSupabase } from './_lib/supabase.js';

// A user can have at most this many unfinished video jobs at once — stops a
// double-click or a second tab from queueing duplicate paid generations.
const MAX_PENDING_PER_USER = 2;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method === 'GET') {
    res.status(200).json({
      models: Object.keys(VIDEO_MODELS).map(publicVideoModel),
      soundCredits: VIDEO_SOUND_CREDITS,
      musicEnabled: isVideoMusicEnabled(),
      aspectRatios: VIDEO_ASPECT_RATIOS,
    });
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to generate videos.' });
    return;
  }
  const { userId } = identity;

  const body = req.body || {};
  const model = body.model;
  if (typeof model !== 'string' || !VIDEO_MODELS[model]) {
    res.status(400).json({ error: 'Choose a valid video model.' });
    return;
  }
  if (!isVideoModelEnabled(model)) {
    res.status(400).json({ error: 'This model is currently unavailable. Please choose another.' });
    return;
  }
  const mod = moderatePrompt(body.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }
  const withAudio = body.withAudio === true;
  const soundType = body.soundType === 'music' ? 'music' : 'effects';

  // The sound prompt only matters for sound-feature models with audio on.
  let soundPrompt = '';
  if (VIDEO_MODELS[model].audioMode === 'sound-feature' && withAudio && body.soundPrompt) {
    const sMod = moderatePrompt(body.soundPrompt);
    if (!sMod.ok) {
      res.status(400).json({ error: `Sound: ${sMod.error}` });
      return;
    }
    soundPrompt = sMod.prompt;
  }

  // Settle this user's own abandoned jobs first (refunds stuck credits).
  await resolveStaleVideoJobs(userId);

  try {
    const { count, error } = await getSupabase()
      .from('generations').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('type', 'video').eq('status', 'pending');
    if (error) throw error;
    if ((count ?? 0) >= MAX_PENDING_PER_USER) {
      res.status(429).json({ error: 'You already have videos generating. Wait for them to finish before starting another.' });
      return;
    }
  } catch (err) {
    console.error('[video] pending-job check failed —', err?.message || err);
    res.status(503).json({ error: 'Video service unavailable right now. You have not been charged.' });
    return;
  }

  const result = await startVideo({
    userId, model, prompt: mod.prompt,
    aspectRatio: body.aspectRatio || '16:9',
    withAudio, soundType, soundPrompt,
  });
  if (!result.ok) {
    res.status(result.httpStatus).json({ error: result.error });
    return;
  }
  res.status(202).json({ generationId: result.generationId, credits_deducted: result.credits_deducted });
}
