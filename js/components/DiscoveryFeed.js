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

const FALLBACK_IMG = 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress';

const ALL_TOOLS = [
  /* ──── VIDEO ──── */
  {
    id: 'news-studio',
    title: 'AI News Studio VFX',
    subtitle: 'Broadcast-quality news intros',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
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
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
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
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    credits: 15,
    preset: 'Cinematic Reel',
  },
  {
    id: 'reels-factory',
    title: 'Reels Factory',
    subtitle: '30 ready Reels per month',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5935791/pexels-photo-5935791.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    credits: 10,
    preset: 'Social Content',
  },
  {
    id: 'ai-dubbing',
    title: 'AI Dubbing Studio',
    subtitle: 'Hindi, Tamil, Telugu dubbing',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3062541/pexels-photo-3062541.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    credits: 8,
    preset: 'AI Dubbing',
  },
  {
    id: 'music-video',
    title: 'Music Video Sync',
    subtitle: 'Beat-matched visuals',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/1540406/pexels-photo-1540406.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    credits: 15,
    preset: 'Music Video',
  },
  {
    id: 'wedding-video',
    title: 'Wedding Video AI',
    subtitle: 'Cinematic wedding highlights',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1024993/pexels-photo-1024993.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    credits: 20,
    preset: 'Wedding Cinematic',
  },
  {
    id: 'cricket-highlights',
    title: 'Cricket Highlights AI',
    subtitle: 'Hindi commentary reels',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3718490/pexels-photo-3718490.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4',
    credits: 10,
    preset: 'Sports Highlight',
  },
  {
    id: 'faceless-youtube',
    title: 'Faceless YouTube Builder',
    subtitle: 'Script to full video in 10 min',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4',
    credits: 25,
    preset: 'Faceless YouTube',
  },
  {
    id: 'influencer-creator',
    title: 'AI Influencer Creator',
    subtitle: 'Build your AI persona',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/5935791/pexels-photo-5935791.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    credits: 15,
    preset: 'AI Influencer',
  },
  {
    id: 'bg-changer',
    title: 'Video Background Changer',
    subtitle: 'One-click background swap',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3109807/pexels-photo-3109807.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    credits: 5,
    preset: 'Background Swap',
  },
  /* ──── IMAGE ──── */
  {
    id: 'gpt-image',
    title: 'GPT Image 2.0',
    subtitle: 'Hyper-realistic AI imagery',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/8386440/pexels-photo-8386440.jpeg?w=600&auto=compress',
    video: null,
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
    video: null,
    credits: 2,
    preset: 'Character',
  },
  {
    id: 'brand-kit',
    title: 'Brand Kit AI',
    subtitle: 'Logo, colors, fonts, templates',
    category: 'IMAGE',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/196644/pexels-photo-196644.jpeg?w=600&auto=compress',
    video: null,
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
    video: null,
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
    video: null,
    credits: 3,
    preset: 'Voice Clone',
  },
  {
    id: 'hindi-voice',
    title: 'Hindi AI Voice',
    subtitle: '10+ Indian language voices',
    category: 'AUDIO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3756766/pexels-photo-3756766.jpeg?w=600&auto=compress',
    video: null,
    credits: 2,
    preset: 'Hindi Voice',
  },
  /* ──── AUTO ──── */
  {
    id: 'whatsapp-bot',
    title: 'WhatsApp Video Bot',
    subtitle: 'Auto video replies on WhatsApp',
    category: 'AUTO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5632399/pexels-photo-5632399.jpeg?w=600&auto=compress',
    video: null,
    credits: 10,
    preset: 'WhatsApp Bot',
  },
  {
    id: 'reels-autopilot',
    title: 'Reels Autopilot',
    subtitle: 'Auto-post daily Reels',
    category: 'AUTO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3178818/pexels-photo-3178818.jpeg?w=600&auto=compress',
    video: null,
    credits: 15,
    preset: 'Reels Autopilot',
  },
  {
    id: 'ecommerce-video',
    title: 'E-Commerce Video Gen',
    subtitle: 'Auto product videos for Meesho/Amazon',
    category: 'AUTO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5632402/pexels-photo-5632402.jpeg?w=600&auto=compress',
    video: null,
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

let feedEl       = null;
let activeFilter = 'ALL';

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

// ---------------------------------------------------------------- Hero

function hero() {
  return `
    <section class="nm-hero">
      <div class="nm-hero-grid" aria-hidden="true"></div>
      <div class="nm-orb nm-orb-1" aria-hidden="true"></div>
      <div class="nm-orb nm-orb-2" aria-hidden="true"></div>

      <div class="nm-hero-content">
        <div class="nm-hero-pill">&#x1F1EE;&#x1F1F3; India's #1 AI Video Platform</div>

        <h1 class="nm-hero-title">
          Create. Generate.<br/>
          <span class="nm-hero-highlight">Dominate.</span>
        </h1>

        <p class="nm-hero-sub">
          50+ AI models for video, image &amp; audio.<br/>
          Trusted by 10,000+ Indian creators &amp; brands.
        </p>

        <div class="nm-hero-cta">
          <button class="nm-cta-primary" id="hero-start" type="button">
            &#x1F680; Start Free &mdash; No Card Needed
          </button>
          <button class="nm-cta-secondary" id="hero-demo" type="button">
            &#x25B6; Watch 60s Demo
          </button>
        </div>

        <div class="nm-trust-row">
          <span>&#x2713; Free 200 credits daily</span>
          <span>&#x2713; UPI &amp; Card accepted</span>
          <span>&#x2713; Hindi + English UI</span>
          <span>&#x2713; No watermark on Pro</span>
        </div>
      </div>

      <div class="nm-hero-showcase" aria-hidden="true">
        <div class="nm-showcase-card nm-sc-main">
          <video autoplay muted loop playsinline preload="none"
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4">
          </video>
          <div class="nm-sc-label">AI Cinematic Reel</div>
        </div>
        <div class="nm-showcase-card nm-sc-sm1">
          <video autoplay muted loop playsinline preload="none"
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4">
          </video>
          <div class="nm-sc-label">News Studio VFX</div>
        </div>
        <div class="nm-showcase-card nm-sc-sm2">
          <video autoplay muted loop playsinline preload="none"
            src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4">
          </video>
          <div class="nm-sc-label">Talking Head AI</div>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Marquee strip

function marquee() {
  const ROW1 = [
    'AI News Studio', 'Talking Head', 'Motion Control', 'Music Video', 'Reels Factory',
    'AI Dubbing', 'Wedding Video AI', 'Brand Kit AI', 'WhatsApp Bot', 'Cricket Highlights',
    'Voice Clone', 'Faceless YouTube',
  ];
  const ROW2 = [
    { text: 'Hindi AI',        accent: true  },
    { text: 'UPI Payments',    accent: false },
    { text: 'Reels Autopilot', accent: true  },
    { text: '&#x20B9;199/mo',  accent: false },
    { text: 'WhatsApp Export', accent: true  },
    { text: 'Cricket Updates', accent: false },
    { text: 'Desi Content',    accent: true  },
    { text: 'Faceless YouTube',accent: false },
    { text: 'Parallel Render', accent: true  },
    { text: 'Smart-Seam',      accent: false },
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

// ---------------------------------------------------------------- India features section

function indiaSection() {
  const CARDS = [
    { icon: '&#x1F3A4;', title: 'Hindi AI Voice',    desc: 'Generate content in Hindi, Tamil, Bengali &amp; 10 more Indian languages' },
    { icon: '&#x1F4B3;', title: 'UPI Payments',      desc: 'Pay with UPI, PhonePe, GPay or any Indian payment method' },
    { icon: '&#x1F4F1;', title: 'WhatsApp Export',   desc: 'Export your videos directly to WhatsApp Status or Business' },
    { icon: '&#x1F4FA;', title: 'Reels Autopilot',   desc: 'Auto-generate &amp; post daily Reels to Instagram without lifting a finger' },
    { icon: '&#x1F4F0;', title: 'Hindi News Anchor', desc: 'AI news anchor presenting breaking news in Hindi automatically' },
    { icon: '&#x1F4B0;', title: '&#x20B9;199/mo Only', desc: 'World-class AI tools at Indian prices — 10x cheaper than global alternatives' },
  ];

  return `
    <section class="nm-india-section">
      <div class="nm-india-badge">&#x1F1EE;&#x1F1F3; Built for India</div>
      <h2>Features made for Indian creators</h2>
      <div class="nm-india-grid">
        ${CARDS.map(c => `
          <div class="nm-india-card">
            <div class="nm-india-icon">${c.icon}</div>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
          </div>`).join('')}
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
          <strong>145</strong>
          <div class="dash-ring" style="--pct:72%"></div>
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
      ${TABS.map(tab => `
        <button class="nm-filter-tab${tab.key === activeFilter ? ' active' : ''}" data-filter="${tab.key}">
          ${tab.label}
        </button>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------- Individual card (DOM-based for proper video isolation)

function renderCard(tool, index) {
  const card = document.createElement('div');
  card.className = 'nm-card';
  card.dataset.category = tool.category;
  card.dataset.isNew = tool.badge === 'NEW' ? 'true' : 'false';
  card.style.animationDelay = `${index * 0.05}s`;

  card.innerHTML = `
    <div class="nm-card-media">
      <img
        class="nm-card-img"
        src="${tool.image}"
        alt="${tool.title}"
        loading="lazy"
        onerror="this.src='${FALLBACK_IMG}'"
      />
      ${tool.video ? `
        <video
          class="nm-card-video"
          src="${tool.video}"
          muted loop playsinline
          preload="none"
        ></video>` : ''}
      <div class="nm-card-overlay"></div>
    </div>

    <div class="nm-card-badges">
      ${tool.badge ? `<span class="nm-badge-pill ${tool.badge === 'NEW' ? 'badge-new' : 'badge-hot'}">${tool.badge}</span>` : '<span></span>'}
      <span class="nm-badge-cat">${tool.category}</span>
    </div>

    <div class="nm-card-body">
      <h3 class="nm-card-title">${tool.title}</h3>
      <p class="nm-card-sub">${tool.subtitle}</p>
      <div class="nm-card-footer">
        <span class="nm-card-credits">${tool.credits} cr</span>
        <button class="nm-try-btn" type="button">&#x25B6; Try Now</button>
      </div>
    </div>
  `;

  // Isolated video — scoped to THIS card only
  const video = card.querySelector('.nm-card-video');
  const img   = card.querySelector('.nm-card-img');

  if (video) {
    card.addEventListener('mouseenter', () => {
      video.play().catch(() => {});
      video.style.opacity = '1';
      img.style.opacity   = '0';
    });
    card.addEventListener('mouseleave', () => {
      video.pause();
      video.currentTime   = 0;
      video.style.opacity = '0';
      img.style.opacity   = '1';
    });
  }

  card.addEventListener('click', () => openTool(tool.id));
  card.querySelector('.nm-try-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    openTool(tool.id);
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: tool.title, message: `Loading ${tool.title}…` },
    }));
  });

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

function buildPage(container) {
  container.innerHTML = `
    ${hero()}
    ${marquee()}
    ${indiaSection()}
    ${workflowSection()}
    ${dashboardSection()}
    ${filterTabs()}
    <div id="nm-main-content"></div>`;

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

function bindFilterTabs(container) {
  container.querySelectorAll('.nm-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.filter === activeFilter) return;
      activeFilter = btn.dataset.filter;
      container.querySelectorAll('.nm-filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderMainContent(container);
    });
  });
}

// ---------------------------------------------------------------- Mount

export function mountDiscovery(container) {
  feedEl = container;
  buildPage(container);
  container.classList.add('view-enter');

  bindFilterTabs(container);

  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#hero-demo')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Demo showreel', message: 'Playing the NovaMorph showcase.' },
    }));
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

  // Entrance animations
  const heroContent = container.querySelector('.nm-hero-content');
  if (heroContent) {
    animate(
      heroContent.querySelectorAll('.nm-hero-pill, .nm-hero-title, .nm-hero-sub, .nm-hero-cta, .nm-trust-row'),
      { opacity: [0, 1], y: [18, 0] },
      { delay: stagger(0.08), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
    );
  }

  animate(
    container.querySelectorAll('.nm-showcase-card'),
    { opacity: [0, 1], x: [32, 0] },
    { delay: stagger(0.1, { startDelay: 0.2 }), duration: 0.55, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-india-card'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.06, { startDelay: 0.1 }), duration: 0.38, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.workflow-card, .dashboard-strip'),
    { opacity: [0, 1], y: [18, 0] },
    { delay: stagger(0.08, { startDelay: 0.1 }), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
  );
}
