/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/image.js — POST { prompt, aspectRatio, resolution, quality } →
// generates an image via the fal.ai model tied to `quality` and returns a
// permanently-hosted image URL. The real model names never appear in any
// response this handler sends — see QUALITY_TIERS below and
// api/_lib/falai.js for the confirmed model IDs/pricing/schema per tier.
//
// Each tier deducts its own real credit cost and calls its own dedicated
// model function directly — there is no fallback to a different model if
// the selected tier's fal.ai call fails; the request just fails (with
// credits refunded, same as any other generation failure) so a user is
// never silently charged for a tier they didn't get.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt, IMAGE_PROMPT_MAX_SERVER } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota, CREDIT_COSTS } from './_lib/credits.js';
import { generateNanoBananaImage, generateGptImage, generateGrokImage, generateFluxImage } from './_lib/falai.js';
import { enhanceGenerationPrompt } from './_lib/groq.js';
import { rehostFalResult } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

const QUALITY_TIERS = {
  standard: { creditType: 'image', generate: (a) => generateNanoBananaImage(a) },
  premium:  { creditType: 'imagePremium', generate: (a) => generateNanoBananaImage({ ...a, premium: true }) },
  sharp:    { creditType: 'imageSharp', generate: (a) => generateGptImage(a) },
  creative: { creditType: 'imageCreative', generate: (a) => generateGrokImage(a) },
  studio:   { creditType: 'imageStudio', generate: (a) => generateFluxImage(a) },
};

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  // GET returns the real, currently-configured credit cost per quality tier
  // — read straight from CREDIT_COSTS (the same table deductCredits() reads)
  // so the Create Image selector UI can never drift from what's actually
  // charged. No auth needed: it's pricing, not user data.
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
    res.status(401).json({ error: 'Sign in to generate images.' });
    return;
  }
  const { userId } = identity;

  const mod = moderatePrompt(req.body?.prompt, IMAGE_PROMPT_MAX_SERVER);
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

  const qualityKey = req.body?.quality || 'standard';
  const tier = QUALITY_TIERS[qualityKey];
  if (!tier) {
    await releaseImageQuota(userId);
    res.status(400).json({ error: `Unknown quality "${qualityKey}".` });
    return;
  }

  let deducted;
  try {
    deducted = await deductCredits(userId, tier.creditType);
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
    const resolutionMap = { '1K': '1K', '2K': '2K', '4K': '4K', '8K': '4K' };
    const resolution = resolutionMap[req.body?.resolution] || '1K';
    const images = await tier.generate({
      prompt: enhancedPrompt,
      aspectRatio: req.body?.aspect_ratio || req.body?.aspectRatio || 'auto',
      resolution,
    });

    const falImageUrl = images[0].url;
    // rehostFalResult() retries the source fetch once and only falls back to
    // fal.ai's direct URL once that source has been confirmed reachable (an
    // upload-side hiccup on our end); if the source itself is dead, it
    // throws FAL_RESULT_UNREACHABLE, which the catch below turns into a
    // refund and an honest error instead of a silent charge.
    const url = await rehostFalResult(falImageUrl, userId, 'image');

    await supabase.from('generations')
      .update({ status: 'complete', output_url: url })
      .eq('id', pendingRow?.id);

    res.status(200).json({
      imageUrl: url,
      credits_deducted: deducted.amount,
      near_capacity: quota.nearCapacity,
    });
  } catch (err) {
    console.error('[fal.ai Image Generation Error]:', err?.message || err);
    await refundCredits(userId, deducted.amount, pendingRow?.id ?? null);
    await releaseImageQuota(userId);
    await supabase.from('generations').update({ status: 'failed' }).eq('id', pendingRow?.id);
    const errorText = err?.code === 'FAL_RESULT_UNREACHABLE'
      ? "The generated image could not be retrieved. Please try again — you haven't been charged."
      : (typeof err?.message === 'string' ? err.message : (typeof err === 'string' ? err : 'Image generation failed. Credits refunded.'));
    res.status(502).json({
      error: errorText,
    });
  }
}
