/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/data/cameraMoves.js — the choices in Smart Shot. Each is only a plain-language phrase that is
// added to the user's prompt ("<prompt>. Medium shot. Camera: slow push-in toward the subject, at a
// natural pace."), so it works with every video model and costs nothing extra. How closely a model
// follows a camera instruction depends on the model; none of this promises a particular result.
//
// `glyph` is the name of a small looping CSS animation (css/styles.css, .cam-glyph--*) that shows the
// move on the tile.

export const CAMERA_MOVES = [
  { id: 'static',    label: 'Static',     glyph: 'static',    phrase: 'a locked-off static camera' },
  { id: 'push-in',   label: 'Push in',    glyph: 'push-in',   phrase: 'a slow push-in toward the subject' },
  { id: 'pull-out',  label: 'Pull out',   glyph: 'pull-out',  phrase: 'a slow pull-out away from the subject' },
  { id: 'pan-left',  label: 'Pan left',   glyph: 'pan-left',  phrase: 'a smooth pan to the left' },
  { id: 'pan-right', label: 'Pan right',  glyph: 'pan-right', phrase: 'a smooth pan to the right' },
  { id: 'tilt-up',   label: 'Tilt up',    glyph: 'tilt-up',   phrase: 'a smooth tilt upward' },
  { id: 'orbit',     label: 'Orbit',      glyph: 'orbit',     phrase: 'a camera orbiting around the subject' },
  { id: 'crane',     label: 'Crane up',   glyph: 'crane',     phrase: 'a rising crane shot' },
  { id: 'tracking',  label: 'Tracking',   glyph: 'tracking',  phrase: 'a tracking shot following alongside the subject' },
  { id: 'handheld',  label: 'Handheld',   glyph: 'handheld',  phrase: 'a subtle handheld camera' },
  { id: 'dolly-zoom', label: 'Dolly zoom', glyph: 'dolly',    phrase: 'a dolly zoom (vertigo effect)' },
  { id: 'drone',     label: 'Drone',      glyph: 'drone',     phrase: 'a sweeping aerial drone flyover' },
];

export const SHOT_SIZES = [
  { id: 'wide',    label: 'Wide',        phrase: 'Wide establishing shot' },
  { id: 'medium',  label: 'Medium',      phrase: 'Medium shot' },
  { id: 'close',   label: 'Close-up',    phrase: 'Close-up shot' },
  { id: 'extreme', label: 'Extreme close-up', phrase: 'Extreme close-up shot' },
];

export const SHOT_SPEEDS = [
  { id: 'slow',    label: 'Slow',    phrase: 'at a slow, smooth pace' },
  { id: 'natural', label: 'Natural', phrase: 'at a natural pace' },
  { id: 'fast',    label: 'Fast',    phrase: 'at a fast, energetic pace' },
];

export const CAMERA_MOVE_BY_ID = Object.fromEntries(CAMERA_MOVES.map((m) => [m.id, m]));
export const SHOT_SIZE_BY_ID = Object.fromEntries(SHOT_SIZES.map((m) => [m.id, m]));
export const SHOT_SPEED_BY_ID = Object.fromEntries(SHOT_SPEEDS.map((m) => [m.id, m]));

/** The prompt that is sent: the user's words first, then the shot, move and pace. */
export function composeSmartShotPrompt(prompt, { camera, shot, speed }) {
  const text = String(prompt || '').trim().replace(/[.\s]+$/, '');
  const size = SHOT_SIZE_BY_ID[shot]?.phrase;
  const move = CAMERA_MOVE_BY_ID[camera]?.phrase;
  const pace = camera === 'static' ? '' : SHOT_SPEED_BY_ID[speed]?.phrase;
  return [text, size, move ? `Camera: ${move}${pace ? `, ${pace}` : ''}` : ''].filter(Boolean).join('. ') + '.';
}
