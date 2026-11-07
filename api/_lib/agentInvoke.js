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
  await handler(req, res);
  if (!cap.sent) throw new Error('handler finished without answering');
  return { status: cap.status, body: cap.body };
}
