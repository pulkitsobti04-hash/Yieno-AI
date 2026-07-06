/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { supabaseAuth } from '../lib/supabase.js'
import { logger } from '../lib/logger.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The vanilla frontend has no real login yet — only a decorative auth
// UI. Rather than block generation on building a full Supabase-auth
// flow into it, accept a client-generated anonymous UUID (persisted in
// localStorage, sent as X-Anon-Id) as the identity for credits/rate
// limiting/ownership. A real Supabase JWT (Authorization: Bearer) is
// still preferred and used whenever present.
export async function identify(req, res, next) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')
    if (token) {
      const { data: { user }, error } = await supabaseAuth.auth.getUser(token)
      if (!error && user) {
        req.user = user
        req.anonymous = false
        return next()
      }
      logger.warn({ error: error?.message }, 'Bearer token present but invalid — falling back to X-Anon-Id')
    }

    const anonId = req.headers['x-anon-id']
    if (!anonId || !UUID_RE.test(anonId)) {
      return res.status(400).json({
        error: 'Missing identity. Send either an Authorization: Bearer token or an X-Anon-Id header (a client-generated UUID).'
      })
    }
    req.user = { id: anonId }
    req.anonymous = true
    next()
  } catch (err) {
    next(err)
  }
}
