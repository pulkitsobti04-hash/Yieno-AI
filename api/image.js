/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/image.js — POST { prompt } → generates an image via Cloudflare
// Workers AI (free tier) and returns a stored, permanent URL. Vercel
// serverless (Node). Requires a signed-in user (see api/_lib/identify.js).
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { generateImage } from './_lib/cloudflare.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to generate images.' });
    return;
  }
  const { userId } = identity;

  const mod = moderatePrompt(req.body?.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }
  const prompt = mod.prompt;

  let quota;
  try {
    quota = await reserveImageQuota(userId);
  } catch (err) {
    res.status(503).json({ error: 'Generation quota system unavailable' });
    return;
  }
  if (quota.result === 'USER_CAP') {
    res.status(429).json({ error: 'Daily generation limit reached. Try again tomorrow.' });
    return;
  }
  if (quota.result === 'GLOBAL_CAP') {
    // Never take money for capacity that can't be delivered — this is a
    // demand-driven, resets-daily limit, not a broken feature, so the
    // message says so rather than reading like an outage.
    res.status(503).json({ error: 'High demand right now — capacity resets at midnight UTC. Please try again shortly.' });
    return;
  }

  let deducted;
  try {
    deducted = await deductCredits(userId, 'image');
  } catch (err) {
    await releaseImageQuota(userId);
    res.status(503).json({ error: 'Credits system unavailable' });
    return;
  }
  if (!deducted.success) {
    await releaseImageQuota(userId);
    res.status(402).json({ error: 'Not enough credits' });
    return;
  }

  const supabase = getSupabase();
  const { data: pendingRow } = await supabase.from('generations').insert({
    user_id: userId,
    type: 'image',
    status: 'pending',
    prompt,
    credits_spent: deducted.amount,
  }).select('id').single();

  try {
    const { base64, mimeType } = await generateImage(prompt);
    const buffer = Buffer.from(base64, 'base64');
    const ext = mimeType.includes('jpeg') ? 'jpg' : mimeType.split('/')[1] || 'png';
    const key = generationKey(userId, 'image', ext);
    const url = await uploadBuffer(buffer, key, mimeType);

    await supabase.from('generations')
      .update({ status: 'complete', output_url: url })
      .eq('id', pendingRow?.id);

    res.status(200).json({
      imageUrl: url,
      credits_deducted: deducted.amount,
      near_capacity: quota.nearCapacity,
    });
  } catch (err) {
    await refundCredits(userId, deducted.amount, pendingRow?.id ?? null);
    await releaseImageQuota(userId);
    await supabase.from('generations').update({ status: 'failed' }).eq('id', pendingRow?.id);
    res.status(500).json({ error: 'Image generation failed. Credits refunded.' });
  }
}
