import Replicate from 'replicate'

// Same lazy-construction reasoning as lib/redis.js — don't crash the
// whole process at import time if REPLICATE_API_TOKEN isn't set yet.
let _replicate = null
export function getReplicate() {
  if (_replicate) return _replicate
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error('Replicate is not configured (REPLICATE_API_TOKEN missing)')
  }
  _replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN })
  return _replicate
}

// wavespeedai/wan-2.1-t2v-480p is served as a versioned Replicate model.
// Pin the version hash so predictions don't silently drift to a newer
// (possibly incompatible) model revision. Resolved once at boot via
// `replicate models get` — update if the model publishes a new version.
export const VIDEO_MODEL_VERSION =
  process.env.REPLICATE_VIDEO_MODEL_VERSION ||
  'wavespeedai/wan-2.1-t2v-480p'
