/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/video.js — POST { prompt } → submits a Veo video job and returns
// { operationId } to poll via /api/video-status. Vercel serverless (Node).
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, releaseDailyBudget, reserveDailyBudget } from './_lib/credits.js';
import { submitVideo } from './_lib/gemini.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identityInfo = await resolveIdentity(req);
  if (!identityInfo) {
    res.status(401).json({ error: 'Missing identity (sign in or anonymous id required)' });
    return;
  }
  const { identity } = identityInfo;

  const mod = moderatePrompt(req.body?.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }
  const prompt = mod.prompt;

  let budget;
  try {
    budget = await reserveDailyBudget(identity, 'video');
  } catch (err) {
    res.status(503).json({ error: 'Generation budget system unavailable' });
    return;
  }
  if (budget.result === 'USER_CAP') {
    res.status(429).json({ error: 'Daily generation limit reached. Try again tomorrow.' });
    return;
  }
  if (budget.result === 'BUDGET_CAP') {
    res.status(503).json({ error: 'NovaMorph has hit its daily generation budget. Try again tomorrow.' });
    return;
  }

  let deducted;
  try {
    deducted = await deductCredits(identity, 'video');
  } catch (err) {
    await releaseDailyBudget(identity, budget.estCost);
    res.status(503).json({ error: 'Credits system unavailable' });
    return;
  }
  if (!deducted.success) {
    await releaseDailyBudget(identity, budget.estCost);
    res.status(402).json({ error: 'Not enough credits' });
    return;
  }

  try {
    const { operationName } = await submitVideo(prompt);

    await getSupabase().from('generations').insert({
      identity,
      type: 'video',
      status: 'processing',
      prompt,
      operation_id: operationName,
      cost_usd: budget.estCost,
      credits_cost: deducted.amount,
    });

    res.status(202).json({
      job_id: operationName,
      status: 'processing',
      estimated_seconds: 60,
      poll_url: `/api/video-status?id=${encodeURIComponent(operationName)}`,
    });
  } catch (err) {
    await refundCredits(identity, deducted.amount);
    await releaseDailyBudget(identity, budget.estCost);
    res.status(500).json({ error: 'Video generation failed to start. Credits refunded.' });
  }
}
