import { Redis } from '@upstash/redis'
import { logger } from './logger.js'

// Upstash isn't provisioned in every environment yet (e.g. first deploy
// before credentials exist). Constructing the client eagerly with a
// missing url/token throws synchronously and kills the whole process at
// import time — so build it lazily and surface a clear runtime error
// from the functions below instead of crash-looping on boot.
let _redis = null
function client() {
  if (_redis) return _redis
  if (!process.env.UPSTASH_REDIS_URL || !process.env.UPSTASH_REDIS_TOKEN) {
    throw new Error('Upstash Redis is not configured (UPSTASH_REDIS_URL / UPSTASH_REDIS_TOKEN missing)')
  }
  _redis = new Redis({
    url: process.env.UPSTASH_REDIS_URL,
    token: process.env.UPSTASH_REDIS_TOKEN,
    retry: {
      retries: 3,
      backoff: (attempt) => Math.min(attempt * 200, 2000)
    }
  })
  return _redis
}

// Raw client access for scripts that need it directly (e.g. the credit
// reset cron, which pipelines writes for every user in one round trip).
export function getRedisClient() {
  return client()
}

export const CREDIT_DEFAULTS = {
  free: 200,
  starter: 4000,
  pro: 12000,
  studio: 24000
}

export const CREDIT_COSTS = {
  'video-5s': 15,
  'video-10s': 25,
  'image': 1,
  'voice': 3,
  'talking-head': 5
}

export function creditKey(userId) {
  return `nm:credits:${userId}`
}

export function rateLimitKey(userId, action) {
  return `nm:rl:${action}:${userId}`
}

// Atomic credit deduction using Lua script
// Prevents race conditions in concurrent requests
export async function deductCredits(userId, amount) {
  const key = creditKey(userId)

  // Lua script: atomic read-check-decrement
  const lua = `
    local current = redis.call('GET', KEYS[1])
    if current == false then
      redis.call('SET', KEYS[1], 200)
      current = 200
    end
    current = tonumber(current)
    if current < tonumber(ARGV[1]) then
      return -1
    end
    return redis.call('DECRBY', KEYS[1], ARGV[1])
  `

  const result = await client().eval(lua, [key], [amount])

  if (result === -1) {
    return { success: false, remaining: 0 }
  }
  return { success: true, remaining: result }
}

export async function refundCredits(userId, amount) {
  try {
    return await client().incrby(creditKey(userId), amount)
  } catch (err) {
    // Refunds are best-effort — never let a refund failure mask the
    // original error that triggered it.
    logger.error({ err, userId, amount }, 'Credit refund failed')
    return null
  }
}

export async function getCredits(userId) {
  const val = await client().get(creditKey(userId))
  if (val === null) {
    await client().set(creditKey(userId), CREDIT_DEFAULTS.free)
    return CREDIT_DEFAULTS.free
  }
  return parseInt(val)
}
