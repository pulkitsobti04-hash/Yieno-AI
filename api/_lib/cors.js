/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/_lib/cors.js — shared CORS handling for /api/* serverless functions.
// Allows only ALLOWED_ORIGIN, never "*" — these endpoints hold API keys
// server-side and must not be freely callable from arbitrary origins.

export function applyCors(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
  const origin = req.headers.origin;

  if (origin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Anon-Id');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true; // caller should return immediately
  }
  return false;
}
