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
// js/services/scriptParser.js
// Validates a raw JSON scene array and returns a structured 5-segment timeline object.

const SEGMENT_COUNT   = 5;
const TRACK_DURATION  = 10;  // seconds per track
const OVERLAP         = 1;   // seconds of anti-burst overlap

const DEFAULT_VISUAL     = 'cinematic establishing shot, bokeh, 8K';
const DEFAULT_TRANSITION = 'fade';
const DEFAULT_MOOD       = 'cinematic';

/** Validate a single scene object. Returns array of error strings. */
function validateScene(scene, idx) {
  const errors = [];
  const label  = `Scene[${idx}]`;

  if (!scene || typeof scene !== 'object') {
    errors.push(`${label}: must be a plain object`);
    return errors;
  }
  if (scene.id == null)                   errors.push(`${label}: missing required field "id"`);
  if (!scene.script && !scene.narration)  errors.push(`${label}: must have "script" or "narration"`);
  if (scene.duration !== undefined && (typeof scene.duration !== 'number' || scene.duration <= 0)) {
    errors.push(`${label}: "duration" must be a positive number`);
  }
  if (scene.visual !== undefined && typeof scene.visual !== 'string') {
    errors.push(`${label}: "visual" must be a string`);
  }
  return errors;
}

/** Build one timeline segment from a validated scene. */
function buildSegment(scene, trackIdx) {
  const start    = trackIdx * (TRACK_DURATION - OVERLAP);
  const end      = start + TRACK_DURATION;
  const timeStr  = `${start}s – ${end}s`;

  return {
    id:          `segment-${trackIdx + 1}`,
    trackIndex:  trackIdx,
    label:       `Track ${trackIdx + 1}`,
    timeRange:   timeStr,
    start,
    end,
    duration:    TRACK_DURATION,
    script:      scene.script ?? scene.narration ?? '',
    visual:      scene.visual ?? DEFAULT_VISUAL,
    voiceover:   scene.voiceover ?? scene.voice ?? '',
    bgMusic:     scene.bgMusic   ?? scene.music ?? '',
    transition:  scene.transition ?? DEFAULT_TRANSITION,
    metadata: {
      sceneId: scene.id,
      mood:    scene.mood ?? DEFAULT_MOOD,
      tags:    Array.isArray(scene.tags) ? scene.tags : [],
    },
    status:      'queued',
    thumbnail:   null,
  };
}

/** Auto-fill a missing scene slot. */
function padScene(idx) {
  return {
    id:         `auto-${idx + 1}`,
    script:     `[Auto-generated continuation segment ${idx + 1}]`,
    visual:     DEFAULT_VISUAL,
    transition: 'dissolve',
    mood:       DEFAULT_MOOD,
  };
}

/**
 * Parse a script JSON array into a 5-segment timeline object.
 *
 * @param {Array|string} json  Raw JSON string or already-parsed array.
 * @returns {{
 *   isValid:  boolean,
 *   segments: Object[],
 *   metadata: Object,
 *   errors:   string[]
 * }}
 */
export function parseScript(json) {
  const errors = [];

  // --- 1. JSON parse if needed ---
  let scenes = json;
  if (typeof json === 'string') {
    try {
      scenes = JSON.parse(json);
    } catch (e) {
      return { isValid: false, segments: [], metadata: {}, errors: [`JSON.parse failed: ${e.message}`] };
    }
  }

  // --- 2. Validate root type ---
  if (!Array.isArray(scenes)) {
    return { isValid: false, segments: [], metadata: {}, errors: ['Root value must be a JSON array of scene objects.'] };
  }
  if (scenes.length === 0) {
    return { isValid: false, segments: [], metadata: {}, errors: ['Script array is empty — provide at least 1 scene.'] };
  }

  // --- 3. Validate each scene ---
  scenes.forEach((scene, i) => {
    errors.push(...validateScene(scene, i + 1));
  });

  if (errors.length > 0) {
    console.warn('[scriptParser] Validation warnings:', errors);
  }

  // --- 4. Take / pad to exactly SEGMENT_COUNT ---
  const segmentScenes = scenes.slice(0, SEGMENT_COUNT);
  while (segmentScenes.length < SEGMENT_COUNT) {
    segmentScenes.push(padScene(segmentScenes.length));
  }

  // --- 5. Build segment objects ---
  const segments = segmentScenes.map((scene, i) => buildSegment(scene, i));

  // --- 6. Aggregate metadata ---
  const totalDuration  = segments[segments.length - 1].end;
  const totalWords     = segments.reduce((n, s) => n + (s.script.match(/\w+/g) ?? []).length, 0);
  const hasVoiceover   = segments.some(s => s.voiceover);
  const hasMusic       = segments.some(s => s.bgMusic);

  return {
    isValid: errors.length === 0,
    segments,
    metadata: {
      totalDuration,
      segmentCount:      segments.length,
      totalWordCount:    totalWords,
      estimatedReadTime: Math.round(totalWords / 150),
      hasVoiceover,
      hasMusic,
      parsedAt: new Date().toISOString(),
    },
    errors,
  };
}

/**
 * Serialize timeline segments back to a JSON string (for export / download).
 * @param {Object[]} segments
 * @returns {string}
 */
export function serializeTimeline(segments) {
  const data = segments.map(s => ({
    id:         s.metadata.sceneId,
    timeRange:  s.timeRange,
    script:     s.script,
    visual:     s.visual,
    voiceover:  s.voiceover,
    bgMusic:    s.bgMusic,
    transition: s.transition,
    status:     s.status,
  }));
  return JSON.stringify(data, null, 2);
}
