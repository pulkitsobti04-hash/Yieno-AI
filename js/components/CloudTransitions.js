/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 *
 * CloudTransitions.js — Minimalist Hairline Section Dividers across site sections.
 * Replaces cartoon SVG cloud shapes with elegant, ultra-fine studio gradient hairlines.
 */

export function cloudDivider(label = '') {
  return `
    <div class="nm-hairline-divider nm-cloud-divider" aria-hidden="true">
      <div class="nm-hairline-line nm-hairline-line--left"></div>
      ${label ? `
        <div class="nm-hairline-badge">
          <span class="nm-hairline-dot"></span>
          <span class="nm-hairline-label">${label}</span>
        </div>
      ` : `
        <div class="nm-hairline-gem"></div>
      `}
      <div class="nm-hairline-line nm-hairline-line--right"></div>
    </div>
  `;
}

export function initCloudDividers(container = document) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dividers = container.querySelectorAll('.nm-cloud-divider, .nm-hairline-divider');
  if (!dividers.length) return;

  if (window.gsap && window.ScrollTrigger) {
    dividers.forEach((divider) => {
      const badge = divider.querySelector('.nm-hairline-badge, .nm-cloud-divider-pill');
      const lines = divider.querySelectorAll('.nm-hairline-line, .nm-cloud-divider-line');

      if (badge) {
        gsap.fromTo(
          badge,
          { opacity: 0.35, scale: 0.94 },
          {
            opacity: 1,
            scale: 1,
            ease: 'power1.out',
            scrollTrigger: {
              trigger: divider,
              start: 'top 92%',
              end: 'top 60%',
              scrub: 1,
            },
          }
        );
      }

      if (lines.length) {
        gsap.fromTo(
          lines,
          { opacity: 0.2, scaleX: 0.65 },
          {
            opacity: 1,
            scaleX: 1,
            ease: 'power1.out',
            scrollTrigger: {
              trigger: divider,
              start: 'top 92%',
              end: 'top 60%',
              scrub: 1,
            },
          }
        );
      }
    });
  }
}
