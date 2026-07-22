/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/supabaseClient.js — browser-side Supabase Auth client.
//
// This is a no-bundler vanilla JS site (plain <script type="module">, no
// Vite build in production), so the Supabase SDK is loaded as a UMD global
// via <script src=".../supabase-js@2/dist/umd/supabase.js"> in index.html
// (window.supabase) rather than a bare `import` — bare specifiers don't
// resolve without a bundler. This module wraps that global into the same
// ES-module shape the rest of the app already uses.
//
// The URL/anon key aren't hardcoded here — they're fetched once from
// /api/site (GET; safe to expose, gated by RLS, not secrecy) so per-environment
// values stay in Vercel env vars like everything else, instead of being
// committed to a JS file.

let _client = null;
let _initPromise = null;

async function initClient() {
  if (_client) return _client;
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    const res = await fetch('/api/site');
    if (!res.ok) throw new Error('Could not load auth config');
    const { supabaseUrl, supabaseAnonKey } = await res.json();

    if (typeof window.supabase?.createClient !== 'function') {
      throw new Error('Supabase SDK failed to load');
    }
    _client = window.supabase.createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    return _client;
  })();

  return _initPromise;
}

/** Resolves once the Supabase client is ready to use. */
export async function getSupabaseClient() {
  return initClient();
}

/** Resolves the current session's access token, or null if signed out
 *  (or if auth isn't reachable at all). */
export async function getAccessToken() {
  try {
    const client = await getSupabaseClient();
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  } catch (err) {
    return null;
  }
}

/** Resolves the current signed-in user ({ id, email }), or null. */
export async function getCurrentUser() {
  try {
    const client = await getSupabaseClient();
    const { data } = await client.auth.getUser();
    return data.user ?? null;
  } catch (err) {
    return null;
  }
}

/**
 * Subscribes to sign-in/sign-out. Calls back immediately with the current
 * state, then again on every change. Returns an unsubscribe function.
 * If auth isn't configured/reachable (e.g. /api/site unavailable), calls
 * back once with null (signed out) instead of leaving the caller hanging.
 */
export async function onAuthChange(callback) {
  let client;
  try {
    client = await getSupabaseClient();
  } catch (err) {
    callback(null);
    return () => {};
  }
  const { data: { session } } = await client.auth.getSession();
  callback(session?.user ?? null);
  const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => sub.subscription.unsubscribe();
}

export async function signInWithGoogle() {
  const client = await getSupabaseClient();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

/**
 * @returns {Promise<{ alreadyRegistered: boolean }>}
 */
export async function signUpWithEmail(email, password) {
  const client = await getSupabaseClient();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  // Supabase's anti-enumeration behavior: signing up with an email that
  // already has an account returns 200 with no error — the only tell is
  // an empty `identities` array (a genuinely new signup always has one
  // populated identity). Without this check, an already-registered user
  // clicking "Create Account" was told to "check your email" for a
  // confirmation email that never gets (re-)sent, which read as the
  // button silently not working.
  const alreadyRegistered = Array.isArray(data?.user?.identities) && data.user.identities.length === 0;
  return { alreadyRegistered };
}

export async function signInWithEmail(email, password) {
  const client = await getSupabaseClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut() {
  const client = await getSupabaseClient();
  await client.auth.signOut();
}
