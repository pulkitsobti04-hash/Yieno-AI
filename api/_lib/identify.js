/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/identify.js — resolves a request to a real, signed-in Supabase
// user. Requires a valid JWT (Authorization: Bearer <access_token>) — there
// is no anonymous path here. Generation is gated behind a real account
// (see supabase/schema.sql: credits/quotas are keyed to auth.uid()), so a
// request with no/invalid token is simply unauthenticated, not "anonymous."
import { getSupabase } from './supabase.js';

export async function resolveIdentity(req) {
  // Agent API (private, server to server): api/_lib/agentApi.js authenticates the shared secret and then runs the
  // existing handlers in-process with this JS property set. A property on the request OBJECT cannot be set by an
  // HTTP client (headers and body never become properties), so it can only come from that code.
  if (req && req.__agentUser && typeof req.__agentUser.userId === 'string') {
    return { userId: req.__agentUser.userId, email: null, emailVerified: false, via: 'agent' };
  }
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const { data, error } = await getSupabase().auth.getUser(token);
  if (error || !data?.user?.id) return null;

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    // Only a confirmed address may be trusted as who someone is (e.g. the admin check).
    emailVerified: Boolean(data.user.email_confirmed_at || data.user.confirmed_at),
  };
}
