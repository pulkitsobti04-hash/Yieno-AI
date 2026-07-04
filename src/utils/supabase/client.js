import { createBrowserClient } from '@supabase/ssr'

let _client = null

export function createClient() {
  if (_client) return _client
  _client = createBrowserClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  )
  return _client
}

export const supabase = createClient()
