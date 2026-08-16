/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { transformImage, inpaintBackground } from './_lib/cloudflare.js';
import { expandEditPrompt } from './_lib/groq.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

const TOOL_CONFIG = {
  imageVariations: { defaultPrompt: 'Creative aesthetic variation preserving core composition and subject', suffix: 'highly detailed, artistic, masterpiece', strength: 0.4 },
  upscale:         { defaultPrompt: 'Ultra high definition remaster, enhance resolution and fine details', suffix: 'crystal clear sharpness, 8k, photorealistic', strength: 0.18 },
  expand:          { defaultPrompt: 'Seamless environmental expansion beyond canvas edges', suffix: 'wide angle perspective, consistent lighting, 8k', strength: 0.45 },
  editImage:       { defaultPrompt: 'Refined image edit according to requested changes', suffix: 'high quality, seamless blend, photorealistic, 8k', strength: 0.32 },
  changeBg:        { defaultPrompt: 'Keep the exact foreground subject intact and replace background', suffix: 'precise subject preservation, new background environment, realistic lighting, 8k', strength: 0.28 },
  faceSwap:        { defaultPrompt: 'Face feature refinement and photorealistic portrait blending', suffix: 'realistic skin texture, detailed eyes, 8k portrait', strength: 0.35 },
};

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const identity = await resolveIdentity(req);
  if (!identity) return res.status(401).json({ error: 'Sign in to transform images.' });

  const { tool, imageB64, prompt = '', strength } = req.body || {};
  const cfg = TOOL_CONFIG[tool];
  if (!cfg || !imageB64 || typeof imageB64 !== 'string') {
    return res.status(400).json({ error: 'A valid tool and source image are required.' });
  }

  const selectedStrength = strength
    ? Math.min(Math.max(Number(strength), 0.15), 0.75)
    : cfg.strength;

  let enrichedPrompt = prompt.trim();
  if (enrichedPrompt) {
    enrichedPrompt = await expandEditPrompt(enrichedPrompt, cfg.defaultPrompt);
  } else {
    enrichedPrompt = cfg.defaultPrompt;
  }

  const rawPrompt = `${enrichedPrompt}, ${cfg.suffix}`;
  const checked = moderatePrompt(rawPrompt);
  if (!checked.ok) return res.status(400).json({ error: checked.error });

  const quota = await reserveImageQuota(identity.userId);
  if (quota.result !== 'OK') return res.status(429).json({ error: 'Generation capacity is unavailable. Please try again later.' });

  const charge = await deductCredits(identity.userId, 'image');
  if (!charge.success) {
    await releaseImageQuota(identity.userId);
    return res.status(402).json({ error: 'Not enough credits' });
  }

  const db = getSupabase();
  const { data: row } = await db.from('generations').insert({
    user_id: identity.userId,
    type: 'image',
    status: 'pending',
    prompt: checked.prompt,
    credits_spent: charge.amount,
  }).select('id').single();

  try {
    // changeBg gets true subject preservation via masked inpainting (only
    // the background pixels are regenerated); every other tool still uses
    // whole-canvas img2img, since a fixed center-subject mask only makes
    // sense for "keep the subject, replace what's around them". Note:
    // inpainting strength governs how fully the MASKED (background) area
    // is repainted, not subject fidelity — that's now the mask's job — so
    // the client's "Subject Preservation" slider (tuned for img2img, where
    // low strength = less whole-canvas change) is intentionally not passed
    // through here; a low value would just leave the new background weak.
    const out = tool === 'changeBg'
      ? await inpaintBackground(checked.prompt, imageB64)
      : await transformImage(checked.prompt, imageB64, { strength: selectedStrength });
    const url = await uploadBuffer(Buffer.from(out.base64, 'base64'), generationKey(identity.userId, 'image', 'png'), out.mimeType);
    await db.from('generations').update({ status: 'complete', output_url: url }).eq('id', row?.id);
    if (out.usedFallback) {
      console.warn(`[image-tools:${tool}] served a text-to-image fallback instead of an edit —`, out.fallbackReason);
    }
    // fallbackReason is only present (and only matters) when usedFallback is
    // true — surfaced to the client so the actual Cloudflare HTTP status/
    // error text is visible without needing Vercel dashboard log access.
    return res.status(200).json({
      imageUrl: url,
      credits_deducted: charge.amount,
      usedFallback: !!out.usedFallback,
      fallbackReason: out.usedFallback ? out.fallbackReason : null,
    });
  } catch (err) {
    await refundCredits(identity.userId, charge.amount, row?.id ?? null);
    await releaseImageQuota(identity.userId);
    await db.from('generations').update({ status: 'failed' }).eq('id', row?.id);
    return res.status(500).json({ error: err.message || 'Image transformation failed. Credits refunded.' });
  }
}
