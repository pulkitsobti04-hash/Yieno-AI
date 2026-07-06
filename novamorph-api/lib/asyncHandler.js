/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */

// Express 4 does not catch rejected promises from async route handlers —
// an unhandled rejection anywhere in one (e.g. Redis/Supabase down) takes
// down the whole process instead of returning a clean error response.
// Wrap every async handler with this so failures reach the error
// middleware in server.js instead of crashing.
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}
