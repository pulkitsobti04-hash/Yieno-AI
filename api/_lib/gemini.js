/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/_lib/gemini.js — Gemini image + Veo video generation.
//
// Google's docs (ai.google.dev, checked at build time) describe a newer
// unified "Interactions API" (POST /v1beta/interactions) as the now-
// recommended surface, but repeated doc fetches could not turn up a
// concrete, literal request/response example for it (no working curl
// sample was extractable, and the exact `api_version` query value needed
// is undocumented on the pages available). Rather than guess at that
// brand-new wire format, this uses the long-established `generateContent`
// (image) and `:predictLongRunning` + operations-polling (video) REST
// APIs, which are what the calling code's response-parsing assumptions
// were written against and are very likely still supported.
//
// Both model ids below were verified live against a real API key via
// GET /v1beta/models — they exist and generateContent/predictLongRunning
// accepted requests for them (confirmed reaching quota enforcement, not
// a 404/400). The account's free tier has a 0 quota for image/video
// generation, so a paid Gemini API tier is required before these actually
// return output.
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const IMAGE_MODEL_ID = 'gemini-2.5-flash-image';
export const VEO_MODEL_ID = 'veo-3.1-fast-generate-preview'; // cheaper "fast" tier

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Gemini is not configured (GEMINI_API_KEY missing)');
  return key;
}

/**
 * Generate an image. Returns { base64, mimeType }.
 * Iterates candidates[0].content.parts looking for inlineData — a response
 * can include a text part alongside the image part, so we never assume a
 * fixed index.
 */
export async function generateImage(prompt) {
  const res = await fetch(`${GEMINI_BASE}/models/${IMAGE_MODEL_ID}:generateContent`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error?.message || `Gemini image API error ${res.status}`);
  }

  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(p => p.inlineData?.data);
  if (!imagePart) {
    throw new Error('Gemini returned no image data');
  }
  return {
    base64: imagePart.inlineData.data,
    mimeType: imagePart.inlineData.mimeType || 'image/png',
  };
}

/**
 * Submit a Veo video generation job. Returns { operationName }.
 */
export async function submitVideo(prompt) {
  const res = await fetch(`${GEMINI_BASE}/models/${VEO_MODEL_ID}:predictLongRunning`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      instances: [{ prompt }],
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error?.message || `Veo submit error ${res.status}`);
  }

  const data = await res.json();
  if (!data.name) throw new Error('Veo did not return an operation name');
  return { operationName: data.name };
}

/**
 * Poll a Veo operation. Returns one of:
 *   { done: false }
 *   { done: true, videoUri }
 *   { done: true, error: string }
 */
export async function pollVideo(operationName) {
  const res = await fetch(`${GEMINI_BASE}/${operationName}`, {
    headers: { 'x-goog-api-key': apiKey() },
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error?.message || `Veo poll error ${res.status}`);
  }

  const data = await res.json();
  if (!data.done) return { done: false };

  if (data.error) {
    return { done: true, error: data.error.message || 'Video generation failed' };
  }

  const videoUri = data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
  if (!videoUri) {
    return { done: true, error: 'Veo finished but returned no video' };
  }
  return { done: true, videoUri };
}

/**
 * Download a (possibly expiring) Veo video URI as a Buffer, so it can be
 * re-hosted in our own storage.
 */
export async function downloadVideo(videoUri) {
  const res = await fetch(videoUri, {
    headers: { 'x-goog-api-key': apiKey() },
  });
  if (!res.ok) throw new Error(`Failed to download generated video (${res.status})`);
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
