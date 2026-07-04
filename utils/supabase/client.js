import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = import.meta.env.NEXT_PUBLIC_SUPABASE_URL
  ?? import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let _client = null;

export function createClient() {
  if (_client) return _client;
  _client = createBrowserClient(supabaseUrl, supabaseKey);
  return _client;
}

// Convenience singleton — import { supabase } from '@/utils/supabase/client.js'
export const supabase = createClient();
