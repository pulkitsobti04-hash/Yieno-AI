/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/sound-status.js — GET ?generationId=<uuid> → the current state of an
// async Create Music job started by api/sound.js.
//
//   { status: 'pending',  stage: 'queued' | 'composing' }
//   { status: 'complete', audioUrl }
//   { status: 'failed',   error }        (credits already refunded)
//
// Each call makes at most one quick provider status check; the state machine
// itself (finish / fail / refund exactly once / time out) lives in
// api/_lib/soundJobs.js. Only the signed-in owner of a job can read it, and
// the provider URLs it follows come from our own database row — never from
// the request.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { getSupabase } from './_lib/supabase.js';
import { settleJob, JOB_COLUMNS } from './_lib/soundJobs.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to continue.' });
    return;
  }

  const generationId = req.query?.generationId;
  if (typeof generationId !== 'string' || !UUID.test(generationId)) {
    res.status(400).json({ error: 'A valid generationId is required.' });
    return;
  }

  let row;
  try {
    const { data, error } = await getSupabase()
      .from('generations')
      .select(JOB_COLUMNS)
      .eq('id', generationId)
      .eq('user_id', identity.userId)
      .eq('type', 'audio')
      .maybeSingle();
    if (error) throw error;
    row = data;
  } catch (err) {
    console.error('[sound-status] lookup failed —', err?.message || err);
    res.status(503).json({ error: 'Could not check your track right now. Please try again.' });
    return;
  }
  if (!row) {
    res.status(404).json({ error: 'Track not found.' });
    return;
  }

  try {
    res.status(200).json(await settleJob(row));
  } catch (err) {
    // A settle error (e.g. a database blip) says nothing about the job
    // itself — report "still working" so the client keeps polling rather than
    // telling the user a healthy job failed.
    console.error(`[sound-status ${row.id}] settle error —`, err?.message || err);
    res.status(200).json({ status: 'pending', stage: 'composing' });
  }
}
