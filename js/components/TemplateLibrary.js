/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/TemplateLibrary.js — the /templates page.
// Features 2 dedicated tabs: Image Templates (40+) and Video Templates (11+).
// Every preview is a real generation (Cloudflare/Flux for images, Kling 2.6 Pro for video).
import { animate, stagger } from '../motion.js';
import { icon } from '../services/icons.js';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES } from '../data/showcaseVideos.js';
import { initCardTilt } from '../services/tilt3d.js';

let currentMode    = 'image'; // 'image' | 'video'
let activeCategory = 'All';
let searchQuery    = '';
let modalEl        = null;

function getAvailableCategories() {
  return currentMode === 'image' ? TEMPLATE_CATEGORIES : VIDEO_CATEGORIES;
}

function getItemsPool() {
  return currentMode === 'image' ? TEMPLATES : SHOWCASE_VIDEOS;
}

function matches(item) {
  if (activeCategory !== 'All' && item.category !== activeCategory) return false;
  if (!searchQuery) return true;
  const q = searchQuery.toLowerCase();
  return item.title.toLowerCase().includes(q)
    || item.category.toLowerCase().includes(q)
    || item.prompt.toLowerCase().includes(q)
    || (item.cameraMotion && item.cameraMotion.toLowerCase().includes(q));
}

function imageCard(tmpl) {
  return `
    <div class="project-card nm-tpl-card" data-mode="image" data-id="${tmpl.id}" tabindex="0" role="button" aria-label="${tmpl.title} — open template">
      <div class="project-thumb">
        <div class="nm-tpl-thumb-placeholder">${icon('image', 20)}</div>
        <img src="${tmpl.preview}" alt="${tmpl.title}" loading="lazy" />
        <div class="nm-tpl-card-badges">
          <span class="nm-tpl-cost-badge">${icon('zap', 11)} ${tmpl.credits || 1} credit</span>
          <span class="nm-tpl-model-badge">✨ Flux 1.1 Pro</span>
        </div>
        <span class="nm-tpl-cat-badge">${tmpl.category}</span>
        <div class="nm-tpl-hover-actions">
          <button class="nm-tpl-quick-use btn-primary" type="button" data-id="${tmpl.id}">
            ${icon('sparkles', 12)} Remix in Studio
          </button>
          <button class="nm-tpl-quick-copy btn-icon" type="button" data-copy-prompt="${tmpl.prompt.replace(/"/g, '&quot;')}" title="Copy prompt">
            ${icon('copy', 14)}
          </button>
        </div>
      </div>
      <div class="project-card-body">
        <div class="nm-tpl-card-top">
          <h3 class="nm-tpl-card-title">${tmpl.title}</h3>
          <span class="nm-tpl-aspect-pill">8K Master</span>
        </div>
        <p class="nm-tpl-card-prompt-snip">&ldquo;${tmpl.prompt}&rdquo;</p>
        <div class="nm-tpl-card-footer">
          <span class="nm-tpl-category-tag">${tmpl.category}</span>
          <span class="nm-tpl-action-hint">Remix in Studio ${icon('arrow-right', 12)}</span>
        </div>
      </div>
    </div>`;
}

function videoCard(video) {
  return `
    <div class="project-card nm-tpl-card nm-tpl-card--video" data-mode="video" data-id="${video.id}" tabindex="0" role="button" aria-label="${video.title} — open video template">
      <div class="project-thumb nm-tpl-video-thumb">
        <video src="${video.videoUrl}" muted loop playsinline preload="auto"></video>
        <div class="nm-tpl-card-badges">
          <span class="nm-tpl-cost-badge">${icon('zap', 11)} 25 credits</span>
          <span class="nm-tpl-model-badge">🎬 Kling 2.6 Pro</span>
        </div>
        <span class="nm-tpl-camera-badge">${video.cameraMotion}</span>
      </div>
      <div class="project-card-body">
        <div class="nm-tpl-card-top">
          <h3 class="nm-tpl-card-title">${video.title}</h3>
          <span class="nm-tpl-aspect-pill">${video.aspectRatio} · 1080p</span>
        </div>
        <p class="nm-tpl-card-prompt-snip">&ldquo;${video.prompt}&rdquo;</p>
        <div class="nm-tpl-card-footer">
          <span class="nm-tpl-category-tag">${video.category}</span>
          <span class="nm-tpl-action-hint">Remix in Studio ${icon('arrow-right', 12)}</span>
        </div>
      </div>
    </div>`;
}

function renderGrid(container) {
  const grid = container.querySelector('#nm-tpl-grid');
  const empty = container.querySelector('#nm-tpl-empty');
  if (!grid) return;
  const pool = getItemsPool();
  const visible = pool.filter(matches);

  if (!visible.length) {
    grid.innerHTML = '';
    grid.hidden = true;
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;
  grid.hidden = false;
  
  grid.innerHTML = visible.map(item => currentMode === 'image' ? imageCard(item) : videoCard(item)).join('');
  animate(grid.querySelectorAll('.nm-tpl-card'), { opacity: [0, 1], y: [10, 0] }, { duration: 0.3, delay: stagger(0.02) });
  initCardTilt(grid, '.nm-tpl-card', { lift: 5 });

  // Handle image reveals
  grid.querySelectorAll('.project-thumb img').forEach(img => {
    const placeholder = img.previousElementSibling;
    const reveal = () => {
      img.classList.add('loaded');
      placeholder?.classList.add('nm-hidden');
    };
    if (img.complete && img.naturalWidth > 0) reveal();
    else img.addEventListener('load', reveal, { once: true });
  });

  // Handle instant video playback on hover across whole card
  grid.querySelectorAll('.nm-tpl-card--video').forEach(card => {
    const video = card.querySelector('video');
    if (!video) return;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');

    card.addEventListener('mouseenter', () => {
      const p = video.play();
      if (p !== undefined) p.catch(() => {});
    });
    card.addEventListener('mouseleave', () => {
      video.pause();
      video.currentTime = 0;
    });
  });

  // Open modal on card click
  grid.querySelectorAll('.nm-tpl-card').forEach(el => {
    const open = () => openModal(el.dataset.id, el.dataset.mode);
    el.addEventListener('click', (e) => {
      if (e.target.closest('.nm-tpl-quick-use') || e.target.closest('.nm-tpl-quick-remix') || e.target.closest('.nm-tpl-quick-copy')) return;
      open();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });

  // Image quick action
  grid.querySelectorAll('.nm-tpl-quick-use').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      useTemplate(btn.dataset.id, 'image');
    });
  });

  // Video quick action
  grid.querySelectorAll('.nm-tpl-quick-remix').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      useTemplate(btn.dataset.id, 'video');
    });
  });

  // Copy prompt button
  grid.querySelectorAll('.nm-tpl-quick-copy').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const prompt = btn.dataset.copyPrompt;
      if (!prompt) return;
      try {
        await navigator.clipboard.writeText(prompt);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Prompt copied to clipboard!' },
        }));
      } catch {
        // Ignore
      }
    });
  });
}

function useTemplate(id, mode) {
  if (mode === 'image') {
    const tmpl = TEMPLATES.find(t => t.id === id);
    if (!tmpl) return;
    closeModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: { view: 'image-create', initialPrompt: tmpl.prompt },
    }));
  } else {
    const video = SHOWCASE_VIDEOS.find(v => v.id === id);
    if (!video) return;
    closeModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: { view: 'video-text', initialPrompt: video.prompt, initialAspect: video.aspectRatio },
    }));
  }
}

function openModal(id, mode) {
  if (modalEl) return;

  let modalContent = '';
  if (mode === 'image') {
    const tmpl = TEMPLATES.find(t => t.id === id);
    if (!tmpl) return;
    modalContent = `
      <div class="nm-tpl-modal-body">
        <div class="nm-tpl-modal-preview"><img src="${tmpl.preview}" alt="${tmpl.title}" /></div>
        <div class="nm-tpl-modal-info">
          <span class="nm-tpl-modal-category">${tmpl.category}</span>
          <h3>${tmpl.title}</h3>
          <p class="nm-tpl-modal-prompt">&ldquo;${tmpl.prompt}&rdquo;</p>
          <div class="nm-tpl-modal-cost">${icon('zap', 14)} ${tmpl.credits || 1} credit to generate</div>
          <div class="nm-tpl-modal-actions">
            <button class="btn btn-primary" id="nm-tpl-use" type="button">Use in Image Studio</button>
            <button class="btn btn-secondary" id="nm-tpl-copy" type="button">${icon('copy', 14)} Copy prompt</button>
          </div>
        </div>
      </div>`;
  } else {
    const video = SHOWCASE_VIDEOS.find(v => v.id === id);
    if (!video) return;
    modalContent = `
      <div class="nm-tpl-modal-body">
        <div class="nm-tpl-modal-preview" style="background:#000;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center">
          <video src="${video.videoUrl}" controls autoplay loop playsinline style="max-height:380px;width:100%;object-fit:contain"></video>
        </div>
        <div class="nm-tpl-modal-info">
          <div style="display:flex;gap:6px;margin-bottom:8px">
            <span class="nm-tpl-modal-category">${video.category}</span>
            <span class="showcase-motion-tag">${video.cameraMotion}</span>
            <span class="showcase-motion-tag">${video.aspectRatio}</span>
          </div>
          <h3>${video.title}</h3>
          <p class="nm-tpl-modal-prompt">&ldquo;${video.prompt}&rdquo;</p>
          <div class="nm-tpl-modal-cost" style="color:var(--accent)">${icon('zap', 14)} 25 credits · Kling 2.6 Pro HD</div>
          <div class="nm-tpl-modal-actions">
            <button class="btn btn-primary" id="nm-tpl-use" type="button">${icon('zap', 14)} Remix in Video Studio</button>
            <button class="btn btn-secondary" id="nm-tpl-copy" type="button">${icon('copy', 14)} Copy prompt</button>
          </div>
        </div>
      </div>`;
  }

  const root = document.createElement('div');
  root.className = 'nm-credits-modal-backdrop';
  root.innerHTML = `
    <div class="nm-credits-modal nm-credits-modal--wide nm-tpl-modal" role="dialog" aria-modal="true">
      <button class="nm-credits-modal-close" id="nm-tpl-modal-close" type="button" aria-label="Close">${icon('x', 14)}</button>
      ${modalContent}
    </div>`;
  document.body.appendChild(root);
  modalEl = root;

  root.addEventListener('click', (e) => { if (e.target === root) closeModal(); });
  root.querySelector('#nm-tpl-modal-close')?.addEventListener('click', closeModal);
  root.querySelector('#nm-tpl-use')?.addEventListener('click', () => useTemplate(id, mode));
  root.querySelector('#nm-tpl-copy')?.addEventListener('click', async () => {
    const item = mode === 'image' ? TEMPLATES.find(t => t.id === id) : SHOWCASE_VIDEOS.find(v => v.id === id);
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.prompt);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Prompt copied' },
      }));
    } catch {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Could not copy', message: 'Select and copy the prompt text manually.' },
      }));
    }
  });
  document.addEventListener('keydown', onEscape);
}

function onEscape(e) {
  if (e.key === 'Escape') closeModal();
}

function closeModal() {
  if (!modalEl) return;
  modalEl.remove();
  modalEl = null;
  document.removeEventListener('keydown', onEscape);
}

function getCategoryCount(cat) {
  const pool = getItemsPool();
  if (cat === 'All') return pool.length;
  return pool.filter(t => t.category === cat).length;
}

function renderCategoryTabs(container) {
  const tabsWrap = container.querySelector('#nm-tpl-filter-tabs');
  if (!tabsWrap) return;
  const categories = getAvailableCategories();
  const pool = getItemsPool();

  tabsWrap.innerHTML = `
    <button class="nm-filter-tab${activeCategory === 'All' ? ' active' : ''}" data-cat="All" type="button">
      All <span class="nm-filter-tab-count">${pool.length}</span>
    </button>
    ${categories.map(cat => `
      <button class="nm-filter-tab${activeCategory === cat ? ' active' : ''}" data-cat="${cat}" type="button">
        ${cat} <span class="nm-filter-tab-count">${getCategoryCount(cat)}</span>
      </button>`).join('')}
  `;

  tabsWrap.querySelectorAll('.nm-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.cat === activeCategory) return;
      activeCategory = btn.dataset.cat;
      tabsWrap.querySelectorAll('.nm-filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderGrid(container);
    });
  });
}

function buildPage() {
  return `
    <section class="nm-wall-section nm-tpl-page">
      <div class="nm-tpl-header">
        <div class="badge appear appear--pop">
          <svg class="badge-star" viewBox="0 0 24 24">
            <path d="M12 2.6C12.55 2.6 12.88 3.15 13.08 4.7c.62 4.7 1.52 5.6 6.22 6.22 1.55.2 2.1.53 2.1 1.08s-.55.88-2.1 1.08c-4.7.62-5.6 1.52-6.22 6.22-.2 1.55-.53 2.1-1.08 2.1s-.88-.55-1.08-2.1c-.62-4.7-1.52-5.6-6.22-6.22C3.15 12.88 2.6 12.55 2.6 12s.55-.88 2.1-1.08c4.7-.62 5.6-1.52 6.22-6.22C11.12 3.15 11.45 2.6 12 2.6Z" />
          </svg>
          <span>Production Blueprints • 50+ Real Generations</span>
        </div>
        <h1 class="nm-tpl-title">
          Explore <em>Creative Templates</em>
        </h1>
        <p class="nm-tpl-sub">Curated production-grade prompts across Image & Video AI — click any blueprint to remix instantly in studio.</p>
        
        <!-- Dual Mode Segmented Switcher -->
        <div class="nm-tpl-mode-switch" id="nm-tpl-mode-switch">
          <button class="nm-tpl-mode-btn${currentMode === 'image' ? ' active' : ''}" data-mode="image" type="button">
            ${icon('image', 16)}
            <span class="nm-tpl-mode-title">Image Templates</span>
            <span class="nm-tpl-mode-count">${TEMPLATES.length}</span>
          </button>
          <button class="nm-tpl-mode-btn${currentMode === 'video' ? ' active' : ''}" data-mode="video" type="button">
            ${icon('video', 16)}
            <span class="nm-tpl-mode-title">Video Templates</span>
            <span class="nm-tpl-mode-count">${SHOWCASE_VIDEOS.length}</span>
          </button>
        </div>
      </div>

      <!-- Centered Search Bar & Category Filter Pills -->
      <div class="nm-tpl-controls-center">
        <div class="nm-tpl-search-wrap">
          ${icon('search', 16)}
          <input id="nm-tpl-search" type="text" placeholder="Search templates, styles, and camera motions…" autocomplete="off" aria-label="Search templates" />
          <button type="button" class="nm-tpl-search-clear" id="btn-tpl-search-clear" title="Clear search" aria-label="Clear search">${icon('x', 14)}</button>
        </div>

        <div class="nm-filter-tabs nm-tpl-filter-tabs" id="nm-tpl-filter-tabs"></div>
      </div>

      <div class="project-card-grid nm-tpl-grid" id="nm-tpl-grid"></div>
      <div class="nm-tpl-empty" id="nm-tpl-empty" hidden>
        <p>No templates match your search &ldquo;<span id="nm-tpl-empty-query"></span>&rdquo; — try a different term or category.</p>
      </div>
    </section>`;
}

export function mountTemplates(container, options = {}) {
  if (typeof options === 'string') {
    currentMode = options === 'video' ? 'video' : 'image';
  } else if (options && typeof options === 'object') {
    currentMode = options.mode || (options.view === 'video-templates' ? 'video' : 'image');
  }
  activeCategory = 'All';
  searchQuery = '';
  closeModal();
  container.innerHTML = buildPage();
  container.classList.add('view-enter');

  renderCategoryTabs(container);
  renderGrid(container);

  // Dual mode switcher listener
  container.querySelectorAll('#nm-tpl-mode-switch .nm-tpl-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.mode === currentMode) return;
      currentMode = btn.dataset.mode;
      activeCategory = 'All';
      container.querySelectorAll('#nm-tpl-mode-switch .nm-tpl-mode-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderCategoryTabs(container);
      renderGrid(container);
    });
  });

  const searchInput = container.querySelector('#nm-tpl-search');
  const searchClear = container.querySelector('#btn-tpl-search-clear');
  const emptyQuery  = container.querySelector('#nm-tpl-empty-query');

  const syncClearVisibility = () => {
    if (searchClear) {
      const hasText = searchQuery.length > 0;
      searchClear.style.display = hasText ? 'inline-flex' : 'none';
      searchClear.classList.toggle('is-visible', hasText);
    }
  };

  syncClearVisibility();

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    syncClearVisibility();
    if (emptyQuery) emptyQuery.textContent = searchQuery;
    renderGrid(container);
  });

  const handleClear = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (searchInput) {
      searchInput.value = '';
    }
    searchQuery = '';
    syncClearVisibility();
    if (emptyQuery) emptyQuery.textContent = '';
    renderGrid(container);
    searchInput?.focus();
  };

  searchClear?.addEventListener('click', handleClear);
  searchClear?.addEventListener('pointerdown', handleClear);
}
