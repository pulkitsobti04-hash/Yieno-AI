/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { deductCredits, refundCredits, reserveImageQuota, releaseImageQuota } from './_lib/credits.js';
import { transformImage } from './_lib/cloudflare.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

const TOOL_PROMPTS = { imageVariations: 'Create a faithful, high-quality creative variation of this source image.', upscale: 'Enhance this source image with clean high-resolution detail while preserving its composition.', expand: 'Extend this image naturally beyond its canvas while preserving the original scene.', editImage: 'Edit this image according to the requested change: ', changeBg: 'Keep the subject and replace the background according to this request: ', faceSwap: 'Create a natural face-focused transformation using the provided source image and requested reference.' };
export default async function handler(req, res) {
  if (applyCors(req, res)) return; if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const identity = await resolveIdentity(req); if (!identity) return res.status(401).json({ error: 'Sign in to transform images.' });
  const { tool, imageB64, prompt = '' } = req.body || {}; if (!TOOL_PROMPTS[tool] || !imageB64 || typeof imageB64 !== 'string') return res.status(400).json({ error: 'A source image is required.' });
  const checked = moderatePrompt(`${TOOL_PROMPTS[tool]} ${prompt}`); if (!checked.ok) return res.status(400).json({ error: checked.error });
  const quota = await reserveImageQuota(identity.userId); if (quota.result !== 'OK') return res.status(429).json({ error: 'Generation capacity is unavailable. Please try again later.' });
  const charge = await deductCredits(identity.userId, 'image'); if (!charge.success) { await releaseImageQuota(identity.userId); return res.status(402).json({ error: 'Not enough credits' }); }
  const db = getSupabase(); const { data: row } = await db.from('generations').insert({ user_id: identity.userId, type: 'image', status: 'pending', prompt: checked.prompt, credits_spent: charge.amount }).select('id').single();
  try { const out = await transformImage(checked.prompt, imageB64, { strength: tool === 'upscale' ? .28 : .58 }); const url = await uploadBuffer(Buffer.from(out.base64, 'base64'), generationKey(identity.userId, 'image', 'png'), out.mimeType); await db.from('generations').update({ status: 'complete', output_url: url }).eq('id', row?.id); return res.status(200).json({ imageUrl: url, credits_deducted: charge.amount }); }
  catch (err) { await refundCredits(identity.userId, charge.amount, row?.id ?? null); await releaseImageQuota(identity.userId); await db.from('generations').update({ status: 'failed' }).eq('id', row?.id); return res.status(500).json({ error: err.message || 'Image transformation failed. Credits refunded.' }); }
}
