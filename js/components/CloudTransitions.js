/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * CloudTransitions.js — Reusable parting-clouds transition motif across site sections.
 * Produces a light, dreamy parting cloud effect at section breaks (Home, Pricing, Image, Video, etc.)
 */

export function cloudDivider(label = '') {
  return `
    <div class="nm-cloud-divider" aria-hidden="true">
      <div class="nm-cloud-part nm-cloud-part--left">
        <svg viewBox="0 0 280 120" class="nm-cloud-divider-svg">
          <defs>
            <linearGradient id="cloudDivGradL" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#E8F2FF" stop-opacity="0.28" />
              <stop offset="60%" stop-color="#6EC6FF" stop-opacity="0.18" />
              <stop offset="100%" stop-color="#1E4FD6" stop-opacity="0.04" />
            </linearGradient>
          </defs>
          <path d="M 10,95 C 10,70 30,52 55,52 C 68,30 92,18 120,18 C 152,18 178,34 188,58 C 210,58 230,72 230,95 Z" fill="url(#cloudDivGradL)" />
        </svg>
      </div>

      <div class="nm-cloud-divider-center">
        <span class="nm-cloud-divider-line"></span>
        ${label ? `<span class="nm-cloud-divider-pill">${label}</span>` : `<span class="nm-cloud-divider-gem"></span>`}
        <span class="nm-cloud-divider-line"></span>
      </div>

      <div class="nm-cloud-part nm-cloud-part--right">
        <svg viewBox="0 0 280 120" class="nm-cloud-divider-svg">
          <defs>
            <linearGradient id="cloudDivGradR" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#E8F2FF" stop-opacity="0.28" />
              <stop offset="60%" stop-color="#6EC6FF" stop-opacity="0.18" />
              <stop offset="100%" stop-color="#1E4FD6" stop-opacity="0.04" />
            </linearGradient>
          </defs>
          <path d="M 50,95 C 50,72 70,58 92,58 C 102,34 128,18 160,18 C 188,18 212,30 225,52 C 250,52 270,70 270,95 Z" fill="url(#cloudDivGradR)" />
        </svg>
      </div>
    </div>
  `;
}

export function initCloudDividers(container = document) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dividers = container.querySelectorAll('.nm-cloud-divider');
  if (!dividers.length) return;

  if (window.gsap && window.ScrollTrigger) {
    dividers.forEach((divider) => {
      const leftPart = divider.querySelector('.nm-cloud-part--left');
      const rightPart = divider.querySelector('.nm-cloud-part--right');
      const center = divider.querySelector('.nm-cloud-divider-center');

      gsap.fromTo(
        leftPart,
        { x: 0, opacity: 0.85, scale: 1 },
        {
          x: -65,
          opacity: 0.15,
          scale: 1.15,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: divider,
            start: 'top 85%',
            end: 'top 35%',
            scrub: 1.2,
          },
        }
      );

      gsap.fromTo(
        rightPart,
        { x: 0, opacity: 0.85, scale: 1 },
        {
          x: 65,
          opacity: 0.15,
          scale: 1.15,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: divider,
            start: 'top 85%',
            end: 'top 35%',
            scrub: 1.2,
          },
        }
      );

      if (center) {
        gsap.fromTo(
          center,
          { opacity: 0.4, scale: 0.95 },
          {
            opacity: 1,
            scale: 1,
            ease: 'power1.out',
            scrollTrigger: {
              trigger: divider,
              start: 'top 85%',
              end: 'top 45%',
              scrub: 1,
            },
          }
        );
      }
    });
  }
}
