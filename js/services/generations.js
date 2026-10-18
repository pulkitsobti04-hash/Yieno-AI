/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/generations.js — a signed-in user's own generation history
// (the /library page). Reads/deletes go straight through the Supabase JS
// client rather than a custom API route: RLS on public.generations already
// scopes both to `user_id = auth.uid()`, so there's nothing a server route
// would add here except latency.
import { getSupabaseClient, getCurrentUser } from './supabaseClient.js';

/**
 * @param {{ limit?: number }} [opts] `limit` caps the rows fetched (newest
 *   first) — the Studio hub's "Jump back in" only needs a handful; the Library
 *   passes nothing and gets everything, as before.
 */
export async function getMyGenerations({ limit } = {}) {
  // RLS is the real gate, but never rely on it alone for per-account data: ask
  // for this user's rows explicitly and drop anything that isn't theirs, so a
  // misconfigured policy can't surface another account's creations.
  const user = await getCurrentUser();
  if (!user) {
    const err = new Error('Sign in to see your creations');
    err.needsAuth = true;
    throw err;
  }
  const client = await getSupabaseClient();
  let query = client
    .from('generations')
    .select('id, user_id, type, prompt, output_url, status, credits_spent, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).filter((row) => row.user_id === user.id);
}

export async function deleteGeneration(id) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in to delete creations');
  const client = await getSupabaseClient();
  const { error } = await client.from('generations').delete().eq('id', id).eq('user_id', user.id);
  if (error) throw error;
}
