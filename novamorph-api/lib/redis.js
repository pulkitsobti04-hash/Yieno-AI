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

// Video is ~25-45x more expensive than an image (5s video ≈ $0.25-0.50 vs
// an image ≈ $0.01-0.02 via fal/Stability) — so credit rates are generous
// for images and strict for video. The global MAX_DAILY_FAL_SPEND_USD
// kill-switch below (reserveDailyBudget) is the real safety net; these
// numbers are the UX-facing balance.
// Free plan gets a small daily image allowance plus a separate LIFETIME
// (not daily) video allowance — see useFreeVideo below. Starter/Pro
// credits are a monthly grant that rolls over (see cron/resetCredits.js).
export const CREDIT_DEFAULTS = {
  free: 20,
  starter: 500,
  pro: 1500
}

export const FREE_LIFETIME_VIDEOS = 3

// Single source of truth for what every action costs — the UI must read
// this (via GET /api/credits) rather than hardcode its own copy, so the
// displayed price and the charged price can never drift apart.
export const CREDIT_COSTS = {
  image: 1,
  video_5s: 15,
  video_10s: 30,
  voice: 1,
  'talking-head': 1,
  chat: 0
}

// Real-world $ cost estimates used only for the spend guard below — NOT
// the credit price shown to users. Update if fal's/Stability's pricing
// changes.
export const ESTIMATED_COST_USD = {
  video_5s: 0.25, // 5s @ 480p, $0.05/s
  video_10s: 0.50,
  image: 0.02
}

export function creditKey(userId) {
  return `nm:credits:${userId}`
}

export function rateLimitKey(userId, action) {
  return `nm:rl:${action}:${userId}`
}

function todayUTC() {
  return new Date().toISOString().slice(0, 10) // YYYY-MM-DD
}

export function dailyCountKey(userId) {
  return `nm:daily-count:${todayUTC()}:${userId}`
}

export function dailySpendKey() {
  return `nm:daily-spend:${todayUTC()}`
}

// Atomic credit deduction using Lua script
// Prevents race conditions in concurrent requests
export async function deductCredits(userId, amount) {
  const key = creditKey(userId)

  // Lua script: atomic read-check-decrement
  const lua = `
    local current = redis.call('GET', KEYS[1])
    if current == false then
      redis.call('SET', KEYS[1], ${CREDIT_DEFAULTS.free})
      current = ${CREDIT_DEFAULTS.free}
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

// Hard per-identity daily generation cap + a global daily $ spend
// kill-switch, on top of the credit balance — a bug or a single abusive
// client burning through credits (or a credit-system bug) still can't
// drain the fal.ai balance past MAX_DAILY_FAL_SPEND_USD in one day.
// Atomic: checks both caps and reserves the spend in one round trip so
// concurrent requests can't both slip through above the limit.
export async function reserveDailyBudget(userId, type) {
  const dailyCap = parseInt(process.env.DAILY_FREE_GENERATIONS || '200')
  const maxSpend = parseFloat(process.env.MAX_DAILY_FAL_SPEND_USD || '15')
  const estCost = ESTIMATED_COST_USD[type] ?? 0.25

  const lua = `
    local userCount = tonumber(redis.call('GET', KEYS[1]) or '0')
    if userCount >= tonumber(ARGV[1]) then
      return 'USER_CAP'
    end
    local globalSpend = tonumber(redis.call('GET', KEYS[2]) or '0')
    if globalSpend + tonumber(ARGV[2]) > tonumber(ARGV[3]) then
      return 'BUDGET_CAP'
    end
    redis.call('INCR', KEYS[1])
    redis.call('EXPIRE', KEYS[1], 172800)
    redis.call('INCRBYFLOAT', KEYS[2], ARGV[2])
    redis.call('EXPIRE', KEYS[2], 172800)
    return 'OK'
  `

  const result = await client().eval(
    lua,
    [dailyCountKey(userId), dailySpendKey()],
    [dailyCap, estCost, maxSpend]
  )
  return { result, estCost }
}

// Rolls back both counters on generation failure — a failed generation
// shouldn't count against the user's daily cap or the spend budget.
export async function releaseDailyBudget(userId, estCost) {
  try {
    await client().decr(dailyCountKey(userId))
    await client().incrbyfloat(dailySpendKey(), -estCost)
  } catch (err) {
    logger.error({ err, userId }, 'Daily budget release failed')
  }
}

// ── Free-plan lifetime video allowance ──────────────────────────
// Free plan gets 3 videos total, ever — not a daily quota — as a taste
// before upgrading. Stored separately from the credit balance (which
// only ever covers images on the free plan) with no TTL, since it must
// persist for the identity's whole lifetime, not reset at midnight.
export function freeVideoKey(userId) {
  return `nm:free-videos:${userId}`
}

// Atomic check-and-increment so concurrent requests can't both slip
// through past the cap.
export async function useFreeVideo(userId, limit = FREE_LIFETIME_VIDEOS) {
  const key = freeVideoKey(userId)
  const lua = `
    local used = tonumber(redis.call('GET', KEYS[1]) or '0')
    if used >= tonumber(ARGV[1]) then
      return -1
    end
    return redis.call('INCR', KEYS[1])
  `
  const result = await client().eval(lua, [key], [limit])
  if (result === -1) return { success: false, used: limit, limit }
  return { success: true, used: result, limit }
}

// Best-effort rollback on generation failure — mirrors refundCredits.
export async function releaseFreeVideo(userId) {
  try {
    const val = await client().decr(freeVideoKey(userId))
    if (val < 0) await client().set(freeVideoKey(userId), 0)
  } catch (err) {
    logger.error({ err, userId }, 'Free video release failed')
  }
}

export async function getFreeVideoUsage(userId) {
  const val = await client().get(freeVideoKey(userId))
  return val === null ? 0 : parseInt(val)
}
