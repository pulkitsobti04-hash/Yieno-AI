/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/tilt3d.js — cheap CSS 3D tilt-on-hover for cards, plus a
// cursor-positioned accent glow and neighbor-dimming (see .nm-tile-glow /
// .nm-tile-dim in styles.css). No library: perspective() + rotateX/rotateY
// driven by cursor position, capped at 8deg, smooth eased return on
// mouseleave. Desktop pointer only — touch devices and prefers-reduced-
// motion get the plain CSS hover state (whatever the stylesheet already
// defines) with no JS attached.
const MAX_DEG = 8;

/**
 * @param {HTMLElement} container   scope to search within
 * @param {string} selector         card selector, e.g. '.nm-tool-card'
 * @param {{ lift?: number }} opts  vertical lift (px) to combine with the tilt,
 *                                  matching whatever the CSS :hover rule already lifts by
 */
export function initCardTilt(container, selector, { lift = 0 } = {}) {
  if (!container) return;
  if (window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cards = Array.from(container.querySelectorAll(selector));

  cards.forEach(card => {
    if (card._tiltBound) return;
    card._tiltBound = true;
    card.classList.add('nm-tile-glow');

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = ((0.5 - py) * MAX_DEG * 2).toFixed(2);
      const ry = ((px - 0.5) * MAX_DEG * 2).toFixed(2);
      card.style.transition = 'transform 0.08s linear';
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(${-lift}px)`;
      card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });

    card.addEventListener('mouseenter', () => {
      cards.forEach(c => { if (c !== card) c.classList.add('nm-tile-dim'); });
    });

    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)';
      card.style.transform = '';
      cards.forEach(c => c.classList.remove('nm-tile-dim'));
    });
  });
}
