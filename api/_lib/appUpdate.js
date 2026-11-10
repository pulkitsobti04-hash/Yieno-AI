/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/appUpdate.js — GET /api/agent/app-update: the newest Yieno Studio desktop release, for the app's built-in updater.
//
// Same Bearer auth as the rest of the Agent API (handled in agentApi.js before this runs). The installer itself sits in a PRIVATE Supabase Storage bucket
// ("app-releases"); this endpoint returns the version, changelog, sha256 and a SHORT-LIVED signed download URL (10 minutes). The bucket path is never exposed,
// and when the caller already has the newest version (?current=1.2.3) no URL is signed at all.
import { getSupabase } from './supabase.js';

export const RELEASE_BUCKET = 'app-releases';
export const SIGN_SECONDS = 600;

/** "1.10.2" -> [1, 10, 2]. Anything after a "-" (like "-dev") is ignored. */
export function versionParts(v) {
  return String(v ?? '').split('-')[0].split('.').map((x) => parseInt(x, 10)).map((n) => (Number.isFinite(n) ? n : 0));
}

export function isNewer(latest, current) {
  const a = versionParts(latest);
  const b = versionParts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** Returns { status, body }. `db` is injectable for tests. */
export async function appUpdate({ current = '', db = null } = {}) {
  const supabase = db || getSupabase();
  const { data: row, error } = await supabase.from('app_releases').select('version, file_path, file_name, sha256, size_bytes, changelog, min_version')
    .eq('is_latest', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) {
    console.error('[agent] app-update lookup failed —', error.message || error);
    return { status: 503, body: { error: 'The update service is not available right now.' } };
  }
  if (!row) return { status: 404, body: { error: 'No release has been published yet.' } };

  const base = { version: row.version, changelog: row.changelog || '', sha256: row.sha256, size: row.size_bytes ?? null, file_name: row.file_name || null, min_version: row.min_version || null };
  if (current && !isNewer(row.version, current)) return { status: 200, body: { ...base, update_available: false } };

  // Large installers live in a public GitHub release (Supabase free plan caps uploads at 50 MB): file_path is then a full https URL. The app still verifies the SHA-256.
  if (/^https:\/\//i.test(row.file_path || '')) return { status: 200, body: { ...base, update_available: true, url: row.file_path, expires_in: null } };

  const { data: signed, error: signError } = await supabase.storage.from(RELEASE_BUCKET).createSignedUrl(row.file_path, SIGN_SECONDS);
  if (signError || !signed?.signedUrl) {
    console.error('[agent] app-update could not sign the installer URL —', signError?.message || 'no url');
    return { status: 503, body: { error: 'The update download is not available right now.' } };
  }
  return { status: 200, body: { ...base, update_available: true, url: signed.signedUrl, expires_in: SIGN_SECONDS } };
}
