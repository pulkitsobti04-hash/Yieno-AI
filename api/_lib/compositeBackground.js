/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/compositeBackground.js — Change Background via deterministic
// compositing instead of trusting a diffusion model to edit around a mask.
//
// Direct testing against Cloudflare's live API (see commit history) found
// both diffusion-based approaches unreliable on this account: img2img
// (@cf/runwayml/stable-diffusion-v1-5-img2img) returns HTTP 429 "Capacity
// temporarily exceeded" consistently, and the inpainting model
// (@cf/runwayml/stable-diffusion-v1-5-inpainting), while reachable, barely
// applies partial masks — a full-frame mask regenerates completely, but a
// realistic "keep the subject, repaint the background" mask produced almost
// no visible change in testing.
//
// FLUX-1-schnell text-to-image, by contrast, responded correctly on every
// test call. So instead of asking a diffusion model to edit around a mask,
// this generates the new background as a plain FLUX render (reliable) and
// pastes the original subject's exact pixels on top using the heuristic
// mask as an alpha channel (sharp, deterministic — no model involved for
// that half at all). The subject is guaranteed pixel-exact; the tradeoff is
// the cutout edge is only as good as the heuristic ellipse mask (no real
// segmentation model exists on Workers AI), so it works best on the
// single-centered-subject photos this tool targets and looks roughest on
// off-center or irregularly-shaped subjects.
import sharp from 'sharp';
import { generateImage } from './cloudflare.js';
import { buildCenterSubjectAlphaRaw } from './mask.js';

export async function compositeChangeBackground(prompt, imageB64) {
  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const sourceBuf = Buffer.from(cleanB64, 'base64');

  const meta = await sharp(sourceBuf).metadata();
  // Cap the working resolution — very large phone-camera uploads would
  // otherwise make the per-pixel mask loop (mask.js) and the composite
  // itself needlessly slow for no visible quality gain at output size.
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(meta.width, meta.height));
  const width = Math.round(meta.width * scale);
  const height = Math.round(meta.height * scale);

  // The subject is composited in separately below, so this render must be
  // an empty backdrop — otherwise FLUX tends to illustrate phrases like
  // "studio lighting" literally (softboxes, light stands) as scene objects
  // sitting behind the subject like unrelated clutter. FLUX-schnell is a
  // distilled model that follows negative instructions ("no objects") poorly
  // — positive framing ("a plain minimalist backdrop, nothing else in
  // frame") works noticeably better in testing.
  const backgroundOnlyPrompt = `${prompt}. A plain minimalist empty backdrop, flat seamless surface, nothing else in frame, no furniture, no props, no visible light fixtures`;
  const bg = await generateImage(backgroundOnlyPrompt, { steps: 8 });
  const bgBuf = Buffer.from(bg.base64, 'base64');
  const bgResized = await sharp(bgBuf).resize(width, height, { fit: 'cover' }).png().toBuffer();

  // A thin feather (not mask.js's default) avoids jagged pixel edges without
  // creating a visible halo: the feather zone blends the ORIGINAL photo's
  // background-color pixels (not the subject) toward transparent, so a wide
  // feather visibly rings the subject in its old background color.
  const alpha = buildCenterSubjectAlphaRaw(width, height, { feather: Math.max(3, Math.round(Math.min(width, height) * 0.012)) });
  // Note: no .removeAlpha() here — chaining it before .joinChannel() on this
  // sharp/libvips version silently drops the joined channel (verified: with
  // it, output stays 3-channel/no-alpha; without it, 4-channel/hasAlpha as
  // expected). Not needed anyway since JPEG sources never carry alpha.
  const cutout = await sharp(sourceBuf)
    .resize(width, height)
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();

  const composited = await sharp(bgResized)
    .composite([{ input: cutout }]) // default 'over' blend, respects cutout's own alpha
    .png()
    .toBuffer();

  return { base64: composited.toString('base64'), mimeType: 'image/png', usedFallback: false };
}
