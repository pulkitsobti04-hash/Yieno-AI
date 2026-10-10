/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/YienoIdeas.js — the Ideas page (board "Ideas"): every idea is a
// real template with a real sample render and the exact words behind it.
// Pictures use js/data/templates.js, Video uses js/data/videoTemplates.js
// (hover-to-play clips). "Use this idea" opens the matching studio prefilled.
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates.js';
import { VIDEO_TEMPLATES, VIDEO_TEMPLATE_CATEGORIES } from '../data/videoTemplates.js';
import { bindClipTiles, clipTile } from '../services/yienoMedia.js';
import { loadStarLabels } from '../services/stars.js';
import { viewToPath } from '../services/routes.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const go = (detail) => document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));

let dispose = null;

function cardImage(t) {
  return `
    <article class="nm-d-card nm-idea-card nm-rv" data-kind="image" data-id="${esc(t.id)}">
      <div class="nm-d-card-art" style="aspect-ratio:4/3">
        <img src="${esc(t.preview)}" alt="" loading="lazy" decoding="async" />
        <span class="nm-d-badge" style="left:12px;top:12px">${esc(t.category)}</span>
        <span class="nm-d-badge" style="right:12px;top:12px">Sample</span>
      </div>
      <div class="nm-d-card-body nm-idea-card-body">
        <span class="nm-serif nm-idea-title">${esc(t.title)}</span>
        <span class="nm-idea-words">${esc(t.prompt)}</span>
        <div class="nm-idea-foot">
          <span class="nm-idea-cost">${t.credits || 1} ✦</span>
          <span class="nm-idea-actions">
            <button class="nm-link-soft" type="button" data-copy="${esc(t.prompt)}">Copy words</button>
            <button class="nm-d-btn nm-d-btn--sm" type="button" data-use-image="${esc(t.id)}">Use this idea</button>
          </span>
        </div>
      </div>
    </article>`;
}

function cardVideo(t) {
  return `
    <article class="nm-d-card nm-idea-card nm-rv" data-kind="video" data-id="${esc(t.id)}">
      ${clipTile({ poster: t.posterUrl, src: t.clipUrl, ratio: '4 / 3', alt: t.title })}
      <span class="nm-d-badge" style="left:12px;top:12px">${esc(t.category)}</span>
      <span class="nm-d-badge" style="right:12px;top:12px">Sample · ${esc(t.ratio)}</span>
      <div class="nm-d-card-body nm-idea-card-body">
        <span class="nm-serif nm-idea-title">${esc(t.title)}</span>
        <span class="nm-idea-words">${esc(t.prompt)}</span>
        <div class="nm-idea-foot">
          <span class="nm-idea-cost js-v-stars">varies by model</span>
          <span class="nm-idea-actions">
            <button class="nm-link-soft" type="button" data-copy="${esc(t.prompt)}">Copy words</button>
            <button class="nm-d-btn nm-d-btn--sm" type="button" data-use-video="${esc(t.id)}">Use this idea</button>
          </span>
        </div>
      </div>
    </article>`;
}

/**
 * @param {HTMLElement} container
 * @param {{ mode?: 'image'|'video' }} options
 */
export function mountIdeas(container, options = {}) {
  dispose?.();
  let mode = options.mode === 'video' ? 'video' : 'image';
  let category = 'All';
  let query = '';
  let disposeClips = () => {};

  container.innerHTML = `
  <div class="nm-dsn nm-ideas-page">
    <section class="nm-d-page nm-ideas-head">
      <span class="nm-d-eyebrow nm-rise">Ideas</span>
      <h1 class="nm-d-h1 nm-d-h1--xl nm-rise" style="animation-delay:.1s;margin:14px 0 16px">Never start from <span class="nm-d-i">an empty page.</span></h1>
      <p class="nm-d-lead nm-rise" style="animation-delay:.2s;max-width:620px">Ready-made ideas, each with a sample. Pick one, change a few words, and it's yours.</p>
      <div class="nm-ideas-controls">
        <div class="nm-d-seg" role="tablist" aria-label="Kind of idea" id="nm-ideas-mode">
          <button type="button" role="tab" data-mode="image" aria-selected="${mode === 'image'}">Pictures</button>
          <button type="button" role="tab" data-mode="video" aria-selected="${mode === 'video'}">Video</button>
        </div>
        <label class="nm-sr" for="nm-ideas-search">Search ideas</label>
        <input id="nm-ideas-search" class="nm-d-input nm-ideas-search" type="search" placeholder="Search ideas…" autocomplete="off" />
      </div>
      <div class="nm-tabs nm-tabs--left" role="tablist" aria-label="Idea categories" id="nm-ideas-cats"></div>
    </section>

    <section class="nm-d-page nm-ideas-grid-sec">
      <div class="nm-ideas-grid" id="nm-ideas-grid" aria-live="polite"></div>
    </section>

    <section class="nm-d-page nm-ideas-end">
      <div class="nm-ideas-cta nm-rv">
        <div style="display:flex;flex-direction:column;gap:10px;max-width:560px">
          <h2 class="nm-d-h3" style="font-size:32px">Can't find yours?</h2>
          <p class="nm-d-lead" style="font-size:17px;color:#D7D4E6">Tell the Guide what you're imagining, in your own words. It's free.</p>
        </div>
        <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('chat')}" data-view="chat">Ask the Guide →</a>
      </div>
    </section>
  </div>`;

  const cats = container.querySelector('#nm-ideas-cats');
  const grid = container.querySelector('#nm-ideas-grid');

  const categories = () => (mode === 'image' ? ['All', ...TEMPLATE_CATEGORIES] : VIDEO_TEMPLATE_CATEGORIES);

  const renderCats = () => {
    cats.innerHTML = categories().map((c) => `<button class="nm-d-chip" type="button" role="tab" aria-selected="${c === category}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  };

  const renderGrid = () => {
    disposeClips();
    const pool = mode === 'image' ? TEMPLATES : VIDEO_TEMPLATES;
    const q = query.trim().toLowerCase();
    const items = pool.filter((t) => (category === 'All' || t.category === category)
      && (!q || `${t.title} ${t.category} ${t.prompt}`.toLowerCase().includes(q)));
    grid.innerHTML = items.length
      ? items.map((t) => (mode === 'image' ? cardImage(t) : cardVideo(t))).join('')
      : '<div class="nm-d-empty" style="grid-column:1/-1"><span class="nm-serif-i" style="font-size:28px">Nothing matches that.</span><span class="nm-d-sub">Try another word, or ask the Guide.</span></div>';
    disposeClips = bindClipTiles(grid);
    if (mode === 'video') loadStarLabels(grid);
  };

  renderCats();
  renderGrid();

  cats.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    category = b.dataset.cat;
    renderCats();
    renderGrid();
  });

  container.querySelectorAll('#nm-ideas-mode [data-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      category = 'All';
      container.querySelectorAll('#nm-ideas-mode [data-mode]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      renderCats();
      renderGrid();
    });
  });

  container.querySelector('#nm-ideas-search')?.addEventListener('input', (e) => {
    query = e.target.value;
    renderGrid();
  });

  container.addEventListener('click', async (e) => {
    const useImg = e.target.closest('[data-use-image]');
    if (useImg) {
      const t = TEMPLATES.find((x) => x.id === useImg.dataset.useImage);
      if (t) go({ view: 'image-create', initialPrompt: t.prompt });
      return;
    }
    const useVid = e.target.closest('[data-use-video]');
    if (useVid) {
      const t = VIDEO_TEMPLATES.find((x) => x.id === useVid.dataset.useVideo);
      if (t) go({ view: 'video-text', template: t.id, initialPrompt: t.prompt, initialAspect: t.ratio });
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const label = copy.textContent;
      try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = 'Copied ✓'; } catch { copy.textContent = 'Press Ctrl+C'; }
      setTimeout(() => { copy.textContent = label; }, 1500);
      return;
    }
    const link = e.target.closest('a[data-view]');
    if (link && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      go(link.dataset.view);
    }
  });

  dispose = () => { disposeClips(); dispose = null; };
}
