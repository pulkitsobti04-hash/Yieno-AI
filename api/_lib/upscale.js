/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright (c) 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/upscale.js — High-fidelity 4K Super-Resolution Upscaler & Unblur engine
import sharp from 'sharp';

/**
 * Upscales and unblurs a source image buffer with Lanczos3 resampling,
 * adaptive micro-detail sharpening, and dynamic range enhancement.
 * @param {string} imageB64 - base64 encoded image string
 * @param {{ scale?: number, enhanceClarity?: boolean }} [options]
 * @returns {Promise<{ base64: string, mimeType: string }>}
 */
export async function upscaleImage(imageB64, { scale = 4, enhanceClarity = true } = {}) {
  const cleanB64 = imageB64.includes(',') ? imageB64.split(',')[1] : imageB64;
  const inputBuffer = Buffer.from(cleanB64, 'base64');

  const image = sharp(inputBuffer);
  const metadata = await image.metadata();

  const originalWidth = metadata.width || 512;
  const originalHeight = metadata.height || 512;

  // Cap maximum output resolution at 4096px to keep response fast and under serverless limits
  const targetScale = Math.min(Math.max(Number(scale) || 4, 2), 4);
  let targetWidth = Math.round(originalWidth * targetScale);
  let targetHeight = Math.round(originalHeight * targetScale);

  const maxDimension = 4096;
  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    if (targetWidth > targetHeight) {
      targetHeight = Math.round((targetHeight * maxDimension) / targetWidth);
      targetWidth = maxDimension;
    } else {
      targetWidth = Math.round((targetWidth * maxDimension) / targetHeight);
      targetHeight = maxDimension;
    }
  }

  // 1. High-order Lanczos3 Resampling for crystal-clear geometry
  let pipeline = sharp(inputBuffer)
    .resize(targetWidth, targetHeight, {
      kernel: sharp.kernel.lanczos3,
      fit: 'fill',
      withoutEnlargement: false,
    });

  // 2. Adaptive unsharp mask for edge clarity, unblurring, and texture recovery
  pipeline = pipeline.sharpen({
    sigma: 1.8,
    m1: 1.4,
    m2: 3.2,
    x1: 2.0,
    y2: 12.0,
    y3: 24.0,
  });

  // 3. Dynamic contrast and micro-tonality enhancement
  if (enhanceClarity) {
    pipeline = pipeline
      .modulate({
        brightness: 1.02,
        saturation: 1.04,
      })
      .clahe({
        width: Math.min(32, Math.round(targetWidth / 16)),
        height: Math.min(32, Math.round(targetHeight / 16)),
        maxSlope: 3,
      });
  }

  // 4. Output pristine high-quality PNG
  const outputBuffer = await pipeline.png({ compressionLevel: 6, adaptiveFiltering: true }).toBuffer();

  return {
    base64: outputBuffer.toString('base64'),
    mimeType: 'image/png',
    width: targetWidth,
    height: targetHeight,
  };
}
