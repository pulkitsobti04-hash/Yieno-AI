/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/agentStore.js — the two tables behind the private Agent API (supabase/migrations/20261107_agent_api.sql):
//   agent_idempotency  one row per Idempotency-Key: the request hash and, once finished, the stored response
//   agent_calls        one row per call: time, endpoint, model, variant, stars, status, key, error
// Service-role only (RLS on, no policies); nothing here is reachable from a browser.
import { getSupabase } from './supabase.js';

const DUPLICATE_KEY = '23505'; // Postgres unique_violation

/**
 * Claim an idempotency key.
 * @returns {Promise<{state:'fresh'} | {state:'replay', httpStatus:number, response:any} | {state:'conflict'} | {state:'in_progress'}>}
 */
export async function beginIdempotent({ key, userId, endpoint, hash }) {
  const db = getSupabase();
  const { error } = await db.from('agent_idempotency').insert({
    idempotency_key: key, user_id: userId, endpoint, request_hash: hash, status: 'processing',
  });
  if (!error) return { state: 'fresh' };
  if (error.code !== DUPLICATE_KEY) throw error;

  const { data: row, error: readErr } = await db.from('agent_idempotency')
    .select('idempotency_key, user_id, endpoint, request_hash, status, http_status, response')
    .eq('idempotency_key', key).maybeSingle();
  if (readErr) throw readErr;
  if (!row) throw new Error('idempotency row vanished');       // deleted between the insert and the read: caller retries
  if (row.user_id !== userId || row.endpoint !== endpoint || row.request_hash !== hash) return { state: 'conflict' };
  if (row.status === 'done') return { state: 'replay', httpStatus: row.http_status, response: row.response };
  return { state: 'in_progress' };
}

/** Store the final answer; every later request with this key and the same body gets exactly this back. */
export async function finishIdempotent({ key, httpStatus, response }) {
  const { error } = await getSupabase().from('agent_idempotency')
    .update({ status: 'done', http_status: httpStatus, response, updated_at: new Date().toISOString() })
    .eq('idempotency_key', key);
  if (error) throw error;
}

/** Nothing was done (validation error, not enough stars): free the key so the caller can fix the request and reuse it. */
export async function releaseIdempotent({ key }) {
  const { error } = await getSupabase().from('agent_idempotency').delete()
    .eq('idempotency_key', key).eq('status', 'processing');
  if (error) throw error;
}

/** Best effort: a logging failure must never fail (or double-run) a generation. */
export async function logCall(entry) {
  try {
    const { error } = await getSupabase().from('agent_calls').insert({
      endpoint: entry.endpoint,
      model: entry.model ?? null,
      variant: entry.variant ?? null,
      stars: entry.stars ?? 0,
      status: entry.status,
      idempotency_key: entry.idempotencyKey ?? null,
      error: entry.error ? String(entry.error).slice(0, 500) : null,
      job_id: entry.jobId ?? null,
      http_status: entry.httpStatus ?? null,
      duration_ms: entry.durationMs ?? null,
    });
    if (error) throw error;
  } catch (err) {
    console.error('[agent] could not write agent_calls —', err?.message || err);
  }
}

/** A job finished (or failed): bring its log row up to date. Best effort. */
export async function updateJobCall(jobId, { status, stars, error }) {
  try {
    const { error: e } = await getSupabase().from('agent_calls')
      .update({ status, stars, error: error ? String(error).slice(0, 500) : null })
      .eq('job_id', jobId);
    if (e) throw e;
  } catch (err) {
    console.error('[agent] could not update agent_calls —', err?.message || err);
  }
}
