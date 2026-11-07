/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/image-tools.js — POST { tool, sourceImageUrl | imageB64, prompt, strength, quality }
//                      POST { action: 'upload-url', contentType, size }  → a signed URL so the
//                           browser can put the user's ORIGINAL file straight into storage
//                           (see api/_lib/signedUploads.js; Hobby's 12-function cap means it
//                           lives inside this function rather than in a function of its own)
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
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt, IMAGE_PROMPT_MAX_SERVER } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota, CREDIT_COSTS } from './_lib/credits.js';
import { editNanoBananaImage, editGptImage, editGrokImage, editFluxImage, MAX_POLL_MS_UPSCALE } from './_lib/falai.js';
import { expandEditPrompt } from './_lib/groq.js';
import { uploadBuffer, generationKey, rehostFalResult, isOwnedStorageUrl } from './_lib/storage.js';
import { checkInputImage } from './_lib/videoImages.js';
import { inspectImage } from './_lib/imageInfo.js';
import { createSignedImageUpload } from './_lib/signedUploads.js';
import { getSupabase } from './_lib/supabase.js';
import { FLUX_EDIT_MAX_INPUT_PIXELS } from './_lib/falCosts.js';
import { publicErrorMessage } from './_lib/publicError.js';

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
  if (quality === 'premium') return tool === 'upscale' ? 'upscalePremium' : 'editPremium';
  if (quality === 'sharp') return 'editSharp';
  if (quality === 'creative') return 'editCreative';
  if (quality === 'studio') return 'editStudio';
  return null;
}

// fal.ai prices Nano Banana 2 by output resolution (confirmed on their
// pricing page): 1K $0.08/image, 4K ~$0.16/image — double the default tier
// every other tool uses. CREDIT_COSTS.upscale (api/_lib/credits.js) is
// currently 3 credits, same relative premium as before this change, but
// that value predates this integration and hasn't been re-checked against
// this real $0.16/image cost — worth confirming your margin still holds.
const UPSCALE_RESOLUTION = '4K';

// An edit source can be the user's own upload or a Create Image result — and a 4K PNG
// result easily passes the 10 MB limit used for video start images.
const EDIT_SOURCE_MAX_BYTES = 20 * 1024 * 1024;

// Spoken to the edit model for the tools that must leave most of the picture alone. Without
// it the model is free to repaint the whole scene, which is how faces drifted into cartoons.
const PRESERVE_FACE = "Keep the person's face, identity and skin texture unchanged. Change only what is described and keep everything else exactly as in the original image. Photorealistic, natural look; do not turn it into a cartoon or an illustration.";

/**
 * The text actually sent to the edit model.
 *
 * Edit Image and Change Background: the user's instruction VERBATIM plus PRESERVE_FACE.
 * They are NOT passed through the Groq "expand" step any more — that step rewrites a short
 * command ("make the shirt red") into a "cinema-grade visual scene description of the final
 * image" (api/_lib/groq.js expandEditPrompt), which an edit model then paints from scratch,
 * and it appended a generic "8k, photorealistic" suffix. Other tools keep their old behaviour.
 *
 * @param {string} tool  a TOOL_CONFIG key
 * @param {string} userPrompt  what the user typed ('' if nothing)
 * @param {{ expand?: (text: string, toolName: string) => Promise<string> }} [deps]  only the legacy tools expand
 */
export async function buildEditPrompt(tool, userPrompt, deps = { expand: expandEditPrompt }) {
  const cfg = TOOL_CONFIG[tool];
  const text = (userPrompt || '').trim();
  if (tool === 'editImage') {
    return `${text || 'Make a small, tasteful improvement to this image'}. ${PRESERVE_FACE}`;
  }
  if (tool === 'changeBg') {
    return `${text || 'Replace the background'}, keeping the foreground subject exactly as it is. Lighting on the subject matches the new background. ${PRESERVE_FACE}`;
  }
  const enriched = text ? await deps.expand(text, cfg.defaultPrompt) : cfg.defaultPrompt;
  return `${enriched}, ${cfg.suffix}`;
}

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
  if (await limited(req, res, `gen:${identity.userId}`, { windowSeconds: 60, max: 20 })) return;

  if (req.body?.action === 'upload-url') {
    const r = await createSignedImageUpload(identity.userId, req.body, { prefix: 'image-input' });
    return res.status(r.ok ? 200 : r.httpStatus).json(r.ok ? r.data : { error: r.error });
  }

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
  let checkedDims = null;
  if (hasUrl && !isOwnedStorageUrl(sourceImageUrl, identity.userId)) {
    return res.status(400).json({ error: "That image can't be used as a source." });
  }
  // Same rule as Image to Video: judge the real bytes (true type, size, pixel dimensions), not
  // what the browser says. Rejected before quota/credits, so a bad file never costs anything.
  if (hasUrl) {
    const checked = await checkInputImage(sourceImageUrl, identity.userId, {}, { maxBytes: EDIT_SOURCE_MAX_BYTES });
    if (!checked.ok) return res.status(checked.httpStatus).json({ error: checked.error });
    checkedDims = { width: checked.width, height: checked.height };
  }

  // Checked before the prompt goes to Groq (expandEditPrompt) or costs anything.
  if (typeof prompt === 'string' && prompt.trim().length > IMAGE_PROMPT_MAX_SERVER) {
    return res.status(400).json({ error: `Prompt too long (max ${IMAGE_PROMPT_MAX_SERVER} characters).` });
  }

  // Studio Pro bills the INPUT megapixels too, and its price assumes a source of at most 4 MP
  // (api/_lib/falCosts.js). Judge the real pixels, before quota or credits, so a refusal costs nothing.
  if (req.body?.quality === 'studio') {
    let px = null;
    if (hasUrl) {
      // checkInputImage() ran above and has the real size; re-read it here without a second download.
      px = checkedDims ? checkedDims.width * checkedDims.height : null;
    } else if (hasB64) {
      const info = inspectImage(Buffer.from(imageB64.includes(',') ? imageB64.split(',')[1] : imageB64, 'base64'));
      px = info ? info.width * info.height : null;
    }
    if (px != null && px > FLUX_EDIT_MAX_INPUT_PIXELS) {
      return res.status(400).json({ error: 'That photo is too large for this quality (about 4 megapixels, e.g. 2048×2048, at most). Pick another quality or use a smaller photo.' });
    }
  }

  const qualityKey = req.body?.quality || 'standard';
  // Extra references (optional): further images of the same character/scene, each one of the caller's OWN files.
  let extraRefs = [];
  if (req.body?.referenceImageUrls !== undefined) {
    const list = req.body.referenceImageUrls;
    if (!Array.isArray(list) || list.length > 2 || !list.every((u) => typeof u === 'string')) {
      return res.status(400).json({ error: 'referenceImageUrls must be a list of at most 2 image URLs.' });
    }
    if (list.length && !['standard', 'premium'].includes(qualityKey)) {
      return res.status(400).json({ error: 'Multiple reference images are only available on the standard and premium qualities.' });
    }
    for (const u of list) {
      if (!isOwnedStorageUrl(u, identity.userId)) return res.status(400).json({ error: "That reference image can't be used." });
      const c = await checkInputImage(u, identity.userId, {}, { maxBytes: EDIT_SOURCE_MAX_BYTES });
      if (!c.ok) return res.status(c.httpStatus).json({ error: c.error });
    }
    extraRefs = list;
  }
  const edit = EDIT_TIERS[qualityKey];
  if (!edit || !allowedTiersFor(tool).includes(qualityKey)) {
    return res.status(400).json({ error: `"${qualityKey}" isn't available for this tool.` });
  }

  // Maximum payload cap: ~15MB base64 string to protect serverless memory
  if (!hasUrl && imageB64.length > 15 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image is too large. Maximum size is 10MB.' });
  }

  const rawPrompt = await buildEditPrompt(tool, prompt);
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
      const kind = inspectImage(sourceBuffer)?.type || 'png'; // the real format, not always "png"
      const ext = kind === 'jpeg' ? 'jpg' : kind;
      sourceUrl = await uploadBuffer(sourceBuffer, generationKey(identity.userId, 'image-input', ext), `image/${kind}`);
    }

    const images = await edit({
      prompt: checked.prompt,
      imageUrls: [sourceUrl, ...extraRefs],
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
      : publicErrorMessage(err, 'Image transformation failed. Your credits have been refunded.');
    return res.status(502).json({ error: errorText });
  }
}
