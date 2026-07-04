import 'dotenv/config'
import cron from 'node-cron'
import { createClient } from '@supabase/supabase-js'
import { getRedisClient, creditKey, CREDIT_DEFAULTS } from '../lib/redis.js'
import { logger } from '../lib/logger.js'

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  throw new Error('Missing Supabase env vars')
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

async function resetAllCredits() {
  logger.info('Starting daily credit reset')

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, plan')

  if (error) {
    logger.error({ error }, 'Failed to fetch profiles for credit reset')
    return
  }

  // Batch Redis pipeline for efficiency — O(n) single round-trip
  const pipeline = getRedisClient().pipeline()

  profiles.forEach(({ id, plan }) => {
    const amount = CREDIT_DEFAULTS[plan] || CREDIT_DEFAULTS.free
    pipeline.set(creditKey(id), amount)
  })

  await pipeline.exec()

  logger.info({ count: profiles.length }, 'Daily credit reset complete')
}

// Run at midnight UTC every day
cron.schedule('0 0 * * *', resetAllCredits, { timezone: 'UTC' })

logger.info('Credit reset cron started')
