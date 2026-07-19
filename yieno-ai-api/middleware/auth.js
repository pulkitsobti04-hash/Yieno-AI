import { supabaseAuth } from '../lib/supabase.js'
import { logger } from '../lib/logger.js'

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '')

  if (!token) {
    return res.status(401).json({
      error: 'Missing authorization header'
    })
  }

  const { data: { user }, error } = await supabaseAuth.auth.getUser(token)

  if (error || !user) {
    logger.warn({ error: error?.message }, 'Auth failed')
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  req.user = user
  next()
}
