/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/moderate.js — basic prompt validation before calling paid APIs.
// Not a substitute for a real moderation model, but catches empty/oversized/
// obviously-abusive prompts cheaply before we spend money on generation.

const MAX_PROMPT_LEN = 2000;

// Create Image and the image tools accept longer prompts. The Create Image and
// tool-page textareas cap typing at 4,000 characters (js/services/promptCounter.js
// IMAGE_PROMPT_MAX); this server limit is higher on purpose, leaving room for the
// style/aspect text the client appends (~160 chars), so anything the client lets
// a user type is always accepted. Well under the lowest real model limit
// (Grok Imagine: 8,000 characters).
// Currently unlimited (was 4,500) to match the client. Note Grok Imagine still
// rejects prompts over 8,000 characters upstream (the request fails and credits
// are refunded).
export const IMAGE_PROMPT_MAX_SERVER = Infinity;

// Deliberately narrow — real-world abuse (CSAM, non-consensual sexual content
// of real people, etc.) needs a proper moderation API; this is a cheap first
// filter, not the whole safety story.
const BLOCKED_PATTERNS = [
  /\bchild(ren)?\s+(sex|nude|naked|porn)/i,
  /\bcsam\b/i,
];

export function moderatePrompt(prompt, maxLen = MAX_PROMPT_LEN) {
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return { ok: false, error: 'Prompt is required.' };
  }
  const trimmed = prompt.trim();
  if (trimmed.length > maxLen) {
    return { ok: false, error: `Prompt too long (max ${maxLen} characters).` };
  }
  if (BLOCKED_PATTERNS.some(re => re.test(trimmed))) {
    return { ok: false, error: 'This prompt isn\'t allowed.' };
  }
  return { ok: true, prompt: trimmed };
}
