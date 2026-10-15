/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/YienoHubs.js — the studio-area landing pages (design boards
// Studio, Pictures, Video, Sound). They only route: no editing controls live
// here. Prices come from toolsConfig.js (mirror of the server table) and the
// server's video tables; samples are real renders from template-previews/ and
// videos/ and are labelled "Sample".
import { mountMoon3D } from '../services/moon3d.js';
import { TEMPLATES } from '../data/templates.js';
import { VIDEO_TEMPLATES, VIDEO_TEMPLATE_CATEGORIES } from '../data/videoTemplates.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { viewToPath } from '../services/routes.js';
import { getCurrentUser } from '../services/supabaseClient.js';
import { getMyGenerations } from '../services/generations.js';
import { openImageToolsDrawer } from './ImageToolsDrawer.js';
import { bindClipTiles, clipTile } from '../services/yienoMedia.js';
import { loadStarLabels } from '../services/stars.js';
import { isCalm } from '../services/yienoFx.js';
import { freeDailySpan, loadFreeDaily, applyFreeDaily } from '../services/copy.js';
import { icon } from '../services/icons.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const go = (detail) => document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));
const tpl = (id) => TEMPLATES.find((t) => t.id === id);

let disposers = [];
export function unmountHubs() {
  disposers.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  disposers = [];
}

function bindNav(root) {
  root.querySelectorAll('a[data-view]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(a.dataset.view);
    });
  });
  root.querySelectorAll('[data-use-idea]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const t = tpl(el.dataset.useIdea);
      if (t) go({ view: 'image-create', initialPrompt: t.prompt });
    });
  });
}

function art(src, extra = '') {
  return `<div class="nm-d-card-art ${extra}"><img src="${esc(src)}" alt="" loading="lazy" decoding="async" /></div>`;
}

/** Costs of the image tools as "from N ✦" — straight from toolsConfig (the server table's mirror). */
function toolCost(tool) {
  if (tool.creditsDynamic === 'video') return '<span class="js-v-stars">varies by model</span>';
  if (tool.creditsDynamic === 'video-tool') return `<span class="js-t-stars" data-tool="${esc(tool.videoTool)}">priced per second</span>`;
  if (tool.credits === 0) return 'free';
  return `${tool.id === 'createImage' ? 'from ' : ''}${tool.credits} ✦`;
}

async function loadRecent(root, slotSel, kinds, hrefView = 'library') {
  const slot = root.querySelector(slotSel);
  if (!slot) return;
  let user = null;
  try { user = await getCurrentUser(); } catch { /* signed out */ }
  if (!user || !root.isConnected) { slot.closest('section')?.remove(); return; }
  try {
    const items = (await getMyGenerations({ limit: 40 }))
      .filter((g) => g.status === 'complete' && g.output_url && kinds.includes(g.type)).slice(0, 12);
    if (!root.isConnected) return;
    if (!items.length) { slot.closest('section')?.remove(); return; }
    slot.innerHTML = items.map((g) => {
      const media = g.type === 'video'
        ? `<video src="${esc(g.output_url)}" muted playsinline preload="metadata"></video>`
        : g.type === 'audio' ? `<span class="nm-recent-note" aria-hidden="true">${icon('music', 20)}</span>`
          : `<img src="${esc(g.output_url)}" alt="${esc((g.prompt || '').slice(0, 60))}" loading="lazy" />`;
      return `<a class="nm-recent" href="${viewToPath(hrefView)}" data-view="${hrefView}" aria-label="Open in Dream Journal">${media}</a>`;
    }).join('');
    bindNav(slot);
  } catch { slot.closest('section')?.remove(); }
}

// ── Studio hub ──────────────────────────────────────────────────────────
const MOVES = [
  { label: 'Slow circle', cam: 'orbit', anim: 'nmOrbit 6s linear infinite', text: 'The camera circles slowly around your subject.' },
  { label: 'Come closer', cam: 'push-in', anim: 'nmPush 5s ease-in-out infinite', text: 'The camera drifts closer, then back.' },
  { label: 'Fly over', cam: 'drone', anim: 'nmPan 7s ease-in-out infinite', text: 'The camera glides across the scene.' },
  { label: 'Rise up', cam: 'crane', anim: 'nmRiseUp 6s ease-in-out infinite', text: 'The camera lifts up, like a crane.' },
  { label: 'Handheld', cam: 'handheld', anim: 'nmShake .6s linear infinite', text: 'A gentle hand-held feel, like a phone video.' },
  { label: 'Rush past', cam: 'tracking', anim: 'nmZip 1.6s ease-in infinite', text: 'Quick and energetic, the scene rushes by.' },
];

const BORROW = ['art-cyberpunk-city', 'food-coffee-latte-art', 'art-watercolor-landscape', 'portrait-golden-hour'];

export function mountStudioHubV2(container) {
  unmountHubs();
  const doors = [
    { name: 'Pictures', head: 'Paint it with words', body: 'Describe it, or bring a photo. Change the sky, sharpen an old memory, or try new versions.', tags: ['From words', 'Sharpen', 'New background', 'Edit'], cta: 'Open Pictures', view: 'image', img: '/template-previews/portrait-golden-hour.jpg' },
    { name: 'Video', head: 'Let it breathe', body: 'Turn words or a still photo into a short moving scene. Choose the camera move and the sound.', tags: ['From words', 'From a photo', 'Camera moves'], cta: 'Open Video', view: 'video', clip: VIDEO_TEMPLATES[0] },
    { name: 'Sound', head: 'Give it a voice', body: 'A song from a feeling. A voice that reads your words. Rain, footsteps, a door creaking.', tags: ['Songs', 'Voices', 'Sound effects'], cta: 'Open Sound', view: 'sound', gradient: 'radial-gradient(circle at 50% 60%,#8B7CF6 0%,#2A2550 45%,#07080F 85%)' },
    { name: 'More video magic', head: 'Make it dance, talk, glow', body: 'Copy a dance onto your photo, match lips to your voice, or change the light in a clip.', tags: ['Dance', 'Talk', 'Light'], cta: 'See all', view: 'video', img: '/videos/showcase/posters/video_05_paris_runway.jpg' },
  ];

  container.innerHTML = `
  <div class="nm-dsn nm-d-main studio-hub-page">
    <div class="nm-hub-head nm-rise">
      <span class="nm-d-eyebrow">Studio</span>
      <h1 class="nm-d-h1">What would you like to make <span class="nm-d-i">tonight?</span></h1>
      <p class="nm-d-lead">Pictures, moving scenes, songs and voices — all in one place. ${freeDailySpan()} free stars every day.</p>
    </div>

    <div class="nm-doors nm-doors--hub">
      ${doors.map((d) => `
        <a class="nm-d-card nm-door-card nm-rv" href="${viewToPath(d.view)}" data-view="${d.view}">
          <div class="nm-d-card-art nm-door-art" style="aspect-ratio:16/9;${d.gradient ? `background:${d.gradient}` : ''}">
            ${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy" decoding="async" />` : ''}
            ${d.clip ? `<img src="${esc(d.clip.posterUrl)}" alt="" loading="lazy" decoding="async" />` : ''}
            <span class="nm-d-badge" style="left:14px;bottom:14px">Featured</span>
          </div>
          <div class="nm-door-body">
            <span class="nm-door-kicker">${d.name}</span>
            <span class="nm-serif nm-door-head">${d.head}</span>
            <span class="nm-d-card-line">${d.body}</span>
            <div class="nm-d-chips" style="gap:6px;margin-top:4px">${d.tags.map((t) => `<span class="nm-d-pill">${t}</span>`).join('')}</div>
            <span class="nm-door-cta">${d.cta} →</span>
          </div>
        </a>`).join('')}
    </div>

    <section class="nm-hub-sec nm-hub-camera nm-rv">
      <div class="nm-hub-camera-copy">
        <h2 class="nm-d-h3" style="font-size:36px;letter-spacing:-.02em">How should the camera <span class="nm-d-i">move?</span></h2>
        <p class="nm-d-sub" style="font-size:17px">Pick a feeling. We'll tell the camera what to do.</p>
        <div class="nm-d-chips" id="nm-moves" role="group" aria-label="Camera moves">
          ${MOVES.map((m, i) => `<button class="nm-d-chip${i === 0 ? ' is-on' : ''}" type="button" data-move="${i}" aria-pressed="${i === 0}">${m.label}</button>`).join('')}
        </div>
        <p class="nm-d-sub" style="font-size:13px;color:var(--y-muted-3)">The preview shows the camera style, not a real result.</p>
        <button class="nm-d-btn nm-d-btn--gold" type="button" id="nm-use-move" style="align-self:flex-start">Use this move</button>
      </div>
      <div class="nm-move-stage" aria-hidden="true">
        <div class="nm-move-origin"><div class="nm-move-ball" id="nm-move-ball"></div></div>
        <div class="nm-move-shade"></div>
        <span class="nm-move-label" id="nm-move-label">${MOVES[0].text}</span>
      </div>
    </section>

    <section class="nm-hub-sec" id="nm-hub-recent-sec" aria-label="Pick up where you left off">
      <h2 class="nm-d-h3">Pick up where you left off</h2>
      <div class="nm-recent-row" id="nm-hub-recent"></div>
    </section>

    <section class="nm-hub-sec">
      <h2 class="nm-d-h3" style="font-size:36px;letter-spacing:-.02em;margin-bottom:8px">Ideas to borrow</h2>
      <p class="nm-d-sub" style="font-size:17px;margin-bottom:24px">Like one? Tap it and make it yours. Every idea shows the words behind it.</p>
      <div class="nm-borrow">
        ${BORROW.map((id) => tpl(id)).filter(Boolean).map((t) => `
          <div class="nm-d-card nm-rv">
            <div class="nm-d-card-art" style="aspect-ratio:1/1"><img src="${esc(t.preview)}" alt="" loading="lazy" decoding="async" /></div>
            <div class="nm-d-card-body" style="gap:10px;padding:14px 16px 16px">
              <span class="nm-borrow-words">“${esc(t.prompt)}”</span>
              <button class="nm-link-gold" type="button" data-use-idea="${esc(t.id)}" style="justify-content:flex-start">Use this idea →</button>
            </div>
          </div>`).join('')}
      </div>
    </section>
  </div>`;

  bindNav(container);
  loadFreeDaily().then(() => applyFreeDaily(container));
  loadRecent(container, '#nm-hub-recent', ['image', 'video', 'audio']);

  let move = 0;
  const ball = container.querySelector('#nm-move-ball');
  const label = container.querySelector('#nm-move-label');
  const setMove = (i) => {
    move = i;
    container.querySelectorAll('[data-move]').forEach((b) => {
      const on = Number(b.dataset.move) === i;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (ball) ball.style.animation = isCalm() ? 'none' : MOVES[i].anim;
    if (label) label.textContent = MOVES[i].text;
  };
  container.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => setMove(Number(b.dataset.move))));
  setMove(0);
  // The preview disc is the real moon model; each camera move animates it.
  if (ball) disposers.push(mountMoon3D(ball, { drag: false, cls: 'nm-move-ball--3d' }));
  container.querySelector('#nm-use-move')?.addEventListener('click', () => {
    go({ view: 'video-smart-shot', initialCamera: MOVES[move].cam });
  });
}

// ── Pictures hub ────────────────────────────────────────────────────────
const IMAGE_ART = {
  createImage: 'portrait-golden-hour',
  imageVariations: 'portrait-cinematic-closeup',
  upscale: 'product-watch-macro',
  expand: 'interior-living-room',
  editImage: 'fashion-streetwear',
  changeBg: 'product-sneaker-studio',
  faceSwap: 'portrait-studio-headshot',
};
const IMAGE_LINES = {
  createImage: 'Describe it. Watch it appear.',
  imageVariations: 'One picture, a few new ways to see it.',
  upscale: 'Blurry or small? Make it sharp enough to print.',
  expand: 'Open up the edges and see what’s beyond the frame.',
  editImage: 'Change a colour, add a hat, remove a cup — just say it.',
  changeBg: 'Same you. Different sky.',
  faceSwap: 'Put a face into another picture — with their permission.',
};

export function mountPicturesHub(container) {
  unmountHubs();
  const tools = toolsForSection('image');
  const mosaic = ['portrait-golden-hour', 'product-watch-macro', 'cinematic-city-dusk', 'fashion-editorial-pose', 'art-cyberpunk-city', 'food-coffee-latte-art'];
  const ideas = ['product-perfume-bottle', 'interior-cozy-cafe', 'art-anime-character', 'cinematic-desert-hero', 'food-pizza-overhead', '3d-product-pedestal', 'fashion-streetwear', 'portrait-cinematic-closeup'];
  container.innerHTML = `
  <div class="nm-dsn nm-d-main">
    <section class="nm-hub-hero nm-hub-hero--pictures">
      <div class="nm-hub-hero-copy nm-rise">
        <span class="nm-d-eyebrow">Pictures</span>
        <h1 class="nm-d-h1 nm-d-h1--xl">Paint it <span class="nm-d-gold-i">with words.</span></h1>
        <p class="nm-d-lead" style="color:#D7D4E6">Describe what you see in your head, or bring a photo you love. Yieno does the rest.</p>
        <div class="nm-d-chips" style="gap:10px;margin-top:6px">
          <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('image-create')}" data-view="image-create">Start a new picture</a>
          <button class="nm-d-btn" type="button" id="nm-open-tools">Fix a photo I have</button>
          <a class="nm-d-btn nm-d-btn--quiet" href="${viewToPath('templates')}" data-view="templates">Browse ideas</a>
        </div>
      </div>
      <div class="nm-mosaic" aria-hidden="true">
        ${mosaic.map((id, i) => `<div style="${i % 2 ? 'transform:translateY(18px);' : ''}"><img src="/template-previews/${id}.jpg" alt="" loading="lazy" decoding="async" /></div>`).join('')}
      </div>
    </section>

    <h2 class="nm-d-h3 nm-hub-h">Choose a tool</h2>
    <div class="nm-tools">
      ${tools.map((t) => `
        <a class="nm-d-card nm-rv" href="${esc(t.route)}" data-view="${esc(t.view)}">
          <div class="nm-d-card-art" style="aspect-ratio:16/9"><img src="/template-previews/${IMAGE_ART[t.id] || 'portrait-golden-hour'}.jpg" alt="" loading="lazy" decoding="async" /></div>
          <div class="nm-d-card-body">
            <div class="nm-d-card-row"><span class="nm-d-card-title">${esc(t.title)}</span><span class="nm-d-card-cost">${toolCost(t)}</span></div>
            <span class="nm-d-card-line">${IMAGE_LINES[t.id] || esc(t.desc)}</span>
          </div>
        </a>`).join('')}
    </div>

    <section aria-label="Your recent pictures">
      <h2 class="nm-d-h3 nm-hub-h">Your recent pictures</h2>
      <div class="nm-recent-row" id="nm-pic-recent"></div>
    </section>

    <section>
      <div class="nm-hub-row">
        <h2 class="nm-d-h3 nm-hub-h" style="margin:0">Ideas to start from</h2>
        <a class="nm-link-gold" href="${viewToPath('templates')}" data-view="templates">See all ideas →</a>
      </div>
      <div class="nm-borrow nm-borrow--wide">
        ${ideas.map((id) => tpl(id)).filter(Boolean).map((t) => `
          <button class="nm-d-card nm-rv nm-idea-tile" type="button" data-use-idea="${esc(t.id)}" aria-label="${esc(t.title)} — use this idea">
            <div class="nm-d-card-art" style="aspect-ratio:1/1"><img src="${esc(t.preview)}" alt="" loading="lazy" decoding="async" /><span class="nm-d-badge" style="left:10px;top:10px">${esc(t.category)}</span></div>
            <div class="nm-d-card-body" style="padding:12px 14px 14px;gap:4px"><span class="nm-d-card-title" style="font-size:16px">${esc(t.title)}</span><span class="nm-d-card-cost">${t.credits || 1} ✦</span></div>
          </button>`).join('')}
      </div>
    </section>
  </div>`;

  bindNav(container);
  container.querySelector('#nm-open-tools')?.addEventListener('click', () => openImageToolsDrawer());
  loadRecent(container, '#nm-pic-recent', ['image']);
}

// ── Video hub ───────────────────────────────────────────────────────────
const VIDEO_ART = {
  textToVideo: 'video_01_tokyo_drone',
  imageToVideo: 'video_03_cyberpunk_portrait',
  smartShot: 'video_08_hypercar_drift',
  editVideo: 'video_02_sneaker_orbit',
  motionSync: 'video_05_paris_runway',
  lipSync: 'video_09_anime_samurai',
  relight: 'video_07_alpine_villa',
};
const VIDEO_LINES = {
  textToVideo: 'Describe a scene. Watch it play.',
  imageToVideo: 'Your photo takes its first breath.',
  smartShot: 'Choose how the camera moves — closer, around, above.',
  editVideo: 'Change an outfit, the weather, or the whole look.',
  motionSync: 'Make the person in your photo move like the video you love.',
  lipSync: 'Your voice, their lips. A clip that speaks your words.',
  relight: 'Turn noon into moonlight. Golden, soft or neon.',
};

function templateCard(t, withBadge = true) {
  return `
    <article class="nm-d-card nm-vtpl nm-rv" data-template-id="${esc(t.id)}" data-category="${esc(t.category)}" tabindex="0" role="button" aria-label="Use idea: ${esc(t.title)}">
      ${clipTile({ poster: t.posterUrl, src: t.clipUrl, ratio: t.aspect, alt: t.title })}
      ${withBadge ? `<span class="nm-d-badge" style="right:10px;top:10px">${esc(t.ratio)}</span>` : ''}
      <div class="nm-d-card-body" style="padding:14px 16px 16px;gap:6px">
        <span class="nm-d-card-title" style="font-size:16px">${esc(t.title)}</span>
        <span class="nm-vtpl-words">${esc(t.prompt)}</span>
      </div>
    </article>`;
}

export function mountVideoHub(container) {
  unmountHubs();
  const tools = toolsForSection('video');
  const hero = VIDEO_TEMPLATES[0];
  const picks = [VIDEO_TEMPLATES[3], VIDEO_TEMPLATES[10], VIDEO_TEMPLATES[9], VIDEO_TEMPLATES[1]].filter(Boolean);
  let category = 'All';
  const calm = isCalm();

  container.innerHTML = `
  <div class="nm-dsn nm-d-main vl-gallery-hub">
    <section class="nm-hub-hero nm-hub-hero--video">
      <div class="nm-ho-media" aria-hidden="true">
        <img src="${esc(hero.posterUrl)}" alt="" decoding="async" />
        ${calm ? '' : `<video src="${esc(hero.clipUrl)}" poster="${esc(hero.posterUrl)}" autoplay muted loop playsinline preload="metadata"></video>`}
        <div class="nm-ho-media-shade"></div>
      </div>
      <span class="nm-d-badge" style="right:18px;top:18px">Featured${calm ? '' : ' · loop'}</span>
      <div class="nm-hub-hero-copy nm-rise" style="position:relative">
        <span class="nm-d-eyebrow">Video</span>
        <h1 class="nm-d-h1 nm-d-h1--xl">Let it <span class="nm-d-gold-i">breathe.</span></h1>
        <p class="nm-d-lead" style="color:#E4DDF0">A still picture is a memory. A moving one feels like being there again. Turn words or photos into short scenes — with sound, if you like.</p>
        <div class="nm-d-chips" style="gap:10px;margin-top:6px">
          <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('video-text')}" data-view="video-text">Make something move</a>
          <a class="nm-d-btn" href="${viewToPath('video-image')}" data-view="video-image">Bring a photo to life</a>
        </div>
      </div>
    </section>

    <h2 class="nm-d-h3 nm-hub-h">Choose a tool</h2>
    <div class="nm-tools">
      ${tools.map((t) => `
        <a class="nm-d-card nm-rv" href="${esc(t.route)}" data-view="${esc(t.view)}">
          <div class="nm-d-card-art" style="aspect-ratio:16/9">
            <img class="nm-ken" src="/videos/showcase/posters/${VIDEO_ART[t.id] || 'video_01_tokyo_drone'}.jpg" alt="" loading="lazy" decoding="async" />
            <span class="nm-tool-play" aria-hidden="true">▶</span>
          </div>
          <div class="nm-d-card-body">
            <div class="nm-d-card-row"><span class="nm-d-card-title">${esc(t.title)}</span><span class="nm-d-card-cost">${toolCost(t)}</span></div>
            <span class="nm-d-card-line">${VIDEO_LINES[t.id] || esc(t.desc)}</span>
          </div>
        </a>`).join('')}
    </div>

    <section aria-label="Your recent videos">
      <h2 class="nm-d-h3 nm-hub-h">Your recent videos</h2>
      <div class="nm-recent-row" id="nm-vid-recent"></div>
    </section>

    <h2 class="nm-d-h3 nm-hub-h" style="margin-bottom:8px">Ideas to try</h2>
    <p class="nm-d-sub" style="margin:0 0 20px">Hover to watch. Tap one to borrow it.</p>
    <div class="nm-vtpl-grid nm-vtpl-grid--feature" id="nm-vid-picks">${picks.map((t) => templateCard(t)).join('')}</div>

    <section class="nm-vtpl-all" id="vl-templates-section" aria-label="All video templates">
      <div class="nm-hub-row" style="margin-top:56px">
        <h2 class="nm-d-h3 nm-hub-h" style="margin:0">All video templates</h2>
      </div>
      <div class="nm-tabs nm-tabs--left" role="tablist" aria-label="Template categories" id="nm-vid-cats">
        ${VIDEO_TEMPLATE_CATEGORIES.map((c, i) => `<button class="nm-d-chip nm-d-chip--sm${i === 0 ? ' is-on' : ''}" type="button" role="tab" aria-selected="${i === 0}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="nm-vtpl-grid" id="nm-vid-grid">${VIDEO_TEMPLATES.map((t) => templateCard(t)).join('')}</div>
    </section>
  </div>`;

  bindNav(container);
  loadStarLabels(container);
  let disposeClips = bindClipTiles(container);
  disposers.push(() => disposeClips());

  // Tapping a template opens the studio with its words and shape filled in.
  const open = (id) => {
    const t = VIDEO_TEMPLATES.find((v) => v.id === id);
    if (t) go({ view: 'video-text', template: t.id, initialPrompt: t.prompt, initialAspect: t.ratio });
  };
  container.addEventListener('click', (e) => {
    const card = e.target.closest('.nm-vtpl');
    if (card) open(card.dataset.templateId);
  });
  container.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.nm-vtpl');
    if (card) { e.preventDefault(); open(card.dataset.templateId); }
  });

  const grid = container.querySelector('#nm-vid-grid');
  container.querySelectorAll('#nm-vid-cats [data-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      category = chip.dataset.cat;
      container.querySelectorAll('#nm-vid-cats [data-cat]').forEach((c) => {
        const on = c === chip;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-selected', String(on));
      });
      const items = category === 'All' ? VIDEO_TEMPLATES : VIDEO_TEMPLATES.filter((t) => t.category === category);
      disposeClips();
      grid.innerHTML = items.length
        ? items.map((t) => templateCard(t)).join('')
        : '<p class="nm-d-sub">No templates in this group yet.</p>';
      disposeClips = bindClipTiles(container);
    });
  });

  loadRecent(container, '#nm-vid-recent', ['video']);
}

// ── Sound hub ───────────────────────────────────────────────────────────
const SOUND_LINES = {
  createMusic: ['Create Music', 'Tell us a feeling. Get a whole song.', 'from'],
  textToSpeech: ['Text to Speech', 'Type your words. Hear them spoken.', ''],
  soundEffects: ['Sound Effects', 'Rain, footsteps, a creaking door.', ''],
};

export function mountSoundHub(container) {
  unmountHubs();
  const tools = toolsForSection('sound');
  container.innerHTML = `
  <div class="nm-dsn nm-d-main">
    <div class="nm-hub-head nm-rise">
      <span class="nm-d-eyebrow">Sound</span>
      <h1 class="nm-d-h1">Every moment <span class="nm-d-i">has a sound.</span></h1>
      <p class="nm-d-lead">A song for a feeling. A voice for your story. The rain outside a window you imagined.</p>
    </div>
    <div class="nm-sound-tabs">
      ${tools.map((t) => {
        const [label, line, from] = SOUND_LINES[t.id] || [t.title, t.desc, ''];
        return `
        <a class="nm-d-card nm-sound-tab nm-rv" href="${esc(t.route)}" data-view="${esc(t.view)}">
          <span class="nm-sound-glyph" aria-hidden="true">${icon(t.id === 'createMusic' ? 'music' : t.id === 'textToSpeech' ? 'message-square' : 'audio', 24)}</span>
          <span class="nm-sound-name">${label}</span>
          <span class="nm-d-card-line">${line}</span>
          <span class="nm-d-card-cost">${from ? `${from} ` : ''}${t.credits} ✦</span>
          <span class="nm-door-cta">Open →</span>
        </a>`;
      }).join('')}
    </div>
    <section class="nm-hub-sec" aria-label="Your sounds">
      <h2 class="nm-d-h3">Your sounds</h2>
      <div class="nm-recent-row" id="nm-snd-recent"></div>
    </section>
  </div>`;
  bindNav(container);
  loadRecent(container, '#nm-snd-recent', ['audio']);
}
