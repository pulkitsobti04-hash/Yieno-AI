/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/supabase.js — service-role Supabase client for /api/* functions.
// Service role bypasses RLS — never expose this key to the browser.
import { createClient } from '@supabase/supabase-js';

let _client = null;

/** Tests only: swap in an in-memory client. Never called by application code. */
export function setSupabaseForTests(client) {
  _client = client;
}

export function getSupabase() {
  if (_client) return _client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) {
    throw new Error('Supabase is not configured (SUPABASE_URL / SUPABASE_SERVICE_KEY missing)');
  }
  _client = createClient(url, key, { auth: { persistSession: false } });
  return _client;
}
