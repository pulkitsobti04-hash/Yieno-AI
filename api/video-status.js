/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/video-status.js — GET ?id=operationId → polls a Veo job. On
// completion, downloads the (expiring) Veo video URI and re-hosts it in
// our own storage before returning the URL. Vercel serverless (Node).
import { applyCors } from './_lib/cors.js';
import { pollVideo, downloadVideo } from './_lib/gemini.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
import { refundCredits, releaseDailyBudget } from './_lib/credits.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const operationId = req.query?.id;
  if (!operationId) {
    res.status(400).json({ error: 'Missing id' });
    return;
  }

  const supabase = getSupabase();
  const { data: record } = await supabase
    .from('generations')
    .select('*')
    .eq('operation_id', operationId)
    .maybeSingle();

  if (!record) {
    res.status(404).json({ error: 'Unknown job id' });
    return;
  }
  if (record.status === 'complete') {
    res.status(200).json({ status: 'done', videoUrl: record.url });
    return;
  }
  if (record.status === 'failed') {
    res.status(200).json({ status: 'error', message: 'Generation failed. Credits were refunded.' });
    return;
  }

  try {
    const result = await pollVideo(operationId);

    if (!result.done) {
      res.status(200).json({ status: 'processing' });
      return;
    }

    if (result.error) {
      await refundCredits(record.identity, record.credits_cost);
      await releaseDailyBudget(record.identity, record.cost_usd);
      await supabase.from('generations').update({ status: 'failed' }).eq('operation_id', operationId);
      res.status(200).json({ status: 'error', message: result.error });
      return;
    }

    const buffer = await downloadVideo(result.videoUri);
    const key = generationKey(record.identity, 'video', 'mp4');
    const url = await uploadBuffer(buffer, key, 'video/mp4');

    await supabase.from('generations').update({ status: 'complete', url }).eq('operation_id', operationId);
    res.status(200).json({ status: 'done', videoUrl: url });
  } catch (err) {
    res.status(200).json({ status: 'processing' }); // transient poll error — client retries
  }
}
