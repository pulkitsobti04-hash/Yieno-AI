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

// Free-plan credits do NOT roll over — hard reset to the daily allowance
// every midnight UTC. Paid plans are untouched here; their credits carry
// over month to month and are topped up separately by the monthly grant
// below, so resetting them daily would erase real, unused balance.
async function resetFreeCredits() {
  logger.info('Starting daily free-plan credit reset')

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, plan')
    .eq('plan', 'free')

  if (error) {
    logger.error({ error }, 'Failed to fetch free-plan profiles for credit reset')
    return
  }

  const pipeline = getRedisClient().pipeline()
  profiles.forEach(({ id }) => pipeline.set(creditKey(id), CREDIT_DEFAULTS.free))
  await pipeline.exec()

  logger.info({ count: profiles.length }, 'Daily free-plan credit reset complete')
}

// Paid plans (starter/pro) get their monthly allowance ADDED to whatever
// they haven't spent — "paid credits roll over 1 month" — rather than
// overwritten, on the 1st of each month.
async function grantMonthlyCredits() {
  logger.info('Starting monthly paid-plan credit grant')

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, plan')
    .in('plan', ['starter', 'pro'])

  if (error) {
    logger.error({ error }, 'Failed to fetch paid profiles for monthly grant')
    return
  }
  if (profiles.length === 0) {
    logger.info('No paid-plan profiles to grant this month')
    return
  }

  const pipeline = getRedisClient().pipeline()
  profiles.forEach(({ id, plan }) => {
    pipeline.incrby(creditKey(id), CREDIT_DEFAULTS[plan])
  })
  await pipeline.exec()

  const { error: txErr } = await supabase.from('transactions').insert(
    profiles.map(({ id, plan }) => ({
      user_id: id, type: 'monthly_grant', amount: CREDIT_DEFAULTS[plan], action: null, job_id: null
    }))
  )
  if (txErr) logger.error({ error: txErr }, 'Monthly grant transaction log failed')

  logger.info({ count: profiles.length }, 'Monthly paid-plan credit grant complete')
}

// Free-plan reset runs at midnight UTC every day; the monthly grant runs
// at midnight UTC on the 1st of each month.
cron.schedule('0 0 * * *', resetFreeCredits, { timezone: 'UTC' })
cron.schedule('0 0 1 * *', grantMonthlyCredits, { timezone: 'UTC' })

logger.info('Credit reset/grant crons started')
