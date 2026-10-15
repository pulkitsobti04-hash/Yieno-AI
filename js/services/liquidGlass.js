import liquidGL from '../vendor/liquid-gl.js';

/**
 * Yieno AI — Liquid Glass Refraction Service
 * Powered by liquidGL (https://github.com/naughtyduk/liquidGL, MIT).
 *
 * Transforms designated UI elements (e.g. #header-root .nm-navbar-links,
 * #nm-wish-form, and any [data-liquid-glass] containers) into real-time
 * refracting WebGPU/WebGL glass lenses with bevel depth, fluid ripples,
 * and specular highlights.
 */

const GLASS_TARGETS = '[data-liquid-glass], #header-root .nm-navbar-links, .liquid-card, .liquidGL';

function eligible() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (navigator.connection?.saveData) return false;
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

let activeLenses = [];

/**
 * Applies liquid glass lenses to matching target elements in root.
 * @param {ParentNode} root
 * @returns {() => void} cleanup function
 */
export function applyLiquidGlass(root = document) {
  if (!eligible()) return () => {};

  // Clean up any previously active lenses
  activeLenses.forEach((l) => {
    try { l.destroy?.(); } catch {}
  });
  activeLenses = [];

  const rawNodes = Array.from(root.querySelectorAll(GLASS_TARGETS));
  const nodes = [...new Set(rawNodes)].filter(el => el.isConnected && el.offsetWidth > 0);
  if (!nodes.length) return () => {};

  let dead = false;

  const timer = setTimeout(() => {
    if (dead) return;
    try {
      nodes.forEach((n) => n.classList.add('liquidGL'));
      const instances = liquidGL({
        target: '.liquidGL',
        snapshot: 'body',
        resolution: 2.0,
        refraction: 0.02,
        bevelDepth: 0.12,
        bevelWidth: 0.15,
        frost: 0,
        specular: true,
        shadow: true,
        interaction: 'fluid',
        aberration: 0.01,
        reveal: 'fade',
        on: {
          init(instance) {
            console.log('[Yieno AI] liquidGL active on website:', instance);
          },
        },
      });

      activeLenses = [].concat(instances || []);

      // If Lenis / GSAP smooth scroll is active, hook into liquidGL sync loop
      if (typeof window.liquidGL?.syncWith === 'function') {
        const lenisInst = window._nmLenis || window.lenis;
        if (lenisInst) {
          try {
            window.liquidGL.syncWith({
              lenis: lenisInst,
              gsap: window.gsap,
            });
          } catch {}
        }
      }
    } catch (err) {
      console.warn('[Yieno AI] liquid glass initialization notice:', err);
    }
  }, 60);

  return () => {
    dead = true;
    clearTimeout(timer);
    activeLenses.forEach((l) => {
      try { l.destroy?.(); } catch {}
    });
    nodes.forEach((n) => n.classList.remove('liquidGL'));
    activeLenses = [];
  };
}
