/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/soundJobs.js — the state machine behind async Create Music jobs.
// Used by api/sound-status.js (every client poll) and api/sound.js (a
// best-effort sweep of the caller's own abandoned jobs before a new submit).
//
// A job is a `generations` row (type 'audio') that starts 'pending' with a
// provider queue handle in `provider_job`. settleJob() looks at the provider
// once and moves it to exactly one terminal state:
//   complete — audio re-hosted, output_url set, credits kept
//   failed   — credits refunded + daily quota released, honest generic message
//
// Every terminal transition is an atomic "update … where status = 'pending'".
// refund_credits() is NOT idempotent (calling it twice refunds twice), so only
// the caller whose update actually flipped the row may refund/release; a
// concurrent poll that lost the race just re-reads the winner's result.
//
// Real provider errors are logged server-side only; the client only ever gets
// the generic messages below (no provider name, no raw error text).
import { checkFalAudioJob, cancelFalJob } from './falai.js';
import { rehostFalResult } from './storage.js';
import { refundCredits, releaseAudioQuota } from './credits.js';
import { getSupabase } from './supabase.js';

/** A job still unfinished after this long is cancelled and refunded. */
export const STALE_MS = 15 * 60 * 1000;

export const MSG_FAILED = 'Music generation failed. Your credits have been refunded.';
export const MSG_POLICY = "Your lyrics or description were flagged by our content policy. Please try different wording — you haven't been charged.";
export const MSG_TIMEOUT = 'Music generation took too long and was cancelled. Your credits have been refunded.';
export const MSG_UNREACHABLE = "The generated music could not be retrieved. Please try again — you haven't been charged.";

const JOB_COLUMNS = 'id, user_id, status, output_url, credits_spent, created_at, provider_job';

function realDeps() {
  return {
    check: checkFalAudioJob,
    cancel: cancelFalJob,
    rehost: rehostFalResult,
    refund: refundCredits,
    release: releaseAudioQuota,
    db: getSupabase(),
    now: () => Date.now(),
    log: (...a) => console.error(...a),
  };
}

function friendlyError(err) {
  if (err?.code === 'STALE') return MSG_TIMEOUT;
  if (err?.code === 'FAL_RESULT_UNREACHABLE') return MSG_UNREACHABLE;
  const text = String(err?.message || err || '');
  if (/safety|content_policy|nsfw|copyright|moderation|prohibited|flagged/i.test(text)) return MSG_POLICY;
  return MSG_FAILED;
}

// Atomic pending -> `patch`. True only for the single caller that won.
async function flip(deps, row, patch) {
  const { data, error } = await deps.db
    .from('generations')
    .update(patch)
    .eq('id', row.id)
    .eq('status', 'pending')
    .select('id');
  if (error) throw error;
  return Array.isArray(data) && data.length > 0;
}

async function failJob(deps, row, err) {
  deps.log(`[sound-job ${row.id}] failed —`, err?.message || err);
  const won = await flip(deps, row, { status: 'failed' });
  if (won) {
    // Flip FIRST, refund second: the reverse order could double-refund on a
    // retry. If the refund itself throws we log loudly (row id + amount) so it
    // can be reconciled by hand rather than silently swallowed.
    try {
      await deps.refund(row.user_id, row.credits_spent, row.id);
    } catch (refundErr) {
      deps.log(`[sound-job ${row.id}] REFUND FAILED for user ${row.user_id}, ${row.credits_spent} credits —`, refundErr?.message || refundErr);
    }
    try {
      await deps.release(row.user_id);
    } catch (releaseErr) {
      deps.log(`[sound-job ${row.id}] quota release failed —`, releaseErr?.message || releaseErr);
    }
  }
  return { status: 'failed', error: friendlyError(err) };
}

async function completeJob(deps, row, audio) {
  let url;
  try {
    url = await deps.rehost(audio.url, row.user_id, 'audio', 'sound-status');
  } catch (err) {
    return failJob(deps, row, err);
  }
  const won = await flip(deps, row, { status: 'complete', output_url: url });
  if (won) return { status: 'complete', audioUrl: url };

  // Lost the race to a concurrent poll — report whatever the winner recorded.
  const { data } = await deps.db.from('generations').select('status, output_url').eq('id', row.id).maybeSingle();
  if (data?.status === 'complete' && data.output_url) return { status: 'complete', audioUrl: data.output_url };
  if (data?.status === 'failed') return { status: 'failed', error: MSG_FAILED };
  return { status: 'pending', stage: 'composing' };
}

/**
 * Looks at one job's provider state once and settles it if it's finished,
 * failed, or stale. `row` needs the JOB_COLUMNS fields.
 * @returns {Promise<{ status: 'pending', stage?: string } | { status: 'complete', audioUrl: string } | { status: 'failed', error: string }>}
 */
export async function settleJob(row, deps = realDeps()) {
  if (row.status === 'complete' && row.output_url) return { status: 'complete', audioUrl: row.output_url };
  if (row.status === 'failed') return { status: 'failed', error: MSG_FAILED };

  const job = row.provider_job;
  if (!job?.statusUrl || !job?.responseUrl) return { status: 'pending', stage: 'queued' };

  const stale = deps.now() - Date.parse(row.created_at) > STALE_MS;
  const check = await deps.check(job);

  if (check.state === 'completed') return completeJob(deps, row, check.audio);
  if (check.state === 'failed') return failJob(deps, row, check.error);

  // Pending or unknown (a transient provider blip — never a reason to fail a
  // job that isn't stale yet).
  if (stale) {
    await deps.cancel(job.cancelUrl);
    return failJob(deps, row, Object.assign(new Error('job exceeded the server-side time limit'), { code: 'STALE' }));
  }
  return { status: 'pending', stage: check.stage || 'composing' };
}

/**
 * Best-effort: settles the caller's own stale pending jobs (older than
 * STALE_MS) — refunding, or keeping and finishing any that actually completed
 * at the provider. Called before a new submit so a user who abandoned a tab
 * gets their stuck credits back without needing a scheduled job. Never throws,
 * so it can never block the new request.
 */
export async function resolveStaleJobs(userId, deps = realDeps()) {
  try {
    const cutoff = new Date(deps.now() - STALE_MS).toISOString();
    const { data: rows, error } = await deps.db
      .from('generations')
      .select(JOB_COLUMNS)
      .eq('user_id', userId)
      .eq('type', 'audio')
      .eq('status', 'pending')
      .not('provider_job', 'is', null)
      .lt('created_at', cutoff)
      .limit(3);
    if (error) throw error;
    for (const row of rows || []) {
      try {
        await settleJob(row, deps);
      } catch (err) {
        deps.log(`[sound-job ${row.id}] stale sweep failed —`, err?.message || err);
      }
    }
  } catch (err) {
    deps.log('[sound-jobs] stale sweep failed —', err?.message || err);
  }
}

export { JOB_COLUMNS };
