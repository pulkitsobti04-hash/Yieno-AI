/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video.js — POST { prompt, aspectRatio, duration, model } → initiates HD Video Generation
// via Sharpii.ai and returns task status for asynchronous polling.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits } from './_lib/credits.js';
import { createVideoGeneration } from './_lib/sharpii.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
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

  const mod = moderatePrompt(req.body?.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }
  const prompt = mod.prompt;

  let deducted;
  try {
    deducted = await deductCredits(userId, 'video');
  } catch (err) {
    res.status(503).json({ error: 'Credits system unavailable' });
    return;
  }
  if (!deducted.success) {
    res.status(402).json({ error: `Not enough credits. Video generation requires ${deducted.amount || 25} credits.` });
    return;
  }

  const aspectRatio = req.body?.aspectRatio || req.body?.aspect_ratio || '16:9';
  const duration = Number(req.body?.duration) || 5;
  const model = req.body?.model || 'kling-v2.6-pro-t2v';
  const imageUrl = req.body?.imageUrl || req.body?.image_url || req.body?.sourceImage || req.body?.startFrame || null;
  const startFrame = req.body?.startFrame || req.body?.start_frame || null;
  const endFrame = req.body?.endFrame || req.body?.end_frame || null;
  const negativePrompt = req.body?.negativePrompt || req.body?.negative_prompt || null;

  const supabase = getSupabase();
  let pendingRow = null;
  try {
    const { data } = await supabase.from('generations').insert({
      user_id: userId,
      type: 'video',
      status: 'pending',
      prompt,
      credits_spent: deducted.amount,
    }).select('id').single();
    pendingRow = data;
  } catch (e) {
    // Non-fatal if table insert fails, proceed with task
    console.error('Failed to log pending generation row:', e.message);
  }

  try {
    const result = await createVideoGeneration({
      prompt,
      model,
      aspectRatio,
      duration,
      imageUrl,
      startFrame,
      endFrame,
      negativePrompt,
    });

    if (pendingRow?.id) {
      await supabase.from('generations').update({
        metadata: {
          task_id: result.taskId,
          aspect_ratio: aspectRatio,
          duration,
          model: result.model || model,
        }
      }).eq('id', pendingRow.id);
    }

    res.status(200).json({
      ok: true,
      taskId: result.taskId,
      generationId: pendingRow?.id || null,
      status: result.status,
      pollingUrl: result.pollingUrl,
      creditsSpent: deducted.amount,
    });
  } catch (err) {
    console.error('Video generation initiation failed:', err);
    await refundCredits(userId, deducted.amount, pendingRow?.id);
    if (pendingRow?.id) {
      await supabase.from('generations').update({ status: 'failed' }).eq('id', pendingRow.id);
    }
    res.status(502).json({
      error: err.message || 'Failed to submit video generation request to engine.',
    });
  }
}
