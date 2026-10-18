/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/cors.js — shared CORS handling for /api/* serverless functions.
// Allows only origin(s) listed in ALLOWED_ORIGIN, never "*" — these endpoints
// hold API keys server-side and must not be freely callable from arbitrary
// origins. ALLOWED_ORIGIN accepts a comma-separated list so the prod domain
// and a local dev origin (e.g. http://127.0.0.1:5500) can both be allowed
// from one env var, without prod and local testing fighting over one value.

export function applyCors(req, res) {
  const isProd = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
  const defaults = isProd
    ? 'https://yieno-ai.vercel.app'
    : 'https://yieno-ai.vercel.app,http://localhost:5173,http://127.0.0.1:5173';
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || defaults)
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);
  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true; // caller should return immediately
  }
  return false;
}
