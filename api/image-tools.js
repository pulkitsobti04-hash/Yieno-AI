/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/image-tools.js — POST { tool, imageB64, prompt, strength }
//
// upscale runs entirely locally (sharp-based Lanczos3 super-resolution, see
// _lib/upscale.js) — deliberately NOT routed through Nano Banana 2. A
// general edit model asked to "upscale" tends to reinterpret/regenerate
// image content rather than doing pure fidelity-preserving resolution
// enhancement (the same failure mode this codebase hit repeatedly with
// other providers' "edit" endpoints on background-only changes), whereas
// the local Lanczos3 + unsharp-mask pipeline is deterministic, free, and
// already proven here. Every other tool (imageVariations, expand,
// editImage, changeBg, faceSwap) is genuine creative editing — that's
// exactly what Nano Banana 2's edit endpoint is for, so they all route
// through the same fal.ai model.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { upscaleImage } from './_lib/upscale.js';
import { editNanoBananaImage } from './_lib/falai.js';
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

  const { tool, imageB64, prompt = '' } = req.body || {};
  const cfg = TOOL_CONFIG[tool];
  if (!cfg || !imageB64 || typeof imageB64 !== 'string') {
    return res.status(400).json({ error: 'A valid tool and source image are required.' });
  }

  // Maximum payload cap: ~15MB base64 string to protect serverless memory
  if (imageB64.length > 15 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image is too large. Maximum size is 10MB.' });
  }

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
    let base64Out, mimeTypeOut;

    if (tool === 'upscale') {
      // Local Lanczos3 super-resolution — no AI provider, see file header.
      const out = await upscaleImage(imageB64, { scale: 4, enhanceClarity: true });
      base64Out = out.base64;
      mimeTypeOut = out.mimeType || 'image/png';
    } else {
      // Nano Banana 2's edit endpoint needs a real hosted URL for the
      // source image (it fetches server-side; base64/data-URIs aren't
      // accepted), so upload the browser's base64 image to Supabase
      // Storage first to get one.
      const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
      const sourceBuffer = Buffer.from(cleanB64, 'base64');
      const sourceUrl = await uploadBuffer(sourceBuffer, generationKey(identity.userId, 'image-input', 'png'), 'image/png');

      const images = await editNanoBananaImage({
        prompt: checked.prompt,
        imageUrls: [sourceUrl],
      });
      const falImageUrl = images[0].url;

      const imgRes = await fetch(falImageUrl);
      if (!imgRes.ok) {
        throw new Error(`Failed to download the edited image from fal.ai: HTTP ${imgRes.status}`);
      }
      const arrayBuffer = await imgRes.arrayBuffer();
      base64Out = Buffer.from(arrayBuffer).toString('base64');
      mimeTypeOut = imgRes.headers.get('content-type') || 'image/png';
    }

    const url = await uploadBuffer(Buffer.from(base64Out, 'base64'), generationKey(identity.userId, 'image', 'png'), mimeTypeOut);
    await db.from('generations').update({ status: 'complete', output_url: url }).eq('id', row?.id);

    return res.status(200).json({
      imageUrl: url,
      credits_deducted: charge.amount,
    });
  } catch (err) {
    console.error(`[image-tools:${tool}] generation failed —`, err?.message || err);
    await refundCredits(identity.userId, charge.amount, row?.id ?? null);
    await releaseImageQuota(identity.userId);
    await db.from('generations').update({ status: 'failed' }).eq('id', row?.id);
    return res.status(502).json({ error: err.message || 'Image transformation failed. Credits refunded.' });
  }
}
