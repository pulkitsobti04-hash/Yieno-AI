/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/storage.js — persists generated media to Supabase Storage.
// Veo's returned video URI can expire, so video generations get downloaded
// and re-hosted here rather than serving the raw Google URI to users.
import { getSupabase } from './supabase.js';

const BUCKET = 'generations';

export function generationKey(userId, type, ext) {
  const safeId = userId.replace(/[^a-zA-Z0-9:_-]/g, '_');
  return `${safeId}/${type}-${Date.now()}.${ext}`;
}

export async function uploadBuffer(buffer, key, contentType) {
  const supabase = getSupabase();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(key, buffer, { contentType, upsert: false });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
  return data.publicUrl;
}
