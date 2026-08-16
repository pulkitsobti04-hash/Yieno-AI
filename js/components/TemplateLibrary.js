/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/TemplateLibrary.js — the /templates page. Every card's
// preview is a real Cloudflare-generated render of that exact card's
// prompt (see js/data/templates.js + scripts/generate-template-previews.mjs),
// never stock photography. "Use template" hands the prompt straight to the
// Creator Studio's Image mode composer via nav:navigate (same handoff
// pattern as the Library page's "Regenerate" action).
import { animate, stagger } from '../motion.js';
import { icon } from '../services/icons.js';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates.js';
import { initCardTilt } from '../services/tilt3d.js';

let activeCategory = 'All';
let searchQuery = '';
let modalEl = null;

function matches(tmpl) {
  if (activeCategory !== 'All' && tmpl.category !== activeCategory) return false;
  if (!searchQuery) return true;
  const q = searchQuery.toLowerCase();
  return tmpl.title.toLowerCase().includes(q)
    || tmpl.category.toLowerCase().includes(q)
    || tmpl.prompt.toLowerCase().includes(q);
}

function card(tmpl) {
  return `
    <div class="project-card nm-tpl-card" data-id="${tmpl.id}" tabindex="0" role="button" aria-label="${tmpl.title} — open template">
      <div class="project-thumb">
        <div class="nm-tpl-thumb-placeholder">${icon('image', 20)}</div>
        <img src="${tmpl.preview}" alt="${tmpl.title}" loading="lazy" />
        <span class="nm-tpl-cat-badge">${tmpl.category}</span>
        <span class="nm-tpl-cost-badge">${icon('zap', 11)} ${tmpl.credits} credit${tmpl.credits === 1 ? '' : 's'}</span>
        <div class="nm-tpl-hover-actions">
          <button class="nm-tpl-quick-use btn-primary" type="button" data-id="${tmpl.id}">
            ${icon('sparkles', 12)} Use template
          </button>
          <button class="nm-tpl-quick-copy btn-icon" type="button" data-copy-prompt="${tmpl.prompt.replace(/"/g, '&quot;')}" title="Copy prompt">
            ${icon('copy', 14)}
          </button>
        </div>
      </div>
      <div class="project-card-body">
        <div class="nm-tpl-card-top">
          <h3>${tmpl.title}</h3>
        </div>
        <p class="nm-tpl-card-prompt-snip">${tmpl.prompt}</p>
      </div>
    </div>`;
}

function renderGrid(container) {
  const grid = container.querySelector('#nm-tpl-grid');
  const empty = container.querySelector('#nm-tpl-empty');
  if (!grid) return;
  const visible = TEMPLATES.filter(matches);

  if (!visible.length) {
    grid.innerHTML = '';
    grid.hidden = true;
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;
  grid.hidden = false;
  grid.innerHTML = visible.map(card).join('');
  animate(grid.querySelectorAll('.nm-tpl-card'), { opacity: [0, 1], y: [10, 0] }, { duration: 0.3, delay: stagger(0.02) });
  initCardTilt(grid, '.nm-tpl-card', { lift: 5 });

  grid.querySelectorAll('.project-thumb img').forEach(img => {
    const placeholder = img.previousElementSibling;
    const reveal = () => {
      img.classList.add('loaded');
      placeholder?.classList.add('nm-hidden');
    };
    if (img.complete && img.naturalWidth > 0) reveal();
    else img.addEventListener('load', reveal, { once: true });
  });

  grid.querySelectorAll('.nm-tpl-card').forEach(el => {
    const open = () => openModal(el.dataset.id);
    el.addEventListener('click', (e) => {
      if (e.target.closest('.nm-tpl-quick-use')) return;
      open();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });
  grid.querySelectorAll('.nm-tpl-quick-use').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      useTemplate(btn.dataset.id);
    });
  });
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

function useTemplate(id) {
  const tmpl = TEMPLATES.find(t => t.id === id);
  if (!tmpl) return;
  closeModal();
  document.dispatchEvent(new CustomEvent('nav:navigate', {
    detail: { view: 'image-create', initialPrompt: tmpl.prompt },
  }));
}

function openModal(id) {
  const tmpl = TEMPLATES.find(t => t.id === id);
  if (!tmpl || modalEl) return;

  const root = document.createElement('div');
  root.className = 'nm-credits-modal-backdrop';
  root.innerHTML = `
    <div class="nm-credits-modal nm-credits-modal--wide nm-tpl-modal" role="dialog" aria-modal="true" aria-label="${tmpl.title}">
      <button class="nm-credits-modal-close" id="nm-tpl-modal-close" type="button" aria-label="Close">${icon('x', 14)}</button>
      <div class="nm-tpl-modal-body">
        <div class="nm-tpl-modal-preview"><img src="${tmpl.preview}" alt="${tmpl.title}" /></div>
        <div class="nm-tpl-modal-info">
          <span class="nm-tpl-modal-category">${tmpl.category}</span>
          <h3>${tmpl.title}</h3>
          <p class="nm-tpl-modal-prompt">&ldquo;${tmpl.prompt}&rdquo;</p>
          <div class="nm-tpl-modal-cost">${icon('zap', 14)} ${tmpl.credits} credit${tmpl.credits === 1 ? '' : 's'} to generate</div>
          <div class="nm-tpl-modal-actions">
            <button class="btn btn-primary" id="nm-tpl-use" type="button">Use this template</button>
            <button class="btn btn-secondary" id="nm-tpl-copy" type="button">${icon('copy', 14)} Copy prompt</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  modalEl = root;

  root.addEventListener('click', (e) => { if (e.target === root) closeModal(); });
  root.querySelector('#nm-tpl-modal-close')?.addEventListener('click', closeModal);
  root.querySelector('#nm-tpl-use')?.addEventListener('click', () => useTemplate(tmpl.id));
  root.querySelector('#nm-tpl-copy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tmpl.prompt);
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
  if (cat === 'All') return TEMPLATES.length;
  return TEMPLATES.filter(t => t.category === cat).length;
}

function buildPage() {
  return `
    <section class="nm-wall-section nm-tpl-page">
      <div class="nm-wall-header">
        <p class="nm-eyebrow">CREATIVE TEMPLATES</p>
        <h1 class="nm-section-title">Never start from a blank prompt</h1>
        <p class="nm-wall-sub">${TEMPLATES.length} ready-to-use prompts, each with a real generated preview — pick one, tweak it, and create.</p>
      </div>

      <div class="nm-tpl-toolbar">
        <div class="nm-filter-tabs nm-tpl-filter-tabs" id="nm-tpl-filter-tabs">
          <button class="nm-filter-tab active" data-cat="All" type="button">
            All <span class="nm-filter-tab-count">${TEMPLATES.length}</span>
          </button>
          ${TEMPLATE_CATEGORIES.map(cat => `
            <button class="nm-filter-tab" data-cat="${cat}" type="button">
              ${cat} <span class="nm-filter-tab-count">${getCategoryCount(cat)}</span>
            </button>`).join('')}
        </div>

        <div class="nm-tpl-search">
          ${icon('search', 15)}
          <input id="nm-tpl-search" type="search" placeholder="Search 40+ curated templates…" autocomplete="off" aria-label="Search templates" />
          <button type="button" class="nm-tpl-search-clear" id="btn-tpl-search-clear" title="Clear search" style="display:none">${icon('x', 13)}</button>
        </div>
      </div>

      <div class="project-card-grid nm-tpl-grid" id="nm-tpl-grid"></div>
      <div class="nm-tpl-empty" id="nm-tpl-empty" hidden>
        <p>No templates match your search &ldquo;<span id="nm-tpl-empty-query"></span>&rdquo; — try a different term or category.</p>
      </div>
    </section>`;
}

export function mountTemplates(container) {
  activeCategory = 'All';
  searchQuery = '';
  closeModal();
  container.innerHTML = buildPage();
  container.classList.add('view-enter');

  renderGrid(container);

  container.querySelectorAll('.nm-tpl-filter-tabs .nm-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.cat === activeCategory) return;
      activeCategory = btn.dataset.cat;
      container.querySelectorAll('.nm-tpl-filter-tabs .nm-filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderGrid(container);
    });
  });

  const searchInput = container.querySelector('#nm-tpl-search');
  const searchClear = container.querySelector('#btn-tpl-search-clear');
  const emptyQuery = container.querySelector('#nm-tpl-empty-query');

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    if (searchClear) searchClear.style.display = searchQuery ? 'flex' : 'none';
    if (emptyQuery) emptyQuery.textContent = searchQuery;
    renderGrid(container);
  });

  searchClear?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    searchQuery = '';
    searchClear.style.display = 'none';
    renderGrid(container);
    searchInput?.focus();
  });
}
