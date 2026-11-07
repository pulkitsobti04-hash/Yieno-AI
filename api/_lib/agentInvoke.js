/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/agentInvoke.js — run one of the site's EXISTING handlers (api/image.js, api/video.js, ...) in-process
// on behalf of the agent user and capture what it answered.
//
// That is how the Agent API reuses the existing generation code, prices, star deduction, refunds and failure handling
// instead of copying any of it: the very same function the website calls does the work. The request carries
// `__agentUser` (see api/_lib/identify.js) in place of a user's login token.

/**
 * @param {Function} handler  a default export from api/*.js
 * @returns {Promise<{ status: number, body: any }>}
 */
export async function invokeHandler(handler, { method = 'POST', body, query = {}, userId }) {
  const cap = { status: 200, body: undefined, chunks: [], headers: {}, sent: false };
  const req = {
    method, body, query, headers: {}, socket: { remoteAddress: 'agent' },
    __agentUser: { userId },
  };
  const res = {
    get statusCode() { return cap.status; },
    set statusCode(v) { cap.status = v; },
    setHeader(k, v) { cap.headers[String(k).toLowerCase()] = v; return res; },
    getHeader(k) { return cap.headers[String(k).toLowerCase()]; },
    status(code) { cap.status = code; return res; },
    json(obj) { cap.body = obj; cap.sent = true; return res; },
    send(x) { cap.body = x; cap.sent = true; return res; },
    writeHead(code, headers) { cap.status = code; Object.entries(headers || {}).forEach(([k, v]) => { cap.headers[k.toLowerCase()] = v; }); return res; },
    write(chunk) { cap.chunks.push(String(chunk)); return true; },
    end(chunk) { if (chunk) cap.chunks.push(String(chunk)); cap.sent = true; return res; },
  };
  // The site's handlers hide the real provider error from the person who clicked Generate (api/_lib/publicError.js) but
  // log it with console.error. Keep a copy of what they logged during THIS call so the Agent API can give its one private
  // caller a plain reason label (see failureReason) without ever returning raw provider text.
  const logged = [];
  const original = console.error;
  console.error = (...args) => {
    try { logged.push(args.map((a) => (a && a.message) || String(a)).join(' ').slice(0, 400)); } catch { /* ignore */ }
    original.apply(console, args);
  };
  try {
    await handler(req, res);
  } finally {
    console.error = original;
  }
  if (!cap.sent) throw new Error('handler finished without answering');
  return { status: cap.status, body: cap.body, logged };
}

/**
 * A short, provider-neutral label for WHY a generation failed, from what the handler logged. Never raw text, never names.
 * @param {string[]} logged
 * @returns {string|null}
 */
export function failureReason(logged = []) {
  const text = logged.join(' \n ').toLowerCase();
  if (!text) return null;
  if (/exhausted|balance|locked|insufficient|payment|quota exceeded|billing/.test(text)) return 'provider_balance';
  if (/\b401\b|\b403\b|unauthori[sz]ed|forbidden|invalid.{0,12}(key|credential)|not configured|key missing/.test(text)) return 'provider_auth';
  if (/timed? ?out|timeout|etimedout|abort/.test(text)) return 'provider_timeout';
  if (/\b429\b|rate.?limit|too many|busy|overloaded|capacity|queue/.test(text)) return 'provider_busy';
  if (/safety|policy|nsfw|content/.test(text)) return 'content_policy';
  if (/\b5\d\d\b|unavailable|bad gateway|internal/.test(text)) return 'provider_down';
  return 'provider_error';
}
