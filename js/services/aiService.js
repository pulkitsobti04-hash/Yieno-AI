/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */
// js/services/aiService.js — Claude AI integration for scene generation

const ANTHROPIC_API_KEY = ''; // Set your key here or use a backend proxy
const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL   = 'claude-haiku-4-5-20251001';

const SCENE_TEMPLATES = {
  news: [
    'Opening broadcast with anchor desk establishing shot',
    'Breaking news lower thirds animation and graphics',
    'Expert interview cutaway with nameplate overlay',
    'Data visualization and statistics panel',
    'Closing outro with network logo sting',
  ],
  cinematic: [
    'Wide establishing shot with ambient drone footage',
    'Character introduction close-up with bokeh',
    'Rising action montage with intercut scenes',
    'Climax sequence with dynamic camera movement',
    'Resolution and pull-back fade-out',
  ],
  product: [
    'Product reveal on clean studio backdrop',
    'Feature detail macro shots with lighting sweep',
    'Lifestyle usage demonstration in real environment',
    'Comparison split-screen or before/after reveal',
    'CTA card with logo lockup and tagline',
  ],
  music: [
    'Beat drop intro with visual rhythm sync',
    'Verse visual sequence with lyric overlays',
    'Chorus color explosion and energy burst',
    'Bridge slowdown transition with depth-of-field',
    'Outro freeze-frame with fade to brand color',
  ],
  default: [
    'Scene introduction — establishing context and mood',
    'Main content development with supporting visuals',
    'Secondary beat with cutaway or B-roll layer',
    'Narrative progression toward climax',
    'Closing sequence with hook or CTA',
  ],
};

const VISUAL_STYLES = ['wide cinematic', 'medium close-up', 'overhead aerial', 'tracking dolly', 'static editorial'];
const GRADES       = ['cinematic teal-orange', 'documentary natural', 'commercial vivid', 'dark moody', 'airy high-key'];
const MUSIC_NOTES  = ['Ambient intro — 70 BPM', 'Rising tension — 95 BPM', '', 'Climax swell — 120 BPM', ''];

function detectTemplate(prompt) {
  const p = prompt.toLowerCase();
  if (/news|broadcast|anchor|reporter/.test(p))  return 'news';
  if (/product|launch|ad|commercial|brand/.test(p)) return 'product';
  if (/music|beat|song|artist|lyric/.test(p))    return 'music';
  if (/cinematic|film|reel|drama|story/.test(p)) return 'cinematic';
  return 'default';
}

function smartMock(prompt, options) {
  const template = SCENE_TEMPLATES[detectTemplate(prompt)];
  const segDur   = Math.max(4, Math.floor((options.duration || 30) / 5));
  const words    = prompt.trim().split(/\s+/).slice(0, 5).join(' ');

  return {
    title:    words || 'AI Generated Project',
    model:    'NovaMorph Scene Engine v2 (mock)',
    segments: template.map((label, i) => ({
      id:        i + 1,
      label,
      script:    `${label}. ${prompt.slice(0, 90)}${prompt.length > 90 ? '…' : ''}`,
      visual:    `${options.ratio || '16:9'} ${VISUAL_STYLES[i]} shot — ${GRADES[i]} grading`,
      voiceover: i === 0 ? 'Opening narration establishes the tone and context.' : i === 4 ? 'Closing statement reinforces the key message.' : '',
      duration:  segDur,
      bgMusic:   MUSIC_NOTES[i],
    })),
  };
}

export async function generateSceneBreakdown(prompt, options = {}) {
  if (ANTHROPIC_API_KEY) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type':                             'application/json',
          'x-api-key':                               ANTHROPIC_API_KEY,
          'anthropic-version':                        '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 1400,
          messages: [{
            role:    'user',
            content: `You are a professional AI video director. Break this concept into exactly 5 production segments.

Concept: "${prompt}"
Duration: ${options.duration || 30}s total | Preset: ${options.preset || 'Cinematic'} | Ratio: ${options.ratio || '16:9'}

Return ONLY valid JSON (no markdown fences, no extra text):
{"title":"short memorable title","model":"Claude Haiku","segments":[{"id":1,"label":"segment name","script":"what happens visually and narratively","visual":"camera style and color grade description","voiceover":"spoken words or empty string","duration":6,"bgMusic":"music note or empty string"}]}

Distribute duration evenly. Make scripts vivid and production-specific.`,
          }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw  = data.content?.[0]?.text?.trim() ?? '';
      const json = raw.startsWith('{') ? raw : raw.replace(/^```[a-z]*\n?/, '').replace(/\n?```$/, '');
      return JSON.parse(json);
    } catch (err) {
      console.warn('[NovaMorph AI] API error — falling back to smart mock:', err.message);
    }
  }

  return new Promise(resolve =>
    setTimeout(() => resolve(smartMock(prompt, options)), 1400)
  );
}
