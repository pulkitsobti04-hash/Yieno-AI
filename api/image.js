/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/image.js — POST { prompt, aspectRatio, resolution } → generates an image via Kie.ai
// (Flux 2 Pro) with Cloudflare Workers AI fallback and returns stored image URL.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { generateKieImage } from './_lib/kie.js';
import { generateImage } from './_lib/cloudflare.js';
import { enhanceGenerationPrompt } from './_lib/groq.js';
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

  const enhancedPrompt = await enhanceGenerationPrompt(prompt, req.body?.style || 'Photo');

  const supabase = getSupabase();
  const { data: pendingRow } = await supabase.from('generations').insert({
    user_id: userId,
    type: 'image',
    status: 'pending',
    prompt: enhancedPrompt,
    credits_spent: deducted.amount,
  }).select('id').single();

  try {
    let url = null;
    try {
      const kieResult = await generateKieImage({
        prompt: enhancedPrompt,
        aspectRatio: req.body?.aspect_ratio || req.body?.aspectRatio || '1:1',
        resolution: req.body?.resolution || '1K',
        model: req.body?.model || 'flux-2/pro-text-to-image',
      });
      if (kieResult?.imageUrl) {
        try {
          const imgRes = await fetch(kieResult.imageUrl);
          if (imgRes.ok) {
            const arrBuf = await imgRes.arrayBuffer();
            const buffer = Buffer.from(arrBuf);
            const contentType = imgRes.headers.get('content-type') || 'image/png';
            const ext = contentType.includes('jpeg') || contentType.includes('jpg') ? 'jpg' : 'png';
            const key = generationKey(userId, 'image', ext);
            url = await uploadBuffer(buffer, key, contentType);
          } else {
            url = kieResult.imageUrl;
          }
        } catch {
          url = kieResult.imageUrl;
        }
      }
    } catch (kieErr) {
      console.warn('Kie.ai image generation fallback to Cloudflare:', kieErr.message);
      const { base64, mimeType } = await generateImage(enhancedPrompt, { steps: 8 });
      const buffer = Buffer.from(base64, 'base64');
      const ext = mimeType.includes('jpeg') ? 'jpg' : mimeType.split('/')[1] || 'png';
      const key = generationKey(userId, 'image', ext);
      url = await uploadBuffer(buffer, key, mimeType);
    }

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
