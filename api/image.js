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
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt, IMAGE_PROMPT_MAX_SERVER } from './_lib/moderate.js';
import { deductCreditsAmount, refundCredits, reserveImageQuota, releaseImageQuota, CREDIT_COSTS } from './_lib/credits.js';
import { generateNanoBananaImage, generateGptImage, generateGrokImage, generateFluxImage } from './_lib/falai.js';
import { enhanceGenerationPrompt } from './_lib/groq.js';
import { rehostFalResult } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';
import { publicErrorMessage } from './_lib/publicError.js';

const QUALITY_TIERS = {
  standard: { creditType: 'image', generate: (a) => generateNanoBananaImage(a) },
  premium:  { creditType: 'imagePremium', generate: (a) => generateNanoBananaImage({ ...a, premium: true }) },
  sharp:    { creditType: 'imageSharp', generate: (a) => generateGptImage(a) },
  creative: { creditType: 'imageCreative', generate: (a) => generateGrokImage(a) },
  studio:   { creditType: 'imageStudio', generate: (a) => generateFluxImage(a) },
};

// ── Output resolution ───────────────────────────────────────────────────
// The "2K / 4K" buttons. A resolution is only real for the models whose API takes one: the two
// Nano Banana tiers. GPT Image, FLUX and Grok have fixed output sizes here, so for them the
// request's resolution is ignored and costs nothing extra. Credits: 2K is the model's base price,
// 4K is +1 on top of it. "8K" is NOT offered: no model wired here produces it (the old code
// quietly sent it to the provider as 4K while the screen promised +2 credits for 8K).
export const IMAGE_RESOLUTION_EXTRA = { '1K': 0, '2K': 0, '4K': 1 };
export const IMAGE_RESOLUTION_QUALITIES = ['standard', 'premium'];

/**
 * What a request costs and what the provider is asked for.
 * @returns {{ ok: true, creditType: string, extra: number, providerResolution: string|null } | { ok: false, error: string }}
 */
export function resolveImageCharge(qualityKey, requestedResolution) {
  const tier = QUALITY_TIERS[qualityKey];
  if (!tier) return { ok: false, error: `Unknown quality "${qualityKey}".` };
  const supported = IMAGE_RESOLUTION_QUALITIES.includes(qualityKey);
  if (requestedResolution === '8K') return { ok: false, error: '8K is not available. Choose 2K or 4K.' };
  if (requestedResolution != null && requestedResolution !== '' && !(requestedResolution in IMAGE_RESOLUTION_EXTRA)) {
    return { ok: false, error: 'Unknown resolution. Choose 2K or 4K.' };
  }
  if (!supported) return { ok: true, creditType: tier.creditType, extra: 0, providerResolution: null };
  const res = requestedResolution || '1K';
  return { ok: true, creditType: tier.creditType, extra: IMAGE_RESOLUTION_EXTRA[res], providerResolution: res };
}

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
    res.status(200).json({
      pricing,
      resolution: { tiers: ['2K', '4K'], extra: { '2K': 0, '4K': 1 }, supportedQualities: IMAGE_RESOLUTION_QUALITIES },
    });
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
  if (await limited(req, res, `gen:${userId}`, { windowSeconds: 60, max: 20 })) return;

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
  const charge = resolveImageCharge(qualityKey, req.body?.resolution);
  if (!tier || !charge.ok) {
    await releaseImageQuota(userId);
    res.status(400).json({ error: charge.error || `Unknown quality "${qualityKey}".` });
    return;
  }

  let deducted;
  try {
    deducted = await deductCreditsAmount(userId, (CREDIT_COSTS[charge.creditType] ?? 1) + charge.extra, charge.creditType);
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
    const images = await tier.generate({
      prompt: enhancedPrompt,
      aspectRatio: req.body?.aspect_ratio || req.body?.aspectRatio || 'auto',
      ...(charge.providerResolution ? { resolution: charge.providerResolution } : {}),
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
      : publicErrorMessage(err, 'Image generation failed. Your credits have been refunded.');
    res.status(502).json({
      error: errorText,
    });
  }
}
