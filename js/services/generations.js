/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/generations.js — a signed-in user's own generation history
// (the /library page). Reads/deletes go straight through the Supabase JS
// client rather than a custom API route: RLS on public.generations already
// scopes both to `user_id = auth.uid()`, so there's nothing a server route
// would add here except latency.
import { getSupabaseClient } from './supabaseClient.js';

/**
 * @param {{ limit?: number }} [opts] `limit` caps the rows fetched (newest
 *   first) — the Studio hub's "Jump back in" only needs a handful; the Library
 *   passes nothing and gets everything, as before.
 */
export async function getMyGenerations({ limit } = {}) {
  const client = await getSupabaseClient();
  let query = client
    .from('generations')
    .select('id, type, prompt, output_url, status, credits_spent, created_at')
    .order('created_at', { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function deleteGeneration(id) {
  const client = await getSupabaseClient();
  const { error } = await client.from('generations').delete().eq('id', id);
  if (error) throw error;
}
