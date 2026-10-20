/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/ImageToolsDrawer.js — Yieno Image Tools Drawer & Quick Switcher
import { icon } from '../services/icons.js';
import { lockPageScroll } from '../services/pageScrollLock.js';

export const IMAGE_TOOLS_DATA = [
  {
    id: 'imageVariations',
    name: 'Image Variations',
    desc: 'Generate variations from your reference image',
    thumb: '/template-previews/portrait-cinematic-closeup.jpg',
    cost: '4 stars',
    view: 'image-variations',
    badge: null,
  },
  {
    id: 'extractLayers',
    name: 'Extract layers',
    desc: 'Separate an image into editable layers and transparent PNGs',
    thumb: '/template-previews/fashion-editorial-pose.jpg',
    cost: '4 stars',
    view: 'image-edit',
    badge: 'NEW',
  },
  {
    id: 'expand',
    name: 'Expand Image',
    desc: 'Extend an image beyond its original canvas with AI outpainting',
    thumb: '/template-previews/interior-living-room.jpg',
    cost: '4 stars',
    view: 'image-expand',
    badge: null,
  },
  {
    id: 'upscale',
    name: 'Image Upscale',
    desc: 'Upscale resolution & enhance micro details to ultra HD 4K',
    thumb: '/template-previews/product-watch-macro.jpg',
    cost: '8 stars',
    view: 'image-upscale',
    badge: '4K',
  },
  {
    id: 'changeBg',
    name: 'Change Background',
    desc: 'Isolate the subject and swap background seamlessly',
    thumb: '/template-previews/product-sneaker-studio.jpg',
    cost: '4 stars',
    view: 'image-background',
    badge: null,
  },
  {
    id: 'multiView',
    name: 'Multi View',
    desc: '9 cinematic camera angles from one focal image',
    thumb: '/template-previews/3d-product-pedestal.jpg',
    cost: '4 stars',
    view: 'image-create',
    badge: 'NEW',
  },
  {
    id: 'faceSwap',
    name: 'Face Swap',
    desc: 'Swap the face or head of any subject with photorealism',
    thumb: '/template-previews/portrait-studio-headshot.jpg',
    cost: '4 stars',
    view: 'image-face-swap',
    badge: null,
  },
];

let drawerBackdropEl = null;
let drawerOpener = null;
let releaseDrawerScroll = null;

export function ensureImageToolsDrawer() {
  if (drawerBackdropEl && document.body.contains(drawerBackdropEl)) return drawerBackdropEl;

  drawerBackdropEl = document.createElement('div');
  drawerBackdropEl.className = 'oa-drawer-backdrop';
  drawerBackdropEl.id = 'oa-tools-drawer-root';
  drawerBackdropEl.setAttribute('role', 'dialog');
  drawerBackdropEl.setAttribute('aria-modal', 'true');
  drawerBackdropEl.setAttribute('aria-label', 'Image Tools Suite');
  drawerBackdropEl.setAttribute('tabindex', '-1');

  drawerBackdropEl.innerHTML = `
    <div class="oa-drawer-modal" role="document">
      <div class="oa-drawer-header">
        <div class="oa-drawer-title-wrap">
          <div class="oa-drawer-icon">
            ${icon('image', 18)}
          </div>
          <div>
            <h3 class="oa-drawer-title">Image Tools</h3>
          </div>
        </div>
        <button type="button" class="oa-drawer-close" id="oa-drawer-btn-close" aria-label="Close tools menu">
          ${icon('x', 16)}
        </button>
      </div>

      <div class="oa-drawer-segmented">
        <button type="button" class="oa-drawer-tab-btn active" id="oa-tab-create" data-mode="create">
          Create Image
        </button>
        <button type="button" class="oa-drawer-tab-btn" id="oa-tab-edit" data-mode="edit">
          Edit Image
        </button>
      </div>

      <div class="oa-drawer-list" id="oa-drawer-items-list">
        ${IMAGE_TOOLS_DATA.map(tool => `
          <button type="button" class="oa-tool-card" data-tool-view="${tool.view}" data-tool-id="${tool.id}">
            <div class="oa-tool-thumb-wrap">
              <img src="${tool.thumb}" alt="${tool.name}" loading="lazy" />
            </div>
            <div class="oa-tool-info">
              <div class="oa-tool-row">
                <span class="oa-tool-name">${tool.name}</span>
                ${tool.badge ? `<span class="oa-tool-badge-new">${tool.badge}</span>` : ''}
              </div>
              <p class="oa-tool-desc">${tool.desc}</p>
            </div>
            <span class="oa-tool-cost">${tool.cost}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  document.body.appendChild(drawerBackdropEl);

  // Close handlers
  const closeBtn = drawerBackdropEl.querySelector('#oa-drawer-btn-close');
  closeBtn?.addEventListener('click', closeImageToolsDrawer);

  drawerBackdropEl.addEventListener('click', (e) => {
    if (e.target === drawerBackdropEl) {
      closeImageToolsDrawer();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!drawerBackdropEl?.classList.contains('is-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeImageToolsDrawer(); return; }
    if (e.key !== 'Tab') return;
    const focusable = [...drawerBackdropEl.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length && !el.hasAttribute('hidden'));
    if (!focusable.length) { e.preventDefault(); drawerBackdropEl.focus(); return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // Mode tabs
  const tabCreate = drawerBackdropEl.querySelector('#oa-tab-create');
  const tabEdit = drawerBackdropEl.querySelector('#oa-tab-edit');

  tabCreate?.addEventListener('click', () => {
    tabCreate.classList.add('active');
    tabEdit.classList.remove('active');
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'image-create' }));
    closeImageToolsDrawer();
  });

  tabEdit?.addEventListener('click', () => {
    tabEdit.classList.add('active');
    tabCreate.classList.remove('active');
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'image-edit' }));
    closeImageToolsDrawer();
  });

  // Tool cards click
  drawerBackdropEl.querySelectorAll('[data-tool-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.toolView;
      closeImageToolsDrawer();
      if (view) {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: view }));
      }
    });
  });

  return drawerBackdropEl;
}

export function openImageToolsDrawer() {
  ensureImageToolsDrawer();
  if (drawerBackdropEl.classList.contains('is-open')) return;
  drawerOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  releaseDrawerScroll = lockPageScroll();
  drawerBackdropEl.classList.add('is-open');
  requestAnimationFrame(() => drawerBackdropEl?.querySelector('#oa-drawer-btn-close')?.focus({ preventScroll: true }));
}

export function closeImageToolsDrawer() {
  if (!drawerBackdropEl?.classList.contains('is-open')) return;
  drawerBackdropEl.classList.remove('is-open');
  releaseDrawerScroll?.();
  releaseDrawerScroll = null;
  if (drawerOpener?.isConnected) drawerOpener.focus({ preventScroll: true });
  drawerOpener = null;
}

// Global listener
document.addEventListener('open-image-tools-drawer', () => {
  openImageToolsDrawer();
});
window.addEventListener('popstate', () => closeImageToolsDrawer());
document.addEventListener('nav:navigate', () => closeImageToolsDrawer());
