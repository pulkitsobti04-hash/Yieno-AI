/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 * Version: 3.0.0
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 */
// js/components/DiscoveryFeed.js — NovaMorph v3.0 Discovery
import { animate, stagger } from '../motion.js';
import { generateImage as generateImageGemini, generateVideo as generateVideoVeo } from '../services/novaApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';

const FALLBACK_IMG = 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress';

const _CDN_BASE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/';

// Real AI-generated videos — Show-1 model (NUS ShowLab, text-to-video research)
// Source: https://showlab.github.io/Show-1 — publicly hosted GitHub Pages demo
const _SHOW1 = 'https://showlab.github.io/Show-1/assets/videos/gallery/';

const WALL_ITEMS = [
  { src: _SHOW1 + '01.mp4', poster: 'https://images.pexels.com/photos/2253573/pexels-photo-2253573.jpeg?w=400&auto=compress', prompt: 'Astronaut in a jungle, Syd Mead style, cinematic',     tool: 'AI Cinematic Studio',  model: 'Nova Cine'  },
  { src: _SHOW1 + '03.mp4', poster: 'https://images.pexels.com/photos/1486974/pexels-photo-1486974.jpeg?w=400&auto=compress', prompt: 'A fierce dragon breathing fire, dramatic',             tool: 'AI VFX Studio',        model: 'Nova Cine'  },
  { src: _SHOW1 + '04.mp4', poster: 'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?w=400&auto=compress', prompt: 'A lion made entirely of autumn leaves',                tool: 'AI Art Generator',     model: 'Nova Cine'  },
  { src: _SHOW1 + '06.mp4', poster: 'https://images.pexels.com/photos/2885320/pexels-photo-2885320.jpeg?w=400&auto=compress', prompt: 'Rainbow-colored giraffe walking on the moon',          tool: 'AI World Builder',     model: 'Nova V2'    },
  { src: _SHOW1 + '09.mp4', poster: 'https://images.pexels.com/photos/3802510/pexels-photo-3802510.jpeg?w=400&auto=compress', prompt: 'Lamborghini Huracán covered in flames at night',       tool: 'Product Showcase AI',  model: 'Nova V2'    },
  { src: _SHOW1 + '12.mp4', poster: 'https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?w=400&auto=compress', prompt: 'Robot cat eating spaghetti, whimsical scene',          tool: 'AI Character Builder', model: 'Nova V2'    },
  { src: _SHOW1 + '13.mp4', poster: 'https://images.pexels.com/photos/3165335/pexels-photo-3165335.jpeg?w=400&auto=compress', prompt: 'Tiger emerging from inside a television screen',       tool: 'AI Special Effects',   model: 'Nova Cine'  },
  { src: _SHOW1 + '15.mp4', poster: 'https://images.pexels.com/photos/1001682/pexels-photo-1001682.jpeg?w=400&auto=compress', prompt: 'Elephant walking through an underwater ocean world',   tool: 'AI Cinematic Studio',  model: 'Nova Cine'  },
  { src: _SHOW1 + '17.mp4', poster: 'https://images.pexels.com/photos/1436139/pexels-photo-1436139.jpeg?w=400&auto=compress', prompt: 'Majestic lion king on a jungle throne with crown',     tool: 'AI World Builder',     model: 'Nova Cine'  },
  { src: _SHOW1 + '18.mp4', poster: 'https://images.pexels.com/photos/1677150/pexels-photo-1677150.jpeg?w=400&auto=compress', prompt: 'Vaporwave fashion dog in Miami aesthetic',             tool: 'AI Reels Factory',     model: 'Nova V2'    },
  { src: _SHOW1 + '08.mp4', poster: 'https://images.pexels.com/photos/7991579/pexels-photo-7991579.jpeg?w=400&auto=compress', prompt: 'Cute dog in a movie theater eating popcorn',           tool: 'AI Story Creator',     model: 'Nova V2'    },
  { src: _SHOW1 + '19.mp4', poster: 'https://images.pexels.com/photos/1452701/pexels-photo-1452701.jpeg?w=400&auto=compress', prompt: 'Cherry blossom petals shower a polar bear in snow',   tool: 'AI Cinematic Studio',  model: 'Nova Cine'  },
];

const ALL_TOOLS = [
  /* ──── VIDEO ──── */
  {
    id: 'news-studio',
    title: 'AI News Studio VFX',
    subtitle: 'Broadcast-quality news intros',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'ForBiggerBlazes.mp4',
    credits: 15,
    preset: 'AI News Broadcast',
  },
  {
    id: 'talking-head',
    title: 'Talking Head Generator',
    subtitle: 'Lip-synced AI presenter',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'SubaruOutbackOnStreetAndDirt.mp4',
    credits: 5,
    preset: 'Talking Head',
  },
  {
    id: 'motion-control',
    title: 'Motion Control Pro',
    subtitle: 'Camera motion & VFX',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'ElephantsDream.mp4',
    credits: 15,
    preset: 'Cinematic Reel',
  },
  {
    id: 'reels-factory',
    title: 'Reels Factory',
    subtitle: '30 ready-to-post Reels per month',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3178818/pexels-photo-3178818.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'BigBuckBunny.mp4',
    credits: 10,
    preset: 'Social Content',
  },
  {
    id: 'ai-dubbing',
    title: 'AI Dubbing Studio',
    subtitle: 'Dub videos into 20+ languages',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3784221/pexels-photo-3784221.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'TearsOfSteel.mp4',
    credits: 8,
    preset: 'AI Dubbing',
  },
  {
    id: 'music-video',
    title: 'Music Video Sync',
    subtitle: 'Beat-matched cinematic visuals',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/1540406/pexels-photo-1540406.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'Sintel.mp4',
    credits: 15,
    preset: 'Music Video',
  },
  {
    id: 'wedding-video',
    title: 'Wedding Video AI',
    subtitle: 'Cinematic highlight reels',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1024993/pexels-photo-1024993.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'ForBiggerEscapes.mp4',
    credits: 20,
    preset: 'Wedding Cinematic',
  },
  {
    id: 'sports-highlights',
    title: 'Sports Highlights AI',
    subtitle: 'Auto-generate match highlight reels',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3718490/pexels-photo-3718490.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'VolkswagenGTIReview.mp4',
    credits: 10,
    preset: 'Sports Highlight',
  },
  {
    id: 'faceless-youtube',
    title: 'Faceless YouTube Builder',
    subtitle: 'Script to full video in 10 minutes',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1005473/pexels-photo-1005473.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'WeAreGoingOnBullrun.mp4',
    credits: 25,
    preset: 'Faceless YouTube',
  },
  /* ──── IMAGE ──── */
  {
    id: 'gpt-image',
    title: 'GPT Image 2.0',
    subtitle: 'Hyper-realistic AI imagery',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/8386440/pexels-photo-8386440.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 1,
    preset: 'Image Generation',
  },
  {
    id: 'character-builder',
    title: 'Character Builder',
    subtitle: 'Consistent AI characters',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/6153354/pexels-photo-6153354.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 2,
    preset: 'Character',
  },
  {
    id: 'brand-kit',
    title: 'Brand Kit AI',
    subtitle: 'Logo, colors, fonts, social templates',
    category: 'IMAGE',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/196644/pexels-photo-196644.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 5,
    preset: 'Brand Kit',
  },
  {
    id: '3d-world',
    title: '3D World Generator',
    subtitle: 'Immersive 3D environments',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 3,
    preset: '3D World',
  },
  /* ──── AUDIO ──── */
  {
    id: 'voice-clone',
    title: 'Voice Clone Studio',
    subtitle: 'Clone any voice with AI',
    category: 'AUDIO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3783471/pexels-photo-3783471.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 3,
    preset: 'Voice Clone',
  },
  {
    id: 'multilingual-voice',
    title: 'Multilingual AI Voice',
    subtitle: '20+ language AI voiceovers',
    category: 'AUDIO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3756766/pexels-photo-3756766.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 2,
    preset: 'Multilingual Voice',
  },
  /* ──── AUTO ──── */
  {
    id: 'whatsapp-bot',
    title: 'WhatsApp Video Bot',
    subtitle: 'Auto video replies for customers',
    category: 'AUTO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5632399/pexels-photo-5632399.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 10,
    preset: 'WhatsApp Bot',
  },
  {
    id: 'reels-autopilot',
    title: 'Reels Autopilot',
    subtitle: 'Auto-generate and post daily',
    category: 'AUTO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3178818/pexels-photo-3178818.jpeg?w=600&auto=compress',
    previewVideo: _CDN_BASE + 'ForBiggerJoyrides.mp4',
    credits: 15,
    preset: 'Reels Autopilot',
  },
  {
    id: 'ecommerce-video',
    title: 'E-Commerce Video Generator',
    subtitle: 'Auto product videos for your store',
    category: 'AUTO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5632402/pexels-photo-5632402.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 8,
    preset: 'Product Ad',
  },
];

const WORKFLOW_CARDS = [
  {
    label: 'Script',
    title: 'Prompt to production-ready outline',
    desc: 'Turn a raw idea into scene beats, hooks, voiceover and platform-ready framing.',
    icon: 'script',
    metric: '12 sec',
  },
  {
    label: 'Generate',
    title: 'Cinematic assets in one control pass',
    desc: 'Blend video, image, voice and motion settings from the same creative surface.',
    icon: 'spark',
    metric: '4 models',
  },
  {
    label: 'Launch',
    title: 'Publish-ready output and automations',
    desc: 'Queue renders, stitch tracks and prepare social distribution without leaving the app.',
    icon: 'rocket',
    metric: '1 click',
  },
];

let feedEl           = null;
let activeFilter     = 'ALL';
let _badgeInterval   = null;

// ---------------------------------------------------------------- Tool click

function openTool(id) {
  const tool = ALL_TOOLS.find(t => t.id === id);
  document.dispatchEvent(new CustomEvent('nav:navigate', {
    detail: { view: 'creator', preset: tool?.preset ?? tool?.title ?? '' },
  }));
}

// ---------------------------------------------------------------- Icon helpers

function workflowIcon(name) {
  const icons = {
    script: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>',
    spark:  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 19l1.9-6.4 6.1-1.9-6.1-1.9z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/></svg>',
    rocket: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.1.9-1.5 3-1.5 3s2.1-.4 3-1.5c.5-.6.5-1.4 0-2s-1.2-.5-1.5-.5z"/><path d="M9 15 4 10l9-7 4 4-8 8z"/><path d="m15 9 4 4"/><path d="M9 15v4h4l7-9-4-4-7 9z"/></svg>',
  };
  return icons[name] ?? icons.spark;
}

// ---------------------------------------------------------------- Hero (prompt-bar centerpiece)

const PROMPT_TOOLS = [
  { id: 'video',     label: '🎬 Video' },
  { id: 'image',     label: '🖼️ Image' },
  { id: 'character', label: '🧑‍🎤 Character' },
  { id: 'audio',     label: '🎙️ Voice' },
];

const PROMPT_SUGGESTIONS = [
  'Cinematic drone shot over a neon-lit city at night',
  'Product ad for a sneaker brand, studio lighting',
  'Talking-head intro for a tech podcast',
  'Anime-style character walk cycle, soft rim light',
];

function hero() {
  const heroSection = document.createElement('section');
  heroSection.className = 'nm-hero nm-hero-centered';
  heroSection.id = 'nm-hero';

  heroSection.innerHTML = `
      <div class="nm-aurora" aria-hidden="true"></div>
      <div class="nm-spotlight" id="nm-spotlight" aria-hidden="true"></div>
      <div class="nm-hero-bg">
        <div class="nm-grid-overlay"></div>
        <div class="nm-orb nm-orb-1" aria-hidden="true"></div>
        <div class="nm-orb nm-orb-2" aria-hidden="true"></div>
        <div class="nm-orb nm-orb-3" aria-hidden="true"></div>
      </div>

      <div class="nm-hero-center">
        <div class="nm-hero-badge">
          <span class="nm-badge-dot"></span>
          Now in Beta &mdash; be one of the first creators
        </div>

        <div class="nm-live-feed" id="nm-live-feed">
          <span class="nm-live-dot"></span>
          <span id="nm-live-text">🎬 A creator just generated a cinematic reel</span>
        </div>

        <h1 class="nm-hero-h1 nm-hero-h1-centered">
          <span class="nm-hl"><span>What would you like</span></span>
          <span class="nm-hl"><span>to <span class="nm-hero-gradient">create</span> today?</span></span>
        </h1>

        <p class="nm-hero-p">
          <span id="nm-typewriter-el" class="nm-typewriter-text"></span><span class="nm-tw-cursor">|</span>
          <span class="nm-hero-static-line">No editing skills needed.</span>
        </p>

        <form class="nm-prompt-bar" id="nm-prompt-bar">
          <select class="nm-prompt-tool" id="nm-prompt-tool" aria-label="Creation type">
            ${PROMPT_TOOLS.map(pt => `<option value="${pt.id}">${pt.label}</option>`).join('')}
          </select>
          <input class="nm-prompt-input" id="nm-prompt-input" type="text"
            placeholder="Describe what you want to create…" autocomplete="off" />
          <button class="nm-prompt-generate" id="nm-prompt-generate" type="submit">
            &#x2728; Generate
          </button>
        </form>

        <div class="nm-prompt-chips" id="nm-prompt-chips">
          ${PROMPT_SUGGESTIONS.map(s => `<button class="nm-prompt-chip" type="button">${s}</button>`).join('')}
        </div>

        <div class="nm-hero-result" id="nm-hero-result" aria-live="polite"></div>

        <div class="nm-trust-pills">
          <span>&#x2713; 20 free credits daily + 3 free videos</span>
          <span>&#x2713; 7 platforms supported</span>
          <span>&#x2713; 1-click publish</span>
          <button class="nm-hero-demo-link" id="hero-demo" type="button">&#x25B6; Watch 60s Demo</button>
        </div>
      </div>
    `;

  const promptForm  = heroSection.querySelector('#nm-prompt-bar');
  const promptInput = heroSection.querySelector('#nm-prompt-input');
  const promptTool  = heroSection.querySelector('#nm-prompt-tool');

  heroSection.querySelectorAll('.nm-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      promptInput.value = chip.textContent;
      promptInput.focus();
    });
  });

  const generateBtn = heroSection.querySelector('#nm-prompt-generate');
  const resultEl    = heroSection.querySelector('#nm-hero-result');
  const btnDefaultHtml = generateBtn.innerHTML;

  promptForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = promptInput.value.trim();
    if (!value) return;
    const tool = promptTool.value;

    // Character/Voice don't have a direct quick-generate pipeline yet —
    // send those into Creator Studio like before. Video/Image generate
    // right here on the homepage.
    if (tool !== 'video' && tool !== 'image') {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'creator', initialPrompt: value, tool }
      }));
      return;
    }

    generateBtn.disabled = true;
    promptInput.disabled = true;
    resultEl.innerHTML = '';
    resultEl.classList.remove('nm-hero-result--visible');
    generateBtn.textContent = tool === 'video' ? 'Generating… ~30-60s' : 'Generating…';

    try {
      if (tool === 'image') {
        const { imageUrl } = await generateImageGemini(value);
        renderHeroResult(resultEl, 'image', imageUrl, value);
      } else {
        const { videoUrl } = await generateVideoVeo(value, {
          onStatus: (s) => { generateBtn.textContent = s; },
        });
        renderHeroResult(resultEl, 'video', videoUrl, value);
      }
    } catch (err) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: 'error',
          title: 'Generation failed',
          message: err?.error || 'Something went wrong. Please try again.',
        },
      }));
    } finally {
      generateBtn.disabled = false;
      promptInput.disabled = false;
      generateBtn.innerHTML = btnDefaultHtml;
    }
  });

  return heroSection;
}

function renderHeroResult(container, type, url, prompt) {
  const media = type === 'video'
    ? `<video src="${url}" controls autoplay loop muted playsinline></video>`
    : `<img src="${url}" alt="${prompt.replace(/"/g, '&quot;')}" />`;
  container.innerHTML = `
    <div class="nm-hero-result-card">
      ${media}
      <div class="nm-hero-result-actions">
        <a class="nm-hero-result-open" href="${url}" target="_blank" rel="noopener noreferrer">Open full size &#x2192;</a>
      </div>
    </div>`;
  requestAnimationFrame(() => container.classList.add('nm-hero-result--visible'));
}

// ── Kinetic hero timeline: headline → prompt bar → chips → stats ─────────
function initHeroTimeline(container) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hlSpans = container.querySelectorAll('.nm-hl > span');
  const targets = {
    badge: container.querySelector('.nm-hero-badge'),
    live:  container.querySelector('.nm-live-feed'),
    bar:   container.querySelector('.nm-prompt-bar'),
    chips: container.querySelector('.nm-prompt-chips'),
    trust: container.querySelector('.nm-trust-pills'),
  };

  // Headline reveal always goes through the WAAPI helper, never GSAP.
  // The CSS default is a raw `transform: translateY(100%)` (so the
  // headline stays hidden if JS never runs at all). GSAP's yPercent
  // tracking doesn't know that transform came from CSS rather than its
  // own cache, and ends up compounding on top of it instead of replacing
  // it — the span never actually reaches 0. WAAPI's animate() sets an
  // explicit keyframe list with no such cache, so it's reliable here.
  if (hlSpans.length) {
    animate(hlSpans, { y: ['100%', '0%'] }, { delay: stagger(0.12, { startDelay: 0.05 }), duration: 0.58, easing: [0.16, 1, 0.3, 1] });
  }

  if (reduce || !window.gsap) {
    // WAAPI fallback for the rest too — same beats, no scrubbing.
    animate(
      [targets.badge, targets.live, targets.bar, targets.chips, targets.trust].filter(Boolean),
      { opacity: [0, 1], y: [18, 0] },
      { delay: stagger(0.08, { startDelay: 0.3 }), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
    );
    return;
  }

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from(targets.badge, { opacity: 0, y: 14, duration: 0.4 })
    .from(targets.live,  { opacity: 0, y: 14, duration: 0.4 }, '-=0.28')
    .from(targets.bar,   { opacity: 0, y: 24, duration: 0.5 }, '+=0.4')
    .from(targets.chips, { opacity: 0, y: 16, duration: 0.4 }, '-=0.25')
    .from(targets.trust, { opacity: 0, y: 12, duration: 0.35 }, '-=0.2');
}

// ── Magnetic primary CTA (Generate button) — desktop pointer only ────────
function initMagneticGenerate(container) {
  if ('ontouchstart' in window) return;
  const btn = container.querySelector('#nm-prompt-generate');
  if (!btn) return;
  btn.addEventListener('mousemove', e => {
    const rect = btn.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.3;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.3;
    btn.style.transform = `translate(${dx}px, ${dy}px) scale(1.03)`;
    btn.style.transition = 'transform 0.08s linear';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.transform = '';
    btn.style.transition = 'transform 0.4s cubic-bezier(0.16,1,0.3,1)';
  });
}

// ---------------------------------------------------------------- Model chip row

function modelChipRow() {
  const MODELS = [
    { name: 'Nova Cine',   desc: 'Cinematic video' },
    { name: 'Nova V2',     desc: 'Fast video' },
    { name: 'Nova Image',  desc: 'Image generation' },
    { name: 'Nova Voice',  desc: 'Voice clone' },
    { name: 'Nova Avatar', desc: 'Talking avatars' },
  ];
  return `
    <div class="nm-model-chip-row">
      <span class="nm-model-chip-label">Powered by</span>
      <div class="nm-model-chips">
        ${MODELS.map(m => `
          <span class="nm-model-chip">
            <span class="nm-model-chip-dot"></span>
            <span class="nm-model-chip-name">${m.name}</span>
            <span class="nm-model-chip-desc">${m.desc}</span>
          </span>`).join('')}
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Suite tiles

function suiteTiles() {
  const TILES = [
    { title: 'Image',    desc: 'Studio-quality stills from a prompt.',        view: 'model-image-generation', img: 'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?w=500&auto=compress' },
    { title: 'Video',    desc: 'Cinematic AI video, tuned for short-form.',   view: 'creator',                img: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=500&auto=compress' },
    { title: 'Character',desc: 'Photoreal AI presenters from one photo.',     view: 'model-avatar-ai',        img: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?w=500&auto=compress' },
    { title: 'Voice',    desc: 'Clone any voice in 20+ languages.',          view: 'model-voice-clone',      img: 'https://images.pexels.com/photos/3784221/pexels-photo-3784221.jpeg?w=500&auto=compress' },
    { title: 'Autopilot',desc: 'Auto-generate & publish on a schedule.',      view: 'automation',             img: 'https://images.pexels.com/photos/3178818/pexels-photo-3178818.jpeg?w=500&auto=compress' },
    { title: 'Edit',     desc: 'Timeline editing with Smart-Seam cuts.',      view: 'creator',                img: 'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?w=500&auto=compress' },
  ];
  return `
    <section class="nm-suite-section">
      <div class="nm-suite-header">
        <p class="nm-features-eyebrow">ONE STUDIO</p>
        <h2 class="nm-features-h2">Every tool.<br/><span class="nm-hero-gradient">One workspace.</span></h2>
      </div>
      <div class="nm-suite-grid">
        ${TILES.map(tl => `
          <div class="nm-suite-card nm-reveal" data-view="${tl.view}" role="button" tabindex="0">
            <div class="nm-suite-media"><img src="${tl.img}" alt="" loading="lazy" /></div>
            <div class="nm-suite-body">
              <h3>${tl.title}</h3>
              <p>${tl.desc}</p>
              <span class="nm-suite-open">Open &#x2192;</span>
            </div>
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Marquee strip

function marquee() {
  const ROW1 = [
    'AI News Studio', 'Talking Head', 'Motion Control', 'Music Video', 'Reels Factory',
    'AI Dubbing', 'Wedding Video AI', 'Brand Kit AI', 'WhatsApp Bot', 'Sports Highlights',
    'Voice Clone', 'Faceless YouTube',
  ];
  const ROW2 = [
    { text: 'AI Video',         accent: true  },
    { text: 'Reels Autopilot',  accent: true  },
    { text: '1-click Publish',  accent: false },
    { text: 'WhatsApp Export',  accent: true  },
    { text: 'Voice Clone',      accent: false },
    { text: 'Auto Captions',    accent: true  },
    { text: 'Faceless YouTube', accent: false },
    { text: 'Parallel Render',  accent: true  },
    { text: 'Smart-Seam',       accent: false },
  ];
  const d1 = [...ROW1, ...ROW1];
  const d2 = [...ROW2, ...ROW2];

  return `
    <div class="nm-marquee-wrap" aria-hidden="true">
      <div class="nm-marquee">
        <div class="nm-marquee-track">
          ${d1.map(label => `<span>${label}</span>`).join('')}
        </div>
      </div>
      <div class="nm-marquee nm-marquee-reverse">
        <div class="nm-marquee-track">
          ${d2.map(i => `<span${i.accent ? ' class="nm-pill-accent"' : ''}>${i.text}</span>`).join('')}
        </div>
      </div>
    </div>`;
}

// Keeps the homepage's "free forever" bento tile honest — pulls the same
// real balance HeaderPanel already fetched rather than a second hardcoded
// number that could drift from what's actually charged.
function applyCreditTileData(container) {
  const account = getAccount();
  if ((account.plan || 'free') !== 'free') return; // tile is free-plan-specific messaging

  const max = account.max ?? 20;
  const remaining = account.credits ?? max;
  const heading = container.querySelector('.nm-bc-free-left h3');
  const ringNum = container.querySelector('#nm-bc-ring-num');
  const ringLabel = container.querySelector('#nm-bc-ring-label');
  const ringCircle = container.querySelector('#nm-bc-ring-circle');

  if (heading) heading.textContent = `${max} Credits Daily + 3 Free Videos`;
  if (ringNum) ringNum.textContent = String(remaining);
  if (ringLabel) ringLabel.textContent = `/ ${max}`;
  if (ringCircle) {
    const circumference = 326.7; // matches this circle's fixed r=52 dasharray
    const pct = max > 0 ? Math.max(0, Math.min(1, remaining / max)) : 0;
    ringCircle.setAttribute('stroke-dashoffset', String(circumference * (1 - pct)));
  }
}

// ---------------------------------------------------------------- Bento Grid — global feature stats

function bentoGrid() {
  return `
    <section class="nm-bento-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">WHAT MAKES US DIFFERENT</p>
        <h2 class="nm-features-h2">Built different.<br/><span class="nm-hero-gradient">At every level.</span></h2>
      </div>
      <div class="nm-bento-grid">

        <div class="nm-bc nm-bc-big nm-reveal">
          <div class="nm-bc-tag">&#x26A1; PROPRIETARY TECH</div>
          <h3>Parallel Anti-Burst<br/>Render Engine</h3>
          <p>5 simultaneous render tracks. Zero GPU crashes. 50-second videos without breaking a sweat — nothing else on the market does this.</p>
          <div class="nm-bc-tracks">
            <div class="nm-bc-track"><span>Track 1</span><div class="nm-bc-bar" style="--fill:100%;--delay:0s"></div></div>
            <div class="nm-bc-track"><span>Track 2</span><div class="nm-bc-bar" style="--fill:80%;--delay:0.2s"></div></div>
            <div class="nm-bc-track"><span>Track 3</span><div class="nm-bc-bar" style="--fill:55%;--delay:0.4s"></div></div>
            <div class="nm-bc-track"><span>Track 4</span><div class="nm-bc-bar" style="--fill:25%;--delay:0.6s"></div></div>
            <div class="nm-bc-track"><span>Track 5</span><div class="nm-bc-bar" style="--fill:5%;--delay:0.8s"></div></div>
          </div>
        </div>

        <div class="nm-bc nm-bc-wide nm-reveal">
          <div class="nm-bc-tag">&#x1F30D; GLOBAL VOICE</div>
          <h3>20+ Language AI Voices</h3>
          <p>English · Spanish · French · German · Japanese · Arabic · Portuguese · Hindi · and more</p>
          <div class="nm-bc-lang-pills">
            <span>EN</span><span>ES</span><span>FR</span><span>DE</span>
            <span>JA</span><span>AR</span><span>PT</span><span>HI</span>
          </div>
        </div>

        <div class="nm-bc nm-bc-stat nm-reveal">
          <div class="nm-bc-stat-num">2.3<span>s</span></div>
          <div class="nm-bc-stat-label">Avg. generation time</div>
          <div class="nm-bc-stat-sub">Faster than any competitor</div>
        </div>

        <div class="nm-bc nm-bc-stat nm-bc-stat-accent nm-reveal">
          <div class="nm-bc-stat-num">$9<span>/mo</span></div>
          <div class="nm-bc-stat-label">Starting price</div>
          <div class="nm-bc-stat-sub">4,000 credits included</div>
        </div>

        <div class="nm-bc nm-bc-wide nm-reveal">
          <div class="nm-bc-tag">&#x1F4F1; GLOBAL DISTRIBUTION</div>
          <h3>WhatsApp &amp; Social Export</h3>
          <p>One click publishes to all connected platforms with auto-optimized formats and AI-written captions.</p>
          <div class="nm-bc-plat-row">
            <span title="Instagram">📸</span>
            <span title="YouTube">📺</span>
            <span title="Facebook">📘</span>
            <span title="Snapchat">👻</span>
            <span title="WhatsApp">💬</span>
            <span title="Twitter/X">🐦</span>
            <span title="LinkedIn">💼</span>
          </div>
        </div>

        <div class="nm-bc nm-bc-stat nm-reveal">
          <div class="nm-bc-stat-num">7</div>
          <div class="nm-bc-stat-label">Platforms supported</div>
          <div class="nm-bc-stat-sub">All in one workflow</div>
        </div>

        <div class="nm-bc nm-bc-stat nm-reveal">
          <div class="nm-bc-stat-num">30<span>/mo</span></div>
          <div class="nm-bc-stat-label">Reels Autopilot</div>
          <div class="nm-bc-stat-sub">Posted while you sleep</div>
        </div>

        <div class="nm-bc nm-bc-full nm-bc-dark nm-reveal">
          <div class="nm-bc-free-left">
            <div class="nm-bc-tag">&#x1F381; FREE FOREVER</div>
            <h3>20 Credits Daily + 3 Free Videos</h3>
            <p>No credit card. Image credits reset every midnight UTC; 3 free videos are yours for life.</p>
            <button class="nm-bc-cta" type="button" id="bento-start-btn">&#x1F680; Start Free Today</button>
          </div>
          <div class="nm-bc-free-right">
            <div class="nm-bc-credit-ring">
              <svg viewBox="0 0 120 120" width="120" height="120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(139, 92, 246,0.12)" stroke-width="8"/>
                <circle cx="60" cy="60" r="52" fill="none" stroke="#8B5CF6" stroke-width="8"
                  stroke-dasharray="326.7" stroke-dashoffset="0"
                  stroke-linecap="round" transform="rotate(-90 60 60)" id="nm-bc-ring-circle"/>
              </svg>
              <div class="nm-bc-ring-inner">
                <span class="nm-bc-ring-num" id="nm-bc-ring-num">20</span>
                <span class="nm-bc-ring-label" id="nm-bc-ring-label">/ 20</span>
              </div>
            </div>
            <span class="nm-bc-ring-caption" id="nm-bc-ring-caption">Image credits remaining today</span>
          </div>
        </div>

      </div>
    </section>`;
}

// ---------------------------------------------------------------- Global Platforms bento section

function globalPlatformsSection() {
  const PLATS = [
    { icon: '📸', name: 'Instagram',  tagline: 'Reels · 90s',          desc: 'Auto-post Reels with AI captions & hashtags',     format: 'Reels · Stories',       feature: true },
    { icon: '📺', name: 'YouTube',    tagline: 'Shorts · 60s',          desc: 'Convert long-form to Shorts in one click',        format: 'Shorts · Long-form',    feature: true },
    { icon: '📘', name: 'Facebook',   tagline: 'Reels + Feed',           desc: 'Reach 3B+ users with video content daily',        format: 'Reels · Feed · Stories' },
    { icon: '👻', name: 'Snapchat',   tagline: 'Stories · 60s',          desc: 'Auto-publish vertical Stories & Spotlights',      format: 'Stories · Spotlight'   },
    { icon: '💬', name: 'WhatsApp',   tagline: 'Status · Business',      desc: 'Send video content to 2B+ global users',          format: 'Status · Broadcast'    },
    { icon: '🐦', name: 'Twitter/X',  tagline: 'Video · 2m 20s',         desc: 'Clips, threads and long-form video posts',        format: 'Video · Thread'        },
    { icon: '💼', name: 'LinkedIn',   tagline: 'Video Posts · Docs',     desc: 'Professional video content for B2B growth',       format: 'Video · Newsletter'    },
  ];

  const STATS = [
    { end: 2,   suffix: 'B+',     label: 'Monthly reach'    },
    { end: 7,   suffix: '',       label: 'Platforms'         },
    { end: 30,  suffix: '+',      label: 'Formats supported' },
    { end: 1,   suffix: '-click', label: 'To publish'        },
  ];

  const platforms = [
    { name: 'Instagram', icon: '📸' },
    { name: 'YouTube',   icon: '📺' },
    { name: 'Facebook',  icon: '📘' },
    { name: 'Snapchat',  icon: '👻' },
    { name: 'WhatsApp',  icon: '💬' },
    { name: 'Twitter/X', icon: '🐦' },
    { name: 'LinkedIn',  icon: '💼' },
  ];

  return `
    <section class="nm-global-platforms" id="nm-global-platforms">
      <div class="nm-gp-header">
        <p class="nm-features-eyebrow">DISTRIBUTION</p>
        <h2 class="nm-gp-h2">One studio.<br/><span class="nm-hero-gradient">Every platform.</span></h2>
        <p class="nm-gp-sub">Generate once. Publish everywhere. NovaMorph handles format, caption and scheduling for each platform automatically.</p>
      </div>

      <div class="nm-gp-stats" id="nm-gp-stats">
        ${STATS.map(s => `
          <div class="nm-gp-stat">
            <div class="nm-gp-stat-num" data-end="${s.end}" data-suffix="${s.suffix}">0${s.suffix}</div>
            <div class="nm-gp-stat-label">${s.label}</div>
          </div>`).join('')}
      </div>

      <div class="nm-bento-plat">
        ${PLATS.map(p => `
          <div class="nm-bento-plat-card${p.feature ? ' nm-bento-plat-feature' : ''} nm-glow" data-platform-name="${p.name}">
            <div class="nm-bpc-icon">${p.icon}</div>
            <h3 class="nm-bpc-name">${p.name}</h3>
            <p class="nm-bpc-desc">${p.desc}</p>
            <span class="nm-bpc-format">${p.format}</span>
            <span class="nm-bpc-connect">Connect ${p.name} &#x2192;</span>
          </div>`).join('')}
      </div>

      <div class="nm-platform-row">
        ${platforms.map(p => `
          <span key="${p.name}" class="nm-platform-pill">
            <span class="nm-platform-ic">${p.icon}</span> ${p.name}
          </span>
        `).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Features highlights strip

function featuresHighlights() {
  const ITEMS = [
    { icon: '&#x1F399;&#xFE0F;', title: 'Voice Clone Studio',      desc: 'Clone any voice and generate AI narration in seconds' },
    { icon: '&#x1F4B3;',         title: 'Simple Pricing',          desc: 'Pay as you go — credits never expire, no lock-in' },
    { icon: '&#x1F4F1;',         title: 'WhatsApp & Social Export', desc: 'Export your videos to WhatsApp Status, Stories, and all 7 platforms' },
    { icon: '&#x1F4FA;',         title: 'Reels Autopilot',         desc: 'Auto-generate &amp; post daily Reels to Instagram without lifting a finger' },
    { icon: '&#x1F4F0;',         title: 'AI News Anchor',          desc: 'Broadcast-quality AI news anchor in 20+ languages automatically' },
    { icon: '&#x1F4B0;',         title: 'From $9/mo',              desc: 'World-class AI tools at creator-friendly prices' },
  ];
  return `
    <section class="nm-featstrip-section">
      <div class="nm-featstrip-badge">&#x2728; Key Features</div>
      <h2>Everything you need to create at scale</h2>
      <div class="nm-featstrip-grid">
        ${ITEMS.map(c => `
          <div class="nm-featstrip-card nm-reveal">
            <div class="nm-featstrip-icon">${c.icon}</div>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Features section (v4 — Jitter-style)

function featuresSection() {
  return `
    <section class="nm-features">
      <div class="nm-features-header">
        <p class="nm-features-eyebrow">WHY NOVAMORPH</p>
        <h2 class="nm-features-h2">
          Everything you need to create,<br/>nothing you don't.
        </h2>
      </div>

      <div class="nm-feature-row">
        <div class="nm-feature-text">
          <span class="nm-feature-tag">&#x26A1; PARALLEL ENGINE</span>
          <h3>50-second videos without crashes</h3>
          <p>Our Anti-Burst Parallel Render Engine splits long videos into 5 simultaneous segments.
          No more GPU timeouts. No more VRAM crashes. Just smooth, fast renders every time.</p>
          <ul class="nm-feature-list">
            <li>&#x2713; 5 parallel render tracks</li>
            <li>&#x2713; Smart-Seam frame blending</li>
            <li>&#x2713; Auto stitch &amp; export</li>
          </ul>
          <button class="nm-btn-primary nm-btn-lg" type="button" id="feat-parallel-btn">Try Parallel Engine &#x2192;</button>
        </div>
        <div class="nm-feature-demo">
          <div class="nm-timeline-preview">
            <div class="nm-tl-track" style="--delay:0s">
              <span>Track 1: 0s&#x2013;10s</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:100%"></div></div>
              <span class="nm-tl-status complete">&#x2713; Complete</span>
            </div>
            <div class="nm-tl-track" style="--delay:0.3s">
              <span>Track 2: 9s&#x2013;20s</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:75%"></div></div>
              <span class="nm-tl-status rendering">Rendering...</span>
            </div>
            <div class="nm-tl-track" style="--delay:0.6s">
              <span>Track 3: 19s&#x2013;31s</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:45%"></div></div>
              <span class="nm-tl-status rendering">Rendering...</span>
            </div>
            <div class="nm-tl-track" style="--delay:0.9s">
              <span>Track 4: 30s&#x2013;41s</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:10%"></div></div>
              <span class="nm-tl-status queued">Queued</span>
            </div>
            <div class="nm-tl-track" style="--delay:1.2s">
              <span>Track 5: 40s&#x2013;50s</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:0%"></div></div>
              <span class="nm-tl-status queued">Queued</span>
            </div>
          </div>
        </div>
      </div>

      <div class="nm-feature-row nm-feature-row-reverse">
        <div class="nm-feature-demo">
          <video class="nm-feature-video"
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
            poster="https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=800&h=450&fit=crop"
            autoplay muted loop playsinline preload="auto"></video>
        </div>
        <div class="nm-feature-text">
          <span class="nm-feature-tag">&#x1F30D; GLOBAL VOICE</span>
          <h3>Create in 20+ languages worldwide</h3>
          <p>Generate AI voiceovers, news anchors and dubbed video content in English, Spanish, French,
          German, Japanese, Arabic and more. Your audience is global &mdash; now your content is too.</p>
          <ul class="nm-feature-list">
            <li>&#x2713; 20+ language AI voices</li>
            <li>&#x2713; Auto lip-sync dubbing</li>
            <li>&#x2713; Multilingual AI news anchor</li>
          </ul>
          <button class="nm-btn-primary nm-btn-lg" type="button" id="feat-hindi-btn">Try Multilingual AI &#x2192;</button>
        </div>
      </div>

      <div class="nm-feature-row">
        <div class="nm-feature-text">
          <span class="nm-feature-tag">&#x1F916; AUTOPILOT</span>
          <h3>Post daily Reels without lifting a finger</h3>
          <p>Connect Instagram, YouTube, Facebook and more. NovaMorph generates, captions and posts
          your content automatically every single day.</p>
          <ul class="nm-feature-list">
            <li>&#x2713; 30 Reels/month auto-generated</li>
            <li>&#x2713; Auto captions + hashtags</li>
            <li>&#x2713; Scheduled posting</li>
          </ul>
          <button class="nm-btn-primary nm-btn-lg" type="button" id="feat-autopilot-btn">Enable Autopilot &#x2192;</button>
        </div>
        <div class="nm-feature-demo">
          <video class="nm-feature-video"
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4"
            poster="https://images.pexels.com/photos/267350/pexels-photo-267350.jpeg?auto=compress&cs=tinysrgb&w=800&h=450&fit=crop"
            autoplay muted loop playsinline preload="auto"></video>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Testimonials section (v4)

function testimonials() {
  return `
    <section class="nm-testimonials">
      <p class="nm-features-eyebrow" style="text-align:center">LOVED BY CREATORS</p>
      <h2 class="nm-features-h2" style="text-align:center;margin-bottom:48px">
        What creators are saying
      </h2>

      <div class="nm-testi-grid">
        <div class="nm-testi-card">
          <div class="nm-testi-stars">&#x2605;&#x2605;&#x2605;&#x2605;&#x2605;</div>
          <p>&#x201C;NovaMorph replaced my entire editing workflow. Generated 30 Reels in one afternoon &mdash; insane.&#x201D;</p>
          <div class="nm-testi-author">
            <div class="nm-testi-av" style="background:#8B5CF6">S</div>
            <div>
              <div class="nm-testi-name">Sarah Chen</div>
              <div class="nm-testi-role">Content Creator &bull; San Francisco</div>
            </div>
          </div>
        </div>
        <div class="nm-testi-card nm-testi-featured">
          <div class="nm-testi-stars">&#x2605;&#x2605;&#x2605;&#x2605;&#x2605;</div>
          <p>&#x201C;The Parallel Render Engine is the real deal. 50-second videos with zero crashes. Nothing else comes close.&#x201D;</p>
          <div class="nm-testi-author">
            <div class="nm-testi-av" style="background:#6366F1">M</div>
            <div>
              <div class="nm-testi-name">Marcus Williams</div>
              <div class="nm-testi-role">YouTube Creator &bull; London</div>
            </div>
          </div>
        </div>
        <div class="nm-testi-card">
          <div class="nm-testi-stars">&#x2605;&#x2605;&#x2605;&#x2605;&#x2605;</div>
          <p>&#x201C;Auto-generate product videos for my entire catalog. My ads CTR went up 340% in the first month.&#x201D;</p>
          <div class="nm-testi-author">
            <div class="nm-testi-av" style="background:#F59E0B">A</div>
            <div>
              <div class="nm-testi-name">Aisha Patel</div>
              <div class="nm-testi-role">D2C Brand Founder &bull; Dubai</div>
            </div>
          </div>
        </div>
      </div>

      <div class="nm-logo-strip">
        <p>Trusted by teams at</p>
        <div class="nm-logo-row">
          <span>Netflix</span>
          <span>Shopify</span>
          <span>HubSpot</span>
          <span>Adobe</span>
          <span>Figma</span>
          <span>Notion</span>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Workflow section

function workflowSection() {
  return `
    <section class="workflow-section">
      <div class="section-heading">
        <div>
          <span class="section-eyebrow">Production workflow</span>
          <h2>From idea to export without context switching</h2>
        </div>
        <button class="btn btn-outline" id="workflow-open">
          Open Studio
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </div>
      <div class="workflow-grid">
        ${WORKFLOW_CARDS.map((card, i) => `
          <button class="workflow-card glass" data-workflow="${i}">
            <div class="workflow-card-top">
              <span class="workflow-icon">${workflowIcon(card.icon)}</span>
              <span class="workflow-metric">${card.metric}</span>
            </div>
            <span class="workflow-label">${card.label}</span>
            <h3>${card.title}</h3>
            <p>${card.desc}</p>
          </button>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Dashboard section

function dashboardSection() {
  return `
    <section class="dashboard-strip glass">
      <div class="dashboard-copy">
        <span class="section-eyebrow">Realtime dashboard</span>
        <h2>Monitor model load, credits and render lanes as you create.</h2>
      </div>
      <div class="dashboard-metrics">
        <div class="dash-meter">
          <span>Credits</span>
          <strong>2</strong>
          <div class="dash-ring" style="--pct:67%"></div>
        </div>
        <div class="dash-meter">
          <span>Queue</span>
          <strong>05</strong>
          <div class="dash-ring indigo" style="--pct:56%"></div>
        </div>
        <div class="dash-activity">
          <div class="activity-spark"></div>
          <div>
            <strong>Render lanes active</strong>
            <span>Anti-Burst stitching ready</span>
          </div>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Filter tabs

function filterTabs() {
  const TABS = [
    { key: 'ALL',   label: 'All' },
    { key: 'VIDEO', label: '🎬 Video' },
    { key: 'IMAGE', label: '🖼️ Image' },
    { key: 'AUDIO', label: '🎙️ Audio' },
    { key: 'AUTO',  label: '🤖 Auto' },
    { key: 'NEW',   label: '✨ New' },
  ];
  return `
    <div class="nm-filter-tabs" id="nm-filter-tabs">
      <div class="nm-filter-pill-bg" id="nm-filter-pill" aria-hidden="true"></div>
      ${TABS.map(tab => `
        <button class="nm-filter-tab${tab.key === activeFilter ? ' active' : ''}" data-filter="${tab.key}">
          ${tab.label}
        </button>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------- Individual card (DOM-based for proper video isolation)

function renderCard(tool, index) {
    const card = document.createElement('div');
    card.className = 'nm-tool-card nm-glow';
    card.style.animationDelay = `${index * 0.05}s`;

    let active = false;
    let ready = false;
    let failed = false;
    
    const noHover = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches;
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    card.innerHTML = `
        <img class="nm-tool-img" src="${tool.image}" alt="${tool.title}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
        ${tool.previewVideo ? `<video class="nm-tool-video" muted loop playsinline preload="none"></video>` : ''}
        <div class="nm-tool-shimmer" style="display: none;"></div>
        <div class="nm-tool-overlay">
            ${tool.badge ? `<span class="nm-tool-flag ${tool.badge.toLowerCase()}">${tool.badge}</span>` : ''}
            <span class="nm-tool-cat">${tool.category}</span>
            <h3 class="nm-tool-title">${tool.title}</h3>
            <p class="nm-tool-sub">${tool.subtitle}</p>
            <span class="nm-tool-credits">${tool.credits} cr</span>
            <button class="nm-try-now-btn" tabindex="-1" type="button">Try Now</button>
        </div>
    `;

    const video = card.querySelector('.nm-tool-video');
    const shimmer = card.querySelector('.nm-tool-shimmer');

    if (video) {
        const enter = () => {
            if (noHover || reduce || !tool.previewVideo || failed) return;
            active = true;
            if (!video.src) {
                video.src = tool.previewVideo;
                shimmer.style.display = 'block';
            }
            video.play().catch(() => {
                failed = true;
                shimmer.style.display = 'none';
            });
        };

        const leave = () => {
            active = false;
            video.pause();
            video.currentTime = 0;
            video.classList.remove('show');
            shimmer.style.display = 'none';
        };

        video.onloadeddata = () => {
            ready = true;
            if (active) {
                video.classList.add('show');
            }
            shimmer.style.display = 'none';
        };

        video.onerror = () => {
            failed = true;
            shimmer.style.display = 'none';
        };

        card.addEventListener('mouseenter', enter);
        card.addEventListener('mouseleave', leave);
    }
    
    card.addEventListener('click', () => openTool(tool.id));

    const tryBtn = card.querySelector('.nm-try-now-btn');
    if (tryBtn) {
      tryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTool(tool.id);
      });
    }

    return card;
}

// ---------------------------------------------------------------- Category horizontal-scroll section

function buildCategorySection(emoji, label, tools) {
  const section = document.createElement('section');
  section.className = 'nm-category-section';
  section.innerHTML = `
    <div class="nm-cat-header">
      <h2>${emoji} ${label}</h2>
      <button class="nm-see-all" type="button" data-category="${label}">See all &#x2192;</button>
    </div>
    <div class="nm-h-scroll" id="scroll-${label.replace(/\s+/g,'-').toLowerCase()}"></div>`;

  const scroll = section.querySelector('.nm-h-scroll');
  tools.forEach((tool, i) => scroll.appendChild(renderCard(tool, i)));
  return section;
}

// ---------------------------------------------------------------- Tool grid (for filter view)

function buildFilterGrid(tools) {
  const grid = document.createElement('div');
  grid.className = 'nm-tool-grid';
  tools.forEach((tool, i) => grid.appendChild(renderCard(tool, i)));
  return grid;
}

// ---------------------------------------------------------------- Full page builder

// ---------------------------------------------------------------- Video Wall

function videoWall() {
  return `
    <section class="nm-wall-section" aria-label="AI video examples">
      <div class="nm-wall-header">
        <p class="nm-eyebrow">MADE WITH NOVAMORPH</p>
        <h2 class="nm-section-title">Real AI videos, <span class="nm-hero-gradient">generated live</span></h2>
        <p class="nm-wall-sub">Every video below was created in under 60 seconds. No editing skills needed.</p>
      </div>
      <div class="nm-wall" id="nm-wall" aria-label="Video wall gallery"></div>
    </section>`;
}

function buildVideoWall(container) {
  const wall = container.querySelector('#nm-wall');
  if (!wall) return;

  const COLS = window.innerWidth <= 700 ? 2 : 4;
  const cols = Array.from({ length: COLS }, () => []);
  WALL_ITEMS.forEach((item, i) => cols[i % COLS].push(item));

  wall.innerHTML = cols.map(items => {
    const cards = items.map(v => `
      <div class="nm-vw-card">
        <img class="nm-vw-poster" src="${v.poster || ''}" alt="" loading="lazy"
             onerror="this.removeAttribute('src')">
        <video class="nm-vw-video" data-src="${v.src}"
               muted loop playsinline preload="none"></video>
        <div class="nm-vw-ov">
          <span class="nm-vw-model">${v.model || ''}</span>
          <div>
            <span class="nm-vw-tool">${v.tool || ''}</span>
            <p class="nm-vw-prompt">${v.prompt || ''}</p>
          </div>
        </div>
      </div>`).join('');
    return `<div class="nm-vw-col"><div class="nm-vw-track">${cards}${cards}</div></div>`;
  }).join('');

  // Per-tile IO: lazy-load src + play only when tile enters the wall's visible band
  const tileIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const video = en.target.querySelector('.nm-vw-video');
      if (!video) return;
      if (en.isIntersecting) {
        if (!video.src && video.dataset.src) video.src = video.dataset.src;
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, { root: wall, rootMargin: '120px 0px', threshold: 0.15 });

  wall.querySelectorAll('.nm-vw-card').forEach(c => tileIO.observe(c));

  // Video fades in only once it's actually rendering frames — poster stays beneath
  wall.querySelectorAll('.nm-vw-video').forEach(v => {
    v.addEventListener('playing', () => v.classList.add('playing'));
    v.addEventListener('error',   () => v.classList.remove('playing'));
  });

  // Pause everything when wall scrolls off the page (CPU/battery)
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) wall.querySelectorAll('.nm-vw-video').forEach(v => v.pause());
  }, { threshold: 0 }).observe(wall);
}

// ---------------------------------------------------------------- Page assembly

function buildPage(container) {
  container.innerHTML = ''; // Clear previous content
  container.appendChild(hero()); // Append hero element

  const restOfThePage = document.createElement('div');
  restOfThePage.innerHTML = `
    ${marquee()}
    ${modelChipRow()}
    ${videoWall()}
    ${suiteTiles()}
    ${bentoGrid()}
    ${featuresSection()}
    ${testimonials()}
    ${featuresHighlights()}
    ${globalPlatformsSection()}
    ${workflowSection()}
    ${dashboardSection()}
    ${filterTabs()}
    <div id="nm-main-content"></div>`;
  
  while (restOfThePage.firstChild) {
    container.appendChild(restOfThePage.firstChild);
  }

  renderMainContent(container);
}

function renderMainContent(container) {
  const slot = container.querySelector('#nm-main-content');
  if (!slot) return;
  slot.innerHTML = '';

  if (activeFilter === 'ALL') {
    const videoTools  = ALL_TOOLS.filter(t => t.category === 'VIDEO');
    const imageTools  = ALL_TOOLS.filter(t => t.category === 'IMAGE');
    const audioTools  = ALL_TOOLS.filter(t => t.category === 'AUDIO');
    const autoTools   = ALL_TOOLS.filter(t => t.category === 'AUTO');
    const trendTools  = ALL_TOOLS.filter(t => t.badge === 'HOT').slice(0, 6);

    slot.appendChild(buildCategorySection('&#x1F525;', 'Trending Now', trendTools));
    slot.appendChild(buildCategorySection('&#x1F3AC;', 'Video Tools', videoTools));
    slot.appendChild(buildCategorySection('&#x1F5BC;&#xFE0F;', 'Image Tools', imageTools));
    slot.appendChild(buildCategorySection('&#x1F399;&#xFE0F;', 'Audio Tools', audioTools));
    slot.appendChild(buildCategorySection('&#x1F916;', 'Automation Tools', autoTools));
  } else if (activeFilter === 'NEW') {
    const newTools = ALL_TOOLS.filter(t => t.badge === 'NEW');
    slot.innerHTML = '<div class="nm-filter-heading"><h2>✨ New Releases</h2></div>';
    slot.appendChild(buildFilterGrid(newTools));
  } else {
    const filtered = ALL_TOOLS.filter(t => t.category === activeFilter);
    const catLabel = { VIDEO: '🎬 Video', IMAGE: '🖼️ Image', AUDIO: '🎙️ Audio', AUTO: '🤖 Automation' };
    slot.innerHTML = `<div class="nm-filter-heading"><h2>${catLabel[activeFilter] ?? activeFilter}</h2></div>`;
    slot.appendChild(buildFilterGrid(filtered));
  }

  animate(
    slot.querySelectorAll('.nm-category-section, .nm-tool-grid'),
    { opacity: [0, 1], y: [14, 0] },
    { delay: stagger(0.06), duration: 0.38, easing: [0.16, 1, 0.3, 1] }
  );
}

// ---------------------------------------------------------------- Filter event binding

function slidePill(container) {
  const pill    = container.querySelector('#nm-filter-pill');
  const active  = container.querySelector('.nm-filter-tab.active');
  const tabsEl  = container.querySelector('#nm-filter-tabs');
  if (!pill || !active || !tabsEl) return;
  const tabsRect   = tabsEl.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  pill.style.width     = activeRect.width + 'px';
  pill.style.transform = `translateX(${activeRect.left - tabsRect.left}px)`;
}

function bindFilterTabs(container) {
  requestAnimationFrame(() => slidePill(container));

  container.querySelectorAll('.nm-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.filter === activeFilter) return;
      activeFilter = btn.dataset.filter;
      container.querySelectorAll('.nm-filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      slidePill(container);
      renderMainContent(container);
    });
  });
}

// ---------------------------------------------------------------- Typewriter

function initTypewriter(container) {
  if (container._typewriterCancel) { container._typewriterCancel(); container._typewriterCancel = null; }
  const el = container.querySelector('#nm-typewriter-el');
  if (!el) return;
  const phrases = [
    'Cinematic Reels in 60 seconds 🎬',
    'Faceless YouTube channels 📺',
    'Wedding highlight videos 💒',
    'Sports highlight reels 🏆',
    '30 Reels/month on autopilot 📱',
    'Multilingual AI voiceovers 🎙️',
    'Product videos at scale 🛒',
    'Voice clones in 10 seconds 🔊',
  ];
  let pi = 0, ci = 0, deleting = false;
  let _timer = null;
  let _cancelled = false;
  function tick() {
    if (_cancelled) return;
    const phrase = phrases[pi];
    el.textContent = deleting ? phrase.slice(0, ci--) : phrase.slice(0, ci++);
    let delay = deleting ? 40 : 68;
    if (!deleting && ci > phrase.length) { delay = 1800; deleting = true; }
    else if (deleting && ci < 0) { deleting = false; ci = 0; pi = (pi + 1) % phrases.length; delay = 300; }
    _timer = setTimeout(tick, delay);
  }
  tick();
  container._typewriterCancel = () => { _cancelled = true; clearTimeout(_timer); };
}

// ---------------------------------------------------------------- Counter animation

function animateHeroCounters(container) {
  const els = container.querySelectorAll('.nm-hs-num[data-end]');
  if (!els.length) return;
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el     = e.target;
      const target = parseFloat(el.dataset.end);
      const suffix = el.dataset.suffix || '';
      const dur    = 2000;
      const t0     = performance.now();
      function frame(now) {
        const p    = Math.min((now - t0) / dur, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        const v    = target * ease;
        let disp;
        if (target >= 1000000)  disp = (v / 1000000).toFixed(1) + 'M';
        else if (target >= 1000) disp = Math.floor(v / 1000) + 'K';
        else if (target % 1 !== 0) disp = v.toFixed(1);
        else disp = Math.floor(v).toString();
        el.textContent = disp + suffix;
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      obs.unobserve(el);
    });
  }, { threshold: 0.5 });
  els.forEach(el => obs.observe(el));
}

// ---------------------------------------------------------------- Scroll reveal

function initScrollReveal(container) {
  const els = container.querySelectorAll('.nm-reveal');
  if (!els.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => {
      if (!e.isIntersecting) return;
      setTimeout(() => {
        e.target.classList.add('nm-revealed');
        obs.unobserve(e.target);
      }, i * 60);
    });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
}

// ---------------------------------------------------------------- Live activity feed

function initLiveFeed(container) {
  const textEl  = container.querySelector('#nm-live-text');
  const feedEl2 = container.querySelector('#nm-live-feed');
  if (!textEl || !feedEl2) return;
  const msgs = [
    '🎬 A creator just generated a cinematic reel',
    '📱 A creator just posted Reels on autopilot',
    '🏆 A sports highlight reel was just generated',
    '💒 A wedding highlight reel was just created',
    '🛒 A batch of product videos was just auto-generated',
    '🎙️ A voice was just cloned for narration',
    '📺 A faceless YouTube video was just published',
    '💬 WhatsApp video automation was just set up',
    '🎵 A music video was just beat-synced',
    '⚡ A 50s video was just rendered in 2.1 seconds',
  ];
  let i = 0;
  const id = setInterval(() => {
    feedEl2.style.opacity = '0';
    setTimeout(() => {
      i = (i + 1) % msgs.length;
      textEl.textContent = msgs[i];
      feedEl2.style.opacity = '1';
    }, 300);
  }, 3500);
  container._liveFeedInterval = id;
}

// ---------------------------------------------------------------- Mount

export function mountDiscovery(container) {
  if (_badgeInterval) { clearInterval(_badgeInterval); _badgeInterval = null; }
  if (container._liveFeedInterval) { clearInterval(container._liveFeedInterval); container._liveFeedInterval = null; }
  if (container._typewriterCancel) { container._typewriterCancel(); container._typewriterCancel = null; }
  feedEl = container;
  buildPage(container);
  container.classList.add('view-enter');

  bindFilterTabs(container);
  initTypewriter(container);
  animateHeroCounters(container);
  initScrollReveal(container);
  initLiveFeed(container);
  buildVideoWall(container);

  applyCreditTileData(container); // paint with whatever's cached immediately
  refreshCredits().then(() => applyCreditTileData(container));

  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#bento-start-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });

  // Feature section CTA buttons
  container.querySelector('#feat-parallel-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#feat-hindi-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#feat-autopilot-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'automation' }));
  });
  container.querySelectorAll('.nm-suite-card').forEach(card => {
    const go = () => document.dispatchEvent(new CustomEvent('nav:navigate', { detail: card.dataset.view }));
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  container.querySelector('#hero-demo')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Demo showreel', message: 'Playing the NovaMorph showcase.' },
    }));
  });

  // ── Platform BENTO cards → navigate to Automation Hub ───────────────
  container.querySelectorAll('.nm-bento-plat-card[data-platform-name]').forEach(card => {
    card.addEventListener('click', () => {
      const name = card.dataset.platformName;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: `Connect ${name}`, message: `Opening Automation Hub to connect ${name}…` },
      }));
      setTimeout(() => {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'automation' }));
      }, 600);
    });
  });

  container.querySelector('#workflow-open')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelectorAll('.workflow-card').forEach((card, i) => {
    card.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'creator', preset: WORKFLOW_CARDS[i]?.title ?? '' },
      }));
    });
  });

  container.querySelectorAll('.nm-see-all').forEach(btn => {
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: btn.dataset.category, message: 'Full catalog coming soon.' },
      }));
    });
  });

  // ── Shimmer loader overlay (shown for 350ms, then fades out) ─────────
  const shimmerEl = document.createElement('div');
  shimmerEl.className = 'nm-shimmer-overlay';
  shimmerEl.setAttribute('aria-hidden', 'true');
  shimmerEl.innerHTML = `<div class="nm-shimmer-grid">
    ${Array(6).fill('<div class="nm-shimmer-card"><div class="nm-shimmer-img"></div><div class="nm-shimmer-line"></div><div class="nm-shimmer-line nm-shimmer-line--short"></div></div>').join('')}
  </div>`;
  container.style.position = 'relative';
  container.appendChild(shimmerEl);
  setTimeout(() => {
    shimmerEl.style.transition = 'opacity 0.4s ease';
    shimmerEl.style.opacity = '0';
    shimmerEl.addEventListener('transitionend', () => shimmerEl.remove(), { once: true });
  }, 350);

  // Entrance animations — kinetic hero (GSAP timeline if available, else WAAPI fallback)
  initHeroTimeline(container);
  initMagneticGenerate(container);

  animate(
    container.querySelectorAll('.nm-feature-row'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.1, { startDelay: 0.05 }), duration: 0.45, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-testi-card'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.08, { startDelay: 0.05 }), duration: 0.38, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-featstrip-card'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.06, { startDelay: 0.1 }), duration: 0.38, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.workflow-card, .dashboard-strip'),
    { opacity: [0, 1], y: [18, 0] },
    { delay: stagger(0.08, { startDelay: 0.1 }), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
  );

  // ── Cursor spotlight in hero (desktop only) ──────────────────────────
  const hero = container.querySelector('#nm-hero');
  const spotlight = container.querySelector('#nm-spotlight');
  if (hero && spotlight && !('ontouchstart' in window)) {
    hero.addEventListener('mousemove', e => {
      const rect = hero.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      spotlight.style.left = x + 'px';
      spotlight.style.top  = y + 'px';
    });
    hero.addEventListener('mouseleave', () => { spotlight.style.opacity = '0'; });
    hero.addEventListener('mouseenter', () => { spotlight.style.opacity = '1'; });
  }

  // ── Scroll reveal (IntersectionObserver) ─────────────────────────────
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('nm-revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  container.querySelectorAll('.nm-reveal, .nm-featstrip-card, .nm-bento-plat-card, .workflow-card, .nm-testi-card').forEach(el => {
    el.classList.add('nm-reveal');
    revealObserver.observe(el);
  });

  // ── Count-up numbers ──────────────────────────────────────────────────
  function countUp(el) {
    const end    = parseFloat(el.dataset.end) || 0;
    const suffix = el.dataset.suffix || '';
    const dur    = 1400;
    const start  = performance.now();
    const step = (now) => {
      const pct = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - pct, 3);
      const val = end < 10 ? Math.round(eased * end) : Math.round(eased * end);
      el.textContent = val + suffix;
      if (pct < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const statsObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('[data-end]').forEach(countUp);
        statsObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });
  const statsEl = container.querySelector('#nm-gp-stats');
  if (statsEl) statsObserver.observe(statsEl);

  // ── Hero stat strip count-up ──────────────────────────────────────────
  const heroStats = container.querySelector('#nm-hero-stats');
  if (heroStats) {
    const hsObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.querySelectorAll('.nm-hs-num[data-end]').forEach(el => {
            const end    = parseFloat(el.dataset.end) || 0;
            const suffix = el.dataset.suffix || '';
            const dur    = 1200;
            const t0     = performance.now();
            const step   = (now) => {
              const pct   = Math.min((now - t0) / dur, 1);
              const eased = 1 - Math.pow(1 - pct, 3);
              const val   = end < 10 ? (eased * end).toFixed(1) : Math.round(eased * end);
              el.textContent = val + suffix;
              if (pct < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
          hsObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    hsObserver.observe(heroStats);
  }

  // ── Hero mockup glass tilt (desktop only, 6deg max) ──────────────────
  const mockupMain = container.querySelector('#nm-mockup-main');
  if (mockupMain && !('ontouchstart' in window)) {
    mockupMain.addEventListener('mousemove', e => {
      const rect = mockupMain.getBoundingClientRect();
      const dx   = (e.clientX - (rect.left + rect.width  / 2)) / (rect.width  / 2);
      const dy   = (e.clientY - (rect.top  + rect.height / 2)) / (rect.height / 2);
      mockupMain.style.transform  = `perspective(800px) rotateX(${-dy * 6}deg) rotateY(${dx * 6}deg)`;
      mockupMain.style.transition = 'transform 0.06s linear';
    });
    mockupMain.addEventListener('mouseleave', () => {
      mockupMain.style.transform  = '';
      mockupMain.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)';
    });
  }

  // ── 3D card tilt (desktop only) ───────────────────────────────────────
  if (!('ontouchstart' in window)) {
    function addTilt(card) {
      card.addEventListener('mousemove', e => {
        const rect = card.getBoundingClientRect();
        const cx   = rect.left + rect.width / 2;
        const cy   = rect.top  + rect.height / 2;
        const dx   = (e.clientX - cx) / (rect.width / 2);
        const dy   = (e.clientY - cy) / (rect.height / 2);
        card.style.transform = `perspective(600px) rotateX(${-dy * 8}deg) rotateY(${dx * 8}deg) translateY(-6px)`;
        card.style.transition = 'transform 0.05s linear';
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
        card.style.transition = 'transform 0.45s cubic-bezier(0.16,1,0.3,1)';
      });
    }
    container.querySelectorAll('.nm-card, .nm-bento-plat-card, .nm-featstrip-card, .nm-suite-card').forEach(addTilt);
    // Re-run tilt binding after filter changes (delegated on slot)
    const slot = container.querySelector('#nm-main-content');
    if (slot) {
      new MutationObserver(() => {
        slot.querySelectorAll('.nm-card').forEach(addTilt);
      }).observe(slot, { childList: true, subtree: true });
    }
  }

  // ── Badge shine sweep every 4s ────────────────────────────────────────
  _badgeInterval = setInterval(() => {
    container.querySelectorAll('.nm-badge-pill').forEach(b => {
      b.classList.remove('nm-badge-shine');
      void b.offsetWidth;
      b.classList.add('nm-badge-shine');
    });
  }, 4000);
}
