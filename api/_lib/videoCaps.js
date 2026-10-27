// Daily cost-safety caps for video, independent of credits.
//
// A signed-in user with only the free daily credits can already afford a cheap clip every day, and
// accounts are free to make. These count how many videos STARTED today (UTC); failed jobs are
// refunded, so they do not count. Both limits can be changed in Vercel without touching code:
//   MAX_DAILY_VIDEOS_PER_USER   (default 10)   MAX_DAILY_VIDEO_GENERATIONS   (default 200, whole site)
// TESTING: both are skipped entirely unless ENFORCE_LIMITS=1 (see api/_lib/limits.js).

import { limitsEnforced } from './limits.js';

const envInt = (env, name, fallback) => {
  const n = parseInt(env[name] || '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/**
 * @returns {Promise<{ ok: true } | { ok: false, httpStatus: number, error: string }>}
 * Throws if the database cannot be read — the caller must treat that as "unavailable, not charged".
 */
export async function checkDailyVideoCaps(db, userId, now = new Date(), env = process.env) {
  if (!limitsEnforced(env)) return { ok: true };
  const dayStart = new Date(now); dayStart.setUTCHours(0, 0, 0, 0);
  const startedToday = (q) => q.eq('type', 'video').neq('status', 'failed').gte('created_at', dayStart.toISOString());
  const count = (q) => startedToday(q);
  const [mine, all] = await Promise.all([
    count(db.from('generations').select('id', { count: 'exact', head: true }).eq('user_id', userId)),
    count(db.from('generations').select('id', { count: 'exact', head: true })),
  ]);
  if (mine.error || all.error) throw mine.error || all.error;
  if ((mine.count ?? 0) >= envInt(env, 'MAX_DAILY_VIDEOS_PER_USER', 10)) {
    return { ok: false, httpStatus: 429, error: "You have reached today's video limit. It resets at midnight UTC." };
  }
  if ((all.count ?? 0) >= envInt(env, 'MAX_DAILY_VIDEO_GENERATIONS', 200)) {
    return { ok: false, httpStatus: 503, error: 'High demand right now — video capacity resets at midnight UTC. Please try again later.' };
  }
  return { ok: true };
}
