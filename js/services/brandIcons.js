/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// js/services/brandIcons.js — simplified monochrome platform marks, drawn
// stroke-based (1.8px) to match Lucide's style. Not emoji, not full
// trademark-exact logos — clean recognizable glyphs for a connected-
// platforms row / footer, sized via the calling element's font-size (they
// use currentColor + em-relative viewBoxes so they drop in like an icon
// font would).

const BRAND_PATHS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10.5 9.5v5l4.5-2.5z" fill="currentColor" stroke="none"/>',
  whatsapp: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M8.5 8.8c0-.5.4-1 1-1h.6c.3 0 .6.2.7.5l.6 1.6a.9.9 0 0 1-.2 1l-.6.6c.5 1 1.4 1.9 2.4 2.4l.6-.6a.9.9 0 0 1 1-.2l1.6.6c.3.1.5.4.5.7v.6c0 .6-.5 1-1 1-3.6 0-7.2-3.6-7.2-7.2z"/>',
  facebook: '<path d="M14 21v-7h2.5l.5-3H14V9c0-.9.3-1.5 1.7-1.5H17V5c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5V11H8v3h2v7z"/>',
  snapchat: '<path d="M12 3c2.3 0 4 1.9 4 4.3 0 1 0 2 .3 2.7.2.5.9.6 1.5.5.4 0 .8.3.6.8-.2.6-1 1-1.7 1.3.3.6 1.4 1.1 2.3 1.3.4.1.4.7 0 .9-.5.3-1.2.5-1.7.7-.1.3-.2.7-.5.8-.4.2-1 0-1.7.2-.6.2-1.1 1-2.6 1s-2-.8-2.6-1c-.7-.2-1.3 0-1.7-.2-.3-.1-.4-.5-.5-.8-.5-.2-1.2-.4-1.7-.7-.4-.2-.4-.8 0-.9.9-.2 2-.7 2.3-1.3-.7-.3-1.5-.7-1.7-1.3-.2-.5.2-.8.6-.8.6.1 1.3 0 1.5-.5.3-.7.3-1.7.3-2.7C8 4.9 9.7 3 12 3z"/>',
  x: '<path d="M4 4l16 16M20 4L4 20"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><line x1="7.5" y1="10" x2="7.5" y2="17"/><circle cx="7.5" cy="6.8" r="0.9" fill="currentColor" stroke="none"/><path d="M11.5 17v-4.5c0-1.4 1-2.5 2.5-2.5s2.5 1.1 2.5 2.5V17"/><line x1="11.5" y1="10" x2="11.5" y2="17"/>',
};

/**
 * Returns an inline <svg> string for a platform mark.
 * @param {'instagram'|'youtube'|'whatsapp'|'facebook'|'snapchat'|'x'|'linkedin'} name
 * @param {number} size
 */
export function brandIcon(name, size = 18) {
  const path = BRAND_PATHS[name];
  if (!path) return '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
