/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/starifyApi.js — the backend keeps saying "credits" (field names,
// DB columns and the human messages it returns). The UI calls them "stars".
// This wraps window.fetch so the `error` / `message` text of our own /api/*
// JSON replies reads "stars" wherever a person will see it. Only those two
// string fields are touched; numbers, ids and every other field pass through
// untouched, and the server is not changed.
const WORD = /\bcredits\b/g;
const WORD1 = /\bcredit\b(?! card)/g;

export function starify(text) {
  return String(text)
    .replace(/\bCredits\b/g, 'Stars')
    .replace(WORD, 'stars')
    .replace(/\bCredit\b(?! card)/g, 'Star')
    .replace(WORD1, 'star');
}

let installed = false;
export function installStarify() {
  if (installed || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const res = await original(...args);
    try {
      const first = args[0];
      const url = typeof first === 'string' ? first : (first && first.url) || '';
      if (!url.includes('/api/') || !/json/i.test(res.headers.get('content-type') || '')) return res;
      const text = await res.clone().text();
      if (!/credit/i.test(text)) return res;
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') return res;
      let changed = false;
      for (const key of ['error', 'message']) {
        if (typeof data[key] === 'string' && /credit/i.test(data[key])) {
          data[key] = starify(data[key]);
          changed = true;
        }
      }
      if (!changed) return res;
      return new Response(JSON.stringify(data), { status: res.status, statusText: res.statusText, headers: res.headers });
    } catch {
      return res;
    }
  };
}
