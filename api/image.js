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
import { imageGenerateStars } from './_lib/falCosts.js';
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

// ── Output resolution ───────────────────────────────────────────────────────────────
// The "2K / 4K" buttons. A resolution is only real for the models whose API takes one: the two
// Nano Banana tiers. GPT Image, FLUX and Grok have fixed output sizes here, so for them the
// request's resolution is ignored and costs nothing extra. Each resolution is priced from that
// model's REAL fal cost (api/_lib/falCosts.js) — there is no flat "+1 for 4K" any more.
// "8K" is NOT offered: no model wired here produces it.
export const IMAGE_RESOLUTIONS = ['1K', '2K', '4K'];
export const IMAGE_RESOLUTION_QUALITIES = ['standard', 'premium'];
const UI_RESOLUTIONS = ['2K', '4K']; // what the studio offers; 2K is its default

/**
 * What a request costs and what the provider is asked for.
 * `stars` is the exact charge. `extra` = stars minus the tier's CREDIT_COSTS entry (kept so older callers
 * that add `extra` to CREDIT_COSTS[creditType] still get the right total).
 * @returns {{ ok: true, creditType: string, stars: number, extra: number, providerResolution: string|null } | { ok: false, error: string }}
 */
export function resolveImageCharge(qualityKey, requestedResolution) {
  const tier = QUALITY_TIERS[qualityKey];
  if (!tier) return { ok: false, error: `Unknown quality "${qualityKey}".` };
  const supported = IMAGE_RESOLUTION_QUALITIES.includes(qualityKey);
  if (requestedResolution === '8K') return { ok: false, error: '8K is not available. Choose 2K or 4K.' };
  if (requestedResolution != null && requestedResolution !== '' && !IMAGE_RESOLUTIONS.includes(requestedResolution)) {
    return { ok: false, error: 'Unknown resolution. Choose 2K or 4K.' };
  }
  const res = supported ? (requestedResolution || '1K') : null;
  const stars = imageGenerateStars(qualityKey, res || '1K');
  return { ok: true, creditType: tier.creditType, stars, extra: stars - (CREDIT_COSTS[tier.creditType] ?? stars), providerResolution: res };
}

/** The finished image price table the studio reads (GET /api/image). */
export function imagePricingTable() {
  const pricing = {};
  const byQuality = {};
  for (const quality of Object.keys(QUALITY_TIERS)) {
    if (IMAGE_RESOLUTION_QUALITIES.includes(quality)) {
      byQuality[quality] = Object.fromEntries(UI_RESOLUTIONS.map((r) => [r, imageGenerateStars(quality, r)]));
      pricing[quality] = byQuality[quality]['2K']; // the studio's default resolution
    } else {
      pricing[quality] = imageGenerateStars(quality);
    }
  }
  const extraByQuality = Object.fromEntries(Object.entries(byQuality).map(([q, t]) => [q, Object.fromEntries(UI_RESOLUTIONS.map((r) => [r, t[r] - t['2K']]))]));
  return {
    pricing,
    resolution: {
      tiers: UI_RESOLUTIONS,
      prices: byQuality,          // finished stars per quality per resolution
      extraByQuality,             // relative to `pricing` (the 2K default)
      extra: extraByQuality.standard, // older clients: the standard tier's extras
      supportedQualities: IMAGE_RESOLUTION_QUALITIES,
    },
  };
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  // GET returns the real, currently-configured credit cost per quality tier
  // — read straight from CREDIT_COSTS (the same table deductCredits() reads)
  // so the Create Image selector UI can never drift from what's actually
  // charged. No auth needed: it's pricing, not user data.
  if (req.method === 'GET') {
    res.status(200).json(imagePricingTable());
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
    deducted = await deductCreditsAmount(userId, charge.stars, charge.creditType);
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
