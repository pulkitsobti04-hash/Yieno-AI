/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/image.js — POST { prompt } → generates an image via Gemini and
// returns a stored, permanent URL. Vercel serverless (Node).
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveDailyBudget, releaseDailyBudget } from './_lib/credits.js';
import { generateImage } from './_lib/gemini.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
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
    budget = await reserveDailyBudget(identity, 'image');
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
    deducted = await deductCredits(identity, 'image');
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
    const { base64, mimeType } = await generateImage(prompt);
    const buffer = Buffer.from(base64, 'base64');
    const ext = mimeType.includes('jpeg') ? 'jpg' : mimeType.split('/')[1] || 'png';
    const key = generationKey(identity, 'image', ext);
    const url = await uploadBuffer(buffer, key, mimeType);

    await getSupabase().from('generations').insert({
      identity,
      type: 'image',
      status: 'complete',
      prompt,
      url,
      cost_usd: budget.estCost,
      credits_cost: deducted.amount,
    });

    res.status(200).json({ imageUrl: url, credits_deducted: deducted.amount });
  } catch (err) {
    await refundCredits(identity, deducted.amount);
    await releaseDailyBudget(identity, budget.estCost);
    res.status(500).json({ error: 'Image generation failed. Credits refunded.' });
  }
}
