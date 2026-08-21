/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { transformImage, inpaintBackground } from './_lib/cloudflare.js';
import { compositeChangeBackground } from './_lib/compositeBackground.js';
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

  // Maximum payload cap: ~15MB base64 string to protect serverless memory
  if (imageB64.length > 15 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image is too large. Maximum size is 10MB.' });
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

  const charge = await deductCredits(identity.userId, tool);
  if (!charge.success) {
    await releaseImageQuota(identity.userId);
    return res.status(402).json({ error: `Not enough credits (${charge.amount || 2} required for ${tool})` });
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
    // changeBg: inpaintBackground() (Workers AI's real image+mask inpainting
    // model) is the primary path — it edits the actual uploaded photo,
    // rather than generating a look-alike. It throws instead of silently
    // degrading, so on any failure this falls back to
    // compositeChangeBackground() (FLUX generates a fresh background, the
    // original subject is pasted on top deterministically via sharp — still
    // guarantees the subject, just via compositing instead of AI editing),
    // and only as a last resort to plain transformImage()'s img2img→FLUX
    // chain, which is tagged usedFallback since it may not preserve the
    // subject at all.
    let out;
    if (tool === 'changeBg') {
      try {
        out = await inpaintBackground(checked.prompt, imageB64);
      } catch (inpaintErr) {
        console.warn('[image-tools:changeBg] inpainting failed, falling back to composite —', inpaintErr.message);
        try {
          out = await compositeChangeBackground(checked.prompt, imageB64);
        } catch (compositeErr) {
          console.warn('[image-tools:changeBg] composite also failed, falling back to plain generation —', compositeErr.message);
          out = await transformImage(checked.prompt, imageB64, { strength: 0.28 });
        }
      }
    } else {
      out = await transformImage(checked.prompt, imageB64, { strength: selectedStrength });
    }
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
