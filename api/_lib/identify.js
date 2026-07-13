/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/_lib/identify.js — resolves a request to a stable "identity" string,
// accepting either a real Supabase JWT (Authorization: Bearer) or a
// client-generated anonymous uuid (X-Anon-Id) — the vanilla frontend has
// no real auth wired up yet, matching the pattern already used by
// novamorph-api's own identify middleware.
import { getSupabase } from './supabase.js';

const ANON_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveIdentity(req) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const { data, error } = await getSupabase().auth.getUser(token);
    if (!error && data?.user?.id) {
      return { identity: data.user.id, authed: true };
    }
  }

  const anonId = req.headers['x-anon-id'];
  if (typeof anonId === 'string' && ANON_ID_RE.test(anonId)) {
    return { identity: `anon:${anonId}`, authed: false };
  }

  return null;
}
