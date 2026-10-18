/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/YienoHome.js — the Home page (design board "Main").
//
// Real data only: prices come from the server price lists (GET /api/image, GET
// /api/video), ideas from js/data/templates.js, clips from /videos/templates and
// /videos/showcase, the free allowance from /api/site. Nothing on this page is a
// made-up number.
//
// HERO: a full-width scene that scrolls like any other section (no pin).
// #hero-3d is the canvas mount for a GLB model; without a model (or WebGL) the
// CSS-only cloud/star layers are the whole hero.
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates.js';
import { VIDEO_TEMPLATES } from '../data/videoTemplates.js';
import { getImageGenerationConfig } from '../services/novaApi.js';
import { loadVideoPricing } from '../services/videoPricing.js';
import { bindClipTiles, clipTile } from '../services/yienoMedia.js';
import { isCalm } from '../services/yienoFx.js';
import { loadFreeDaily, freeDailySpan, applyFreeDaily } from '../services/copy.js';
import { viewToPath } from '../services/routes.js';
import { icon } from '../services/icons.js';
import { mountMoon3D } from '../services/moon3d.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The five "artists" are the five real quality tiers of Create Image (tier ids match
// QUALITY_TIERS in api/image.js). Costs are filled in from the server's price list.
const ARTISTS = [
  { tier: 'standard', title: 'Everyday Real', line: 'Looks like it came from your own camera. Quick, and light on stars.', model: 'Nano Banana 2', img: 'portrait-golden-hour' },
  { tier: 'premium', title: 'Fine Detail', line: 'Tiny details, shiny things, perfect close-ups.', model: 'Nano Banana 2 Pro', img: 'product-watch-macro' },
  { tier: 'sharp', title: 'The Storyteller', line: 'Busy scenes with many people, all exactly where you asked.', model: 'GPT Image 2', img: 'cinematic-city-dusk' },
  { tier: 'studio', title: 'Magazine Light', line: 'Fashion, colour and light like a cover shoot.', model: 'FLUX.2 Pro', img: 'fashion-editorial-pose' },
  { tier: 'creative', title: 'Bold & Moody', line: 'Rain, neon, fantasy. The strange and the beautiful.', model: 'Grok Imagine', img: 'art-cyberpunk-city' },
];

// "Look" chips add a plain-words style hint to what the person typed.
const LOOKS = [
  { label: 'Real photo', hint: 'realistic photograph, natural light' },
  { label: 'Painting', hint: 'oil painting, visible brush strokes' },
  { label: 'Cartoon', hint: 'colourful cartoon illustration' },
  { label: 'Movie scene', hint: 'cinematic movie still, dramatic lighting' },
];

const PLACEHOLDERS = [
  'A tea stall floating among the stars…',
  'Misty mountains at sunrise, tea gardens below…',
  'My dog as a king on a golden throne…',
  'A quiet beach at night, the moon on the water…',
];

const DOORS = [
  { icon: 'image', title: 'Pictures', line: 'Turn words or old photos into pictures you’ll want to frame.', cta: 'Start a picture', view: 'image' },
  { icon: 'video', title: 'Video', line: 'Let a photo move — or describe a scene and watch it play.', cta: 'Make it move', view: 'video' },
  { icon: 'music', title: 'Sound', line: 'A song for your story, a voice for your video.', cta: 'Find a sound', view: 'sound' },
  { icon: 'message-square', title: 'Guide', line: 'Not sure what to write? Tell the Guide your idea in your own words.', cta: 'Ask the Guide', view: 'chat', free: true },
];

let cleanup = [];
let heroTrigger = null;

function go(detail) {
  document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));
}

function ideasFor(category) {
  return TEMPLATES.filter((t) => t.category === category).slice(0, 3);
}

function buildPage() {
  const clips = VIDEO_TEMPLATES.slice(0, 3);
  const hero = VIDEO_TEMPLATES.find((v) => v.id === 'video_08_hypercar_drift') || VIDEO_TEMPLATES[7] || VIDEO_TEMPLATES[0];
  const beforeAfter = TEMPLATES.find((t) => t.id === 'cinematic-desert-hero') || TEMPLATES[0];

  return `
  <div class="nm-home nm-dsn">

    <!-- 1 · HERO -->
    <section class="nm-ho" id="top" aria-label="Welcome">
      <div class="nm-ho-bg" aria-hidden="true"></div>
      <div class="nm-ho-stars" aria-hidden="true" id="nm-ho-stars"></div>
      <div id="hero-3d" class="nm-ho-3d" aria-hidden="true"></div>
      <div class="nm-ho-moon nm-breath" aria-hidden="true"></div>
      <div class="nm-ho-cloud nm-ho-cloud--l nm-cloud-l" aria-hidden="true"><span></span></div>
      <div class="nm-ho-cloud nm-ho-cloud--r nm-cloud-r" aria-hidden="true"><span></span></div>
      <div class="nm-ho-cloud nm-ho-cloud--b nm-cloud-l" aria-hidden="true"><span></span></div>

      <div class="nm-ho-inner">
        <span class="nm-ho-badge nm-rise">For everything you've ever imagined</span>
        <h1 class="nm-ho-title nm-rise" style="animation-delay:.15s"><span class="nm-ho-line">Every <span class="nm-serif-i">dream</span> deserves</span> <span class="nm-ho-line">to be seen.</span></h1>
        <p class="nm-ho-sub nm-rise" style="animation-delay:.3s">That picture in your head — describe it in your own words. Yieno turns it into a photo, a moving scene, or a song.</p>

        <form class="nm-wish nm-rise" id="nm-wish-form" aria-label="Describe what you want to create" style="animation-delay:.45s">
          <div class="nm-wish-body">
            <div class="nm-wish-row">
              <label class="nm-sr" for="wish">What do you see?</label>
              <input id="wish" type="text" maxlength="500" autocomplete="off" placeholder="${esc(PLACEHOLDERS[0])}" />
            </div>
            <div class="nm-wish-looks" role="group" aria-label="Look">
              <span class="nm-wish-looks-label">Look:</span>
              ${LOOKS.map((l, i) => `<button class="nm-d-chip nm-d-chip--gold nm-d-chip--sm${i === 0 ? ' is-on' : ''}" type="button" data-look="${i}" aria-pressed="${i === 0}">${l.label}</button>`).join('')}
            </div>
          </div>
          <button class="nm-d-btn nm-d-btn--gold nm-wish-go" type="submit">Create <span aria-hidden="true">→</span></button>
        </form>

        <p class="nm-ho-foot nm-rise" style="animation-delay:.6s"><span class="nm-star-glyph">✦</span> ${freeDailySpan()} free stars every day · No card needed · Yours to keep</p>
      </div>
    </section>

    <!-- 2 · FIVE ARTISTS -->
    <section class="nm-d-page nm-home-sec" id="studio">
      <div class="nm-home-head nm-rv">
        <h2 class="nm-d-h2">Five artists. <span class="nm-d-i">Five different eyes.</span></h2>
        <p class="nm-d-lead">Each one sees the world a little differently. Pick the one that feels right, or let us choose.</p>
      </div>
      <div class="nm-artists" role="list">
        ${ARTISTS.map((a, i) => `
          <button class="nm-d-card nm-artist nm-rv${i === 0 ? ' is-on' : ''}" type="button" role="listitem" data-artist="${a.tier}">
            <div class="nm-d-card-art nm-artist-art" style="aspect-ratio:4/5">
              <img src="/template-previews/${a.img}.jpg" alt="" loading="lazy" decoding="async" />
              <span class="nm-d-badge" style="left:12px;bottom:12px">Featured</span>
            </div>
            <div class="nm-d-card-body">
              <div class="nm-d-card-row">
                <span class="nm-serif nm-artist-title">${a.title}</span>
                <span class="nm-d-card-cost"><span class="js-tier-cost nm-pending" data-tier="${a.tier}">1</span> ✦</span>
              </div>
              <span class="nm-d-card-line">${a.line}</span>
              <span class="nm-artist-model">${a.model}</span>
            </div>
          </button>`).join('')}
      </div>
    </section>

    <!-- 3 · VIDEO TEASER -->
    <section class="nm-d-page nm-home-sec">
      <div class="nm-home-split nm-rv">
        <div class="nm-home-head">
          <span class="nm-d-eyebrow">Now it moves</span>
          <h2 class="nm-d-h2">Watch a still moment <span class="nm-d-i">take a breath.</span></h2>
          <p class="nm-d-lead">Give us a photo or a few words. Waves roll, hair lifts in the breeze, the camera drifts through your scene.</p>
        </div>
        <a class="nm-d-btn" href="${viewToPath('video')}" data-view="video">Make something move →</a>
      </div>
      <div class="nm-teaser nm-rv">
        ${clipTile({ poster: hero.posterUrl, src: hero.clipUrl, ratio: '16 / 7', alt: hero.title })}
        <div class="nm-teaser-shade" aria-hidden="true"></div>
        <div class="nm-teaser-cap">
          <span><span class="nm-d-badge nm-d-badge--static">Featured</span> ${esc(hero.title)}</span>
          <span class="nm-teaser-meta">${esc(hero.category)} · ${esc(hero.ratio)}</span>
        </div>
      </div>
      <div class="nm-clips">
        ${clips.map((c) => `
          <div class="nm-d-card nm-clipcard nm-rv">
            ${clipTile({ poster: c.posterUrl, src: c.clipUrl, ratio: '16 / 10', alt: c.title })}
            <div class="nm-clipcard-body">
              <span class="nm-clipcard-title">${esc(c.title)}</span>
              <div class="nm-clipcard-actions">
                <button class="nm-link-gold" type="button" data-use-clip="${esc(c.id)}">Use this idea</button>
                <button class="nm-link-soft" type="button" data-copy="${esc(c.prompt)}">Copy prompt</button>
              </div>
            </div>
          </div>`).join('')}
      </div>
    </section>

    <!-- 4 · WHAT'S ON YOUR MIND -->
    <section class="nm-d-page nm-home-sec" id="ideas">
      <h2 class="nm-d-h2 nm-center nm-rv">What's on your mind <span class="nm-d-i">tonight?</span></h2>
      <div class="nm-tabs nm-rv" role="tablist" aria-label="Idea categories">
        ${TEMPLATE_CATEGORIES.map((c, i) => `<button class="nm-d-chip${i === 0 ? ' is-on' : ''}" type="button" role="tab" aria-selected="${i === 0}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <div class="nm-ideas" id="nm-ideas-grid" aria-live="polite">${ideasMarkup(TEMPLATE_CATEGORIES[0])}</div>
    </section>

    <!-- 5 · BEFORE / AFTER -->
    <section class="nm-d-page nm-home-sec nm-center nm-bx-sec">
      <h2 class="nm-d-h2 nm-rv">A few words in. <span class="nm-d-i">A whole world out.</span></h2>
      <p class="nm-d-lead nm-rv" style="max-width:520px;margin:12px auto 36px">Drag the line. Left: what someone typed. Right: what came back.</p>
      <div class="nm-bx nm-rv" id="nm-bx" style="--split:50%">
        <img class="nm-bx-img" src="${beforeAfter.preview}" alt="Result for the words on the left" loading="lazy" decoding="async" />
        <span class="nm-d-badge" style="right:18px;top:18px">The result</span>
        <div class="nm-bx-before">
          <div class="nm-bx-words">
            <span class="nm-bx-label">Their words</span>
            <p class="nm-bx-prompt">“${esc(beforeAfter.prompt)}”</p>
          </div>
        </div>
        <div class="nm-bx-line" aria-hidden="true"><span class="nm-bx-handle"></span></div>
        <span class="nm-bx-hint">Drag to compare</span>
        <input id="nm-slide" class="nm-bx-range" type="range" min="5" max="95" value="50" aria-label="Drag to compare" />
      </div>
      <p class="nm-d-sub" style="margin-top:22px">No design skills. No special words. Describe it like you'd tell a friend.</p>
    </section>

    <!-- 6 · WHAT YOU CAN MAKE -->
    <section class="nm-d-page nm-home-sec">
      <h2 class="nm-d-h2 nm-rv" style="margin-bottom:40px">One place for <span class="nm-d-i">everything you imagine.</span></h2>
      <div class="nm-doors">
        ${DOORS.map((d) => `
          <a class="nm-d-card nm-door nm-rv" href="${viewToPath(d.view)}" data-view="${d.view}">
            <div class="nm-door-top">
              <span class="nm-door-glyph" aria-hidden="true">${icon(d.icon, 24)}</span>
              <span class="nm-door-title"><span class="nm-serif">${d.title}</span>${d.free ? '<span class="nm-d-badge nm-d-badge--gold nm-d-badge--static">Free</span>' : ''}</span>
              <span class="nm-d-card-line">${d.line}</span>
            </div>
            <span class="nm-door-cta">${d.cta} →</span>
          </a>`).join('')}
      </div>
    </section>

    <!-- 7 · WHY YIENO -->
    <section class="nm-d-page nm-home-sec" id="stars">
      <div class="nm-why">
        <h2 class="nm-d-h2 nm-rv">No subscriptions. <span class="nm-d-gold-i">Just stars.</span></h2>
        <div class="nm-why-grid">
          <div class="nm-why-item nm-rv"><span class="nm-why-title"><span aria-hidden="true">✦</span>Stars you buy stay.</span><span class="nm-d-sub">Buy once. They wait in your balance until you use them.</span></div>
          <div class="nm-why-item nm-rv"><span class="nm-why-title"><span aria-hidden="true">✦</span>${freeDailySpan()} free every day.</span><span class="nm-d-sub">Wake up, make something. No card needed.</span></div>
          <div class="nm-why-item nm-rv"><span class="nm-why-title"><span aria-hidden="true">✦</span>See the cost first.</span><span class="nm-d-sub">Every button shows exactly how many stars it uses.</span></div>
          <div class="nm-why-item nm-rv"><span class="nm-why-title"><span aria-hidden="true">✦</span>It’s yours.</span><span class="nm-d-sub">What you make is yours to keep, share and use.</span></div>
        </div>
      </div>
    </section>

    <!-- 8 · QUESTIONS -->
    <section class="nm-d-page nm-home-sec nm-faq-sec">
      <h2 class="nm-d-h3 nm-rv" style="margin-bottom:28px;font-size:clamp(30px,3.6vw,44px);letter-spacing:-.02em">Quick questions</h2>
      <div class="nm-d-faq" id="nm-home-faq">
        ${faqMarkup()}
      </div>
    </section>

    <!-- 9 · DAWN ENDING -->
    <section class="nm-dawn" id="start">
      <div class="nm-dawn-sun nm-breath" aria-hidden="true"></div>
      <div class="nm-dawn-inner nm-rv">
        <h2 class="nm-dawn-title">It's one sentence <span class="nm-serif-i">away.</span></h2>
        <p class="nm-dawn-sub nm-serif-i">Close your eyes. What do you see?</p>
        <a class="nm-dawn-btn" href="#top" id="nm-dawn-cta">Start dreaming — it's free</a>
      </div>
    </section>
  </div>`;
}

function ideasMarkup(category) {
  const items = ideasFor(category);
  if (!items.length) return '<p class="nm-d-sub">No ideas in this group yet.</p>';
  return items.map((t) => `
    <div class="nm-d-card nm-idea">
      <p class="nm-idea-prompt">“${esc(t.prompt)}”</p>
      <div class="nm-idea-foot">
        <span class="nm-idea-cost"><span class="nm-star-glyph" style="color:var(--y-gold);margin-right:4px;" aria-hidden="true">✦</span>${t.credits || 1} stars</span>
        <button class="nm-d-btn nm-d-btn--sm nm-idea-use" type="button" data-use-idea="${esc(t.id)}">Use this idea</button>
      </div>
    </div>`).join('');
}

function faqMarkup() {
  const FAQ = [
    ['Do I need to know anything about AI?', 'No. If you can describe it to a friend, you can make it here.'],
    ['Is it really free?', `Yes. Every account gets ${freeDailySpan()} free stars every day, and most pictures use 1–3. Videos and sound cost more, and you see the price before you start.`],
    ['What are stars?', 'How Yieno counts. Each creation uses a few, and you see how many before you start.'],
    ['Can I use my own photos?', 'Yes. Sharpen an old photo, change the background, edit it, or make it move.'],
    ['Who owns what I make?', 'You do. Our Terms say you own the outputs created from your prompts.'],
  ];
  return FAQ.map(([q, a], i) => `
    <div class="nm-d-faq-item${i === 0 ? ' is-open' : ''}">
      <button class="nm-d-faq-q" type="button" aria-expanded="${i === 0}" aria-controls="nm-faq-a-${i}"><span>${q}</span><span class="nm-d-faq-sign" aria-hidden="true">+</span></button>
      <div class="nm-d-faq-a" id="nm-faq-a-${i}" role="region"><div><p>${a}</p></div></div>
    </div>`).join('');
}

// ── page-wide starfield ─────────────────────────────────────────────────
// Three <i> layers, each a single element whose box-shadow list draws many
// stars: one static, two twinkling by opacity only. A few hundred stars cost
// three animated elements, not hundreds of spans.
function mountPageStars(root) {
  const home = root.querySelector('.nm-home');
  if (!home) return () => {};
  const layer = document.createElement('div');
  layer.className = 'nm-home-stars';
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('data-liquid-ignore', '');
  layer.innerHTML = '<i class="s1"></i><i class="s2"></i><i class="s3"></i>';
  home.insertBefore(layer, home.firstChild);

  // The sky is one viewport-sized fixed layer, not a 12,000px-tall one: the
  // twinkling layers stay small (a few MB of GPU memory, not hundreds) and
  // the page still reads as a single continuous night sky while it scrolls.
  const build = () => {
    const W = Math.max(320, window.innerWidth);
    const H = Math.max(600, window.innerHeight);
    let seed = 11;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const dots = (n, color, glow) => Array.from({ length: n }, () => {
      const c = typeof color === 'function' ? color() : color;
      return `${Math.round(rnd() * W)}px ${Math.round(rnd() * H)}px ${glow} 0 ${c}`;
    }).join(',');
    const area = (W * H) / 1e6;
    const white = () => (rnd() < 0.2 ? 'rgba(242,200,121,.95)' : 'rgba(237,234,246,.9)');
    const [s1, s2, s3] = layer.children;
    s1.style.boxShadow = dots(Math.round(area * 70), 'rgba(237,234,246,.6)', '0');
    s2.style.boxShadow = dots(Math.round(area * 30), white, '0');
    s3.style.boxShadow = dots(Math.round(area * 10), white, '3px');
  };
  build();
  let t = 0;
  const onResize = () => { clearTimeout(t); t = setTimeout(build, 250); };
  window.addEventListener('resize', onResize, { passive: true });
  return () => {
    clearTimeout(t);
    window.removeEventListener('resize', onResize);
    layer.remove();
  };
}

// ── hero scroll scene ───────────────────────────────────────────────────
function initHeroScene(root) {
  window.__heroProgress = 0;
  const hero = root.querySelector('.nm-ho');
  if (!hero) return;

  // One starfield behind the whole page, so the hero and every section below
  // it read as a single continuous night sky instead of separate bands.
  cleanup.push(mountPageStars(root));

  mountHero3D(root.querySelector('#hero-3d'));

  // The hero used to pin and scrub on scroll (clouds sliding apart). That left
  // a blank pinned stretch before the next section, so it now scrolls like any
  // other section. window.__heroProgress stays 0 for the 3D hook below.
  window.__heroProgress = 0;
}

// ── 3D hook ─────────────────────────────────────────────────────────────
// A canvas is created ONLY when a GLB model really exists at /models/hero.glb and
// WebGL + three.js are available. Otherwise nothing is mounted and the CSS layers
// above are the hero. The render loop reads window.__heroProgress (0..1).
const HERO_MODEL_URL = '/models/hero.glb';

async function mountHero3D(mount) {
  if (!mount || isCalm()) return;
  const THREE = window.THREE;
  if (!THREE || !THREE.GLTFLoader) return;
  let hasModel = false;
  try {
    const res = await fetch(HERO_MODEL_URL, { method: 'HEAD' });
    // static hosts that rewrite unknown paths answer 200 with HTML — that is not a model
    hasModel = res.ok && !/text\/html/i.test(res.headers.get('content-type') || '');
  } catch { hasModel = false; }
  if (!hasModel || !mount.isConnected) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch { return; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 6);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.1);
  key.position.set(3, 4, 5);
  scene.add(key);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.className = 'nm-ho-3d-canvas';
  mount.appendChild(renderer.domElement);

  const resize = () => {
    const w = mount.clientWidth || 1;
    const h = mount.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  let model = null;
  // TODO: GLB model loader goes here (GLTFLoader, path /models/hero.glb)
  new THREE.GLTFLoader().load(HERO_MODEL_URL, (gltf) => {
    model = gltf.scene;
    scene.add(model);
    mount.classList.add('has-model');
  }, undefined, () => { /* model failed to load: CSS fallback stays */ });

  let raf = 0;
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
  io.observe(mount);
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!visible || document.hidden) return;
    const p = window.__heroProgress || 0;
    if (model) { model.rotation.y = p * Math.PI * 1.2; model.position.y = p * 0.6; }
    renderer.render(scene, camera);
  };
  tick();

  cleanup.push(() => {
    cancelAnimationFrame(raf);
    io.disconnect();
    window.removeEventListener('resize', resize);
    renderer.dispose();
    renderer.domElement.remove();
  });
}

// ── interactions ────────────────────────────────────────────────────────
function bindHome(root) {
  // wish form → Create Image with the words (+ look hint) prefilled
  const form = root.querySelector('#nm-wish-form');
  const input = root.querySelector('#wish');
  let look = 0;
  form?.querySelectorAll('[data-look]').forEach((btn) => {
    btn.addEventListener('click', () => {
      look = Number(btn.dataset.look);
      form.querySelectorAll('[data-look]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const words = input.value.trim();
    const prompt = words ? `${words}, ${LOOKS[look].hint}` : '';
    go(prompt ? { view: 'image-create', initialPrompt: prompt } : 'image-create');
  });

  // placeholder rotation (calm mode: static)
  if (!isCalm() && input) {
    let n = 0;
    const timer = setInterval(() => {
      if (document.activeElement === input || input.value) return;
      n = (n + 1) % PLACEHOLDERS.length;
      input.placeholder = PLACEHOLDERS[n];
    }, 4200);
    cleanup.push(() => clearInterval(timer));
  }

  // artists → Create Image with that tier picked
  root.querySelectorAll('[data-artist]').forEach((card) => {
    card.addEventListener('click', () => {
      root.querySelectorAll('[data-artist]').forEach((c) => c.classList.toggle('is-on', c === card));
      go({ view: 'image-create', tier: card.dataset.artist });
    });
  });

  // video clips
  root.querySelectorAll('[data-use-clip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = VIDEO_TEMPLATES.find((v) => v.id === btn.dataset.useClip);
      if (t) go({ view: 'video-text', template: t.id, initialPrompt: t.prompt, initialAspect: t.ratio });
    });
  });
  root.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const label = btn.textContent;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = 'Copied ✓';
      } catch { btn.textContent = 'Press Ctrl+C to copy'; }
      setTimeout(() => { btn.textContent = label; }, 1600);
    });
  });

  // idea categories
  const grid = root.querySelector('#nm-ideas-grid');
  const tabs = root.querySelectorAll('[data-cat]');
  const bindIdeas = () => {
    grid.querySelectorAll('[data-use-idea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = TEMPLATES.find((x) => x.id === btn.dataset.useIdea);
        if (t) go({ view: 'image-create', initialPrompt: t.prompt });
      });
    });
  };
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
      });
      grid.innerHTML = ideasMarkup(tab.dataset.cat);
      grid.classList.remove('nm-swap');
      void grid.offsetWidth; // restart the CSS swap animation
      grid.classList.add('nm-swap');
      bindIdeas();
    });
  });
  bindIdeas();

  // before / after slider
  const ba = root.querySelector('#nm-bx');
  const slide = root.querySelector('#nm-slide');
  const setSplit = (v) => { ba.style.setProperty('--split', `${v}%`); if (slide) slide.value = v; };
  slide?.addEventListener('input', (e) => setSplit(e.target.value));
  if (ba) {
    const fromPointer = (e) => {
      const r = ba.getBoundingClientRect();
      setSplit(Math.min(95, Math.max(5, ((e.clientX - r.left) / r.width) * 100)));
    };
    let dragging = false;
    ba.addEventListener('pointerdown', (e) => {
      if (e.target === slide) return;
      dragging = true; ba.setPointerCapture(e.pointerId); fromPointer(e);
    });
    ba.addEventListener('pointermove', (e) => { if (dragging) fromPointer(e); });
    const end = () => { dragging = false; };
    ba.addEventListener('pointerup', end);
    ba.addEventListener('pointercancel', end);
  }

  // FAQ accordion (smooth open/close via grid-rows transition)
  root.querySelector('#nm-home-faq')?.addEventListener('click', (e) => {
    const q = e.target.closest('.nm-d-faq-q');
    if (!q) return;
    const item = q.closest('.nm-d-faq-item');
    const open = !item.classList.contains('is-open');
    item.classList.toggle('is-open', open);
    q.setAttribute('aria-expanded', String(open));
  });

  // doors + any internal links
  root.querySelectorAll('a[data-view]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(a.dataset.view);
    });
  });

  // closing CTA scrolls back to the wish box
  root.querySelector('#nm-dawn-cta')?.addEventListener('click', (e) => {
    e.preventDefault();
    const lenis = window._nmLenis;
    if (lenis) lenis.scrollTo(0, { duration: 1.2 }); else window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => input?.focus({ preventScroll: true }), 700);
  });
}

function fillPrices(root) {
  getImageGenerationConfig().then(({ pricing }) => {
    root.querySelectorAll('.js-tier-cost').forEach((el) => {
      const v = pricing?.[el.dataset.tier];
      if (typeof v === 'number') { el.textContent = String(v); el.classList.remove('nm-pending'); }
    });
  }).catch(() => {});
  loadVideoPricing().catch(() => {});
}

/** Stops the hero scene and every listener the page registered. */
export function unmountHome() {
  heroTrigger?.kill(true);
  heroTrigger = null;
  window.__heroProgress = 0;
  cleanup.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  cleanup = [];
}

/**
 * Mounts the Home page into `container`.
 * @param {HTMLElement} container
 */
export function mountHome(container) {
  unmountHome();
  container.innerHTML = buildPage();
  container.classList.add('view-enter');
  bindHome(container);
  cleanup.push(bindClipTiles(container));
  fillPrices(container);
  applyFreeDaily(container);
  loadFreeDaily();
  initHeroScene(container);
  cleanup.push(mountMoon3D(container.querySelector('.nm-ho-moon')));
}
