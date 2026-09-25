/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/image-tools.js — POST { tool, imageB64, prompt, strength, quality }
//
// Every edit tool (imageVariations, upscale, expand, editImage, changeBg,
// faceSwap) exposes the same quality selector as Create Image (see
// api/image.js) — EDIT_TIERS below. Real model names never appear in any
// response this handler sends. Standard's behavior is byte-for-byte
// unchanged from before this tier selector existed: upscale still requests
// `resolution: '4K'` (the others stay at the fal.ai default '1K') so the
// output is actually higher-resolution, not just a same-size re-render —
// see UPSCALE_RESOLUTION below for the real cost this implies.
//
// Upscale is the one tool that doesn't get all five tiers: Sharp Detail
// (GPT Image 2) and Studio Pro (FLUX.2 [pro]) don't expose a resolution
// knob on their edit endpoints at all, so they can't actually deliver a
// higher-resolution output there — offering them would be misleading, so
// ALLOWED_TIERS below excludes them for upscale specifically. Every other
// tool keeps all five.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt, IMAGE_PROMPT_MAX_SERVER } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota, CREDIT_COSTS } from './_lib/credits.js';
import { editNanoBananaImage, editGptImage, editGrokImage, editFluxImage, MAX_POLL_MS_UPSCALE } from './_lib/falai.js';
import { expandEditPrompt } from './_lib/groq.js';
import { uploadBuffer, generationKey, rehostFalResult, isOwnedStorageUrl } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

const EDIT_TIERS = {
  standard: (a) => editNanoBananaImage(a),
  premium:  (a) => editNanoBananaImage({ ...a, premium: true }),
  sharp:    (a) => editGptImage(a),
  creative: (a) => editGrokImage(a),
  studio:   (a) => editFluxImage(a),
};

// Which quality tiers are actually offered per tool — see the file header
// for why upscale excludes sharp/studio. Every other tool gets all five.
function allowedTiersFor(tool) {
  if (tool === 'upscale') return ['standard', 'premium', 'creative'];
  return Object.keys(EDIT_TIERS);
}

// Credit type to charge for a given (tool, quality) pair. Standard always
// charges the tool's own existing CREDIT_COSTS entry (zero pricing change
// for anyone who doesn't touch the selector). Premium is the one tier
// whose real cost actually varies by tool — see editPremium's comment in
// api/_lib/credits.js — everything else is flat across all six tools.
function creditTypeFor(tool, quality) {
  if (quality === 'standard') return tool;
  if (quality === 'premium') return tool === 'upscale' ? 'imagePremium' : 'editPremium';
  if (quality === 'sharp') return 'imageSharp';
  if (quality === 'creative') return 'imageCreative';
  if (quality === 'studio') return 'imageStudio';
  return null;
}

// fal.ai prices Nano Banana 2 by output resolution (confirmed on their
// pricing page): 1K $0.08/image, 4K ~$0.16/image — double the default tier
// every other tool uses. CREDIT_COSTS.upscale (api/_lib/credits.js) is
// currently 3 credits, same relative premium as before this change, but
// that value predates this integration and hasn't been re-checked against
// this real $0.16/image cost — worth confirming your margin still holds.
const UPSCALE_RESOLUTION = '4K';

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

  // GET ?tool=<id> returns the real, currently-configured credit cost per
  // quality tier for that tool — read straight from CREDIT_COSTS via
  // creditTypeFor(), the same lookup deductCredits() uses, so the selector
  // UI can never drift from what's actually charged. No auth needed.
  if (req.method === 'GET') {
    const tool = req.query?.tool;
    if (!tool || !TOOL_CONFIG[tool]) {
      return res.status(400).json({ error: 'A valid ?tool= is required.' });
    }
    const pricing = Object.fromEntries(
      allowedTiersFor(tool).map((quality) => [quality, CREDIT_COSTS[creditTypeFor(tool, quality)]])
    );
    return res.status(200).json({ pricing });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const identity = await resolveIdentity(req);
  if (!identity) return res.status(401).json({ error: 'Sign in to transform images.' });

  const { tool, imageB64, sourceImageUrl, prompt = '' } = req.body || {};
  const cfg = TOOL_CONFIG[tool];
  // The source is either an uploaded image (base64) or — for "Refine this
  // image" — the URL of a file already in the caller's own storage folder, which
  // is passed straight through with no re-upload (and no downscale). A URL wins
  // if both are sent.
  const hasUrl = typeof sourceImageUrl === 'string' && sourceImageUrl.length > 0;
  const hasB64 = typeof imageB64 === 'string' && imageB64.length > 0;
  if (!cfg || (!hasUrl && !hasB64)) {
    return res.status(400).json({ error: 'A valid tool and source image are required.' });
  }
  // Checked before quota/credits so a rejected URL never costs anything. The
  // edit provider fetches this URL server-side, so it must be provably the
  // caller's own file — see isOwnedStorageUrl().
  if (hasUrl && !isOwnedStorageUrl(sourceImageUrl, identity.userId)) {
    return res.status(400).json({ error: "That image can't be used as a source." });
  }

  // Checked before the prompt goes to Groq (expandEditPrompt) or costs anything.
  if (typeof prompt === 'string' && prompt.trim().length > IMAGE_PROMPT_MAX_SERVER) {
    return res.status(400).json({ error: `Prompt too long (max ${IMAGE_PROMPT_MAX_SERVER} characters).` });
  }

  const qualityKey = req.body?.quality || 'standard';
  const edit = EDIT_TIERS[qualityKey];
  if (!edit || !allowedTiersFor(tool).includes(qualityKey)) {
    return res.status(400).json({ error: `"${qualityKey}" isn't available for this tool.` });
  }

  // Maximum payload cap: ~15MB base64 string to protect serverless memory
  if (!hasUrl && imageB64.length > 15 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image is too large. Maximum size is 10MB.' });
  }

  let enrichedPrompt = prompt.trim();
  if (enrichedPrompt) {
    enrichedPrompt = await expandEditPrompt(enrichedPrompt, cfg.defaultPrompt);
  } else {
    enrichedPrompt = cfg.defaultPrompt;
  }

  const rawPrompt = `${enrichedPrompt}, ${cfg.suffix}`;
  const checked = moderatePrompt(rawPrompt, IMAGE_PROMPT_MAX_SERVER);
  if (!checked.ok) return res.status(400).json({ error: checked.error });

  const quota = await reserveImageQuota(identity.userId);
  if (quota.result !== 'OK') return res.status(429).json({ error: 'Generation capacity is unavailable. Please try again later.' });

  const charge = await deductCredits(identity.userId, creditTypeFor(tool, qualityKey));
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
    // Nano Banana 2's edit endpoint needs a real hosted URL for the source
    // image (it fetches server-side; base64/data-URIs aren't accepted), so
    // upload the browser's base64 image to Supabase Storage first to get one.
    // A "Refine" source is already such a URL (validated above), so it skips
    // the round trip entirely.
    let sourceUrl = sourceImageUrl;
    if (!hasUrl) {
      const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
      const sourceBuffer = Buffer.from(cleanB64, 'base64');
      sourceUrl = await uploadBuffer(sourceBuffer, generationKey(identity.userId, 'image-input', 'png'), 'image/png');
    }

    const images = await edit({
      prompt: checked.prompt,
      imageUrls: [sourceUrl],
      resolution: tool === 'upscale' ? UPSCALE_RESOLUTION : undefined,
      maxPollMs: tool === 'upscale' ? MAX_POLL_MS_UPSCALE : undefined,
    });
    const falImageUrl = images[0].url;

    // rehostFalResult() retries the source fetch once and only falls back to
    // fal.ai's direct URL once that source has been confirmed reachable (an
    // upload-side hiccup on our end); if the source itself is dead, it
    // throws FAL_RESULT_UNREACHABLE, which the catch below turns into a
    // refund and an honest error instead of a confusing generic one.
    const url = await rehostFalResult(falImageUrl, identity.userId, 'image', `image-tools:${tool}`);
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
    const errorText = err?.code === 'FAL_RESULT_UNREACHABLE'
      ? "The generated image could not be retrieved. Please try again — you haven't been charged."
      : (typeof err?.message === 'string' ? err.message : (typeof err === 'string' ? err : 'Image transformation failed. Credits refunded.'));
    return res.status(502).json({ error: errorText });
  }
}
