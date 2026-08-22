/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/compositeBackground.js — Change Background via Sharpii Flux generation
// and deterministic compositing.
// off-center or irregularly-shaped subjects.
import sharp from 'sharp';
import { generateSharpiiImage } from './sharpii.js';
import { buildCenterSubjectAlphaRaw } from './mask.js';

export async function compositeChangeBackground(prompt, imageB64) {
  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const sourceBuf = Buffer.from(cleanB64, 'base64');

  const meta = await sharp(sourceBuf).metadata();
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(meta.width, meta.height));
  const width = Math.round(meta.width * scale);
  const height = Math.round(meta.height * scale);

  const backgroundOnlyPrompt = `${prompt}. A plain minimalist empty backdrop, flat seamless surface, nothing else in frame, no furniture, no props, no visible light fixtures`;
  const bgResult = await generateSharpiiImage({ prompt: backgroundOnlyPrompt, model: 'flux-1-schnell' });
  const bgFetch = await fetch(bgResult.imageUrl);
  const bgArr = await bgFetch.arrayBuffer();
  const bgBuf = Buffer.from(bgArr);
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
