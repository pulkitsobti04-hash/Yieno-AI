// js/components/DiscoveryFeed.js
import { animate, stagger } from '../motion.js';
import { t } from '../services/i18n.js';

const TOOLS = [
  {
    id: 1,
    title: 'AI News Studio VFX',
    subtitle: 'Broadcast-quality news intros',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  },
  {
    id: 2,
    title: 'Talking Head Generator',
    subtitle: 'Lip-synced AI presenter',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
  },
  {
    id: 3,
    title: 'Motion Control Pro',
    subtitle: 'Camera motion & VFX',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  },
  {
    id: 4,
    title: 'AI Influencer Creator',
    subtitle: 'Build your AI persona',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/5935791/pexels-photo-5935791.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  },
  {
    id: 5,
    title: 'Smart Shot: Cinematic Reels',
    subtitle: 'AI-directed cinematic cuts',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3062541/pexels-photo-3062541.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
  },
  {
    id: 6,
    title: 'Music Video Sync',
    subtitle: 'Beat-matched visuals',
    category: 'AUDIO',
    badge: null,
    image: 'https://images.pexels.com/photos/1540406/pexels-photo-1540406.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  },
  {
    id: 7,
    title: '3D World Generator',
    subtitle: 'Immersive 3D environments',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  },
  {
    id: 8,
    title: 'GPT Image 2.0',
    subtitle: 'Hyper-realistic AI imagery',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/8386440/pexels-photo-8386440.jpeg?w=600&auto=compress',
    video: null,
  },
  {
    id: 9,
    title: 'Character Builder',
    subtitle: 'Consistent AI characters',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/6153354/pexels-photo-6153354.jpeg?w=600&auto=compress',
    video: null,
  },
  {
    id: 10,
    title: 'Video Background Changer',
    subtitle: 'One-click background swap',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3109807/pexels-photo-3109807.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4',
  },
  {
    id: 11,
    title: 'Voice Clone Studio',
    subtitle: 'Clone any voice with AI',
    category: 'AUDIO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3783471/pexels-photo-3783471.jpeg?w=600&auto=compress',
    video: null,
  },
  {
    id: 12,
    title: 'LipSync Pro',
    subtitle: 'Perfect lip sync every time',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3756766/pexels-photo-3756766.jpeg?w=600&auto=compress',
    video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4',
  },
];

const MARQUEE_TAGS = [
  'AI News Studio', 'Talking Head', 'Motion Control', 'Music Video', 'Character Builder',
  '3D World', 'GPT Image 2.0', 'Voice Clone', 'Green Screen', 'Beat Matcher',
  'LipSync Pro', 'Neural Rendering',
];

const HERO_STATS = [
  { value: '50+', label: 'AI media tools', tone: 'accent' },
  { value: '4K', label: 'HDR export path', tone: 'indigo' },
  { value: '5x', label: 'parallel render lanes', tone: 'amber' },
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

const SPOTLIGHT_STEPS = [
  { name: 'Scene Graph', value: 'Mapped', progress: 92 },
  { name: 'Voice Sync', value: 'Clean', progress: 78 },
  { name: 'Render Queue', value: 'Live', progress: 64 },
];

const FILTERS = ['All', 'Video', 'Image', 'Audio', 'NEW'];
const FALLBACK_IMG = 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress';

let activeFilter = 'All';
let feedEl = null;

function openTool(id) {
  const tool = TOOLS.find(tool => tool.id === Number(id));
  document.dispatchEvent(new CustomEvent('nav:navigate', {
    detail: { view: 'creator', preset: tool?.title ?? '' },
  }));
}

window.handleTryNow = openTool;

function workflowIcon(name) {
  const icons = {
    script: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>',
    spark: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 19l1.9-6.4 6.1-1.9-6.1-1.9z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/></svg>',
    rocket: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.1.9-1.5 3-1.5 3s2.1-.4 3-1.5c.5-.6.5-1.4 0-2s-1.2-.5-1.5-.5z"/><path d="M9 15 4 10l9-7 4 4-8 8z"/><path d="m15 9 4 4"/><path d="M9 15v4h4l7-9-4-4-7 9z"/></svg>',
  };
  return icons[name] ?? icons.spark;
}

function hero() {
  return `
    <section class="discovery-showreel">
      <video class="showreel-video"
        src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
        autoplay muted loop playsinline preload="metadata"></video>
      <div class="showreel-shade"></div>
      <div class="showreel-grid" aria-hidden="true"></div>
      <div class="showreel-content">
        <div class="showreel-kicker"><span class="live-dot"></span>Neural media command center</div>
        <h1 class="showreel-title"><span class="hero-word">${t('hero.title.1')}</span> <span class="hero-word">${t('hero.title.2')}</span> <span class="hero-word">${t('hero.title.3')}</span></h1>
        <p class="showreel-sub">${t('hero.sub')}</p>
        <div class="showreel-actions">
          <button class="btn btn-primary btn-lg btn-glow" id="hero-start">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            ${t('hero.start')}
          </button>
          <button class="btn btn-outline btn-lg" id="hero-demo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            ${t('hero.demo')}
          </button>
        </div>
        <div class="hero-stat-row">
          ${HERO_STATS.map(s => `
            <div class="hero-stat ${s.tone}">
              <span class="hero-stat-value">${s.value}</span>
              <span class="hero-stat-label">${s.label}</span>
            </div>`).join('')}
        </div>
      </div>
      <div class="showreel-console glass">
        <div class="console-topline">
          <span>NovaMorph Run</span>
          <span class="console-pill">Live Preview</span>
        </div>
        <div class="console-preview">
          <div class="console-play">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
          <img src="${TOOLS[0].image}" alt="AI video preview" />
        </div>
        <div class="console-bars">
          ${SPOTLIGHT_STEPS.map(step => `
            <div class="console-bar-row">
              <div class="console-bar-meta">
                <span>${step.name}</span>
                <strong>${step.value}</strong>
              </div>
              <div class="console-bar"><span style="--bar:${step.progress}%"></span></div>
            </div>`).join('')}
        </div>
      </div>
    </section>`;
}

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

function filterTabs() {
  return `<div class="filter-tabs-row" id="filter-tabs">
    ${FILTERS.map(f => `<button class="filter-tab${f === activeFilter ? ' active' : ''}" data-filter="${f}">${t('filter.' + f.toLowerCase())}</button>`).join('')}
  </div>`;
}

function marquee() {
  const doubled = [...MARQUEE_TAGS, ...MARQUEE_TAGS];
  const doubled2 = [...MARQUEE_TAGS.slice().reverse(), ...MARQUEE_TAGS.slice().reverse()];
  return `
    <div class="marquee-section" aria-hidden="true">
      <div class="marquee-wrap">
        <div class="marquee-track">${doubled.map((tag, i) => `<span class="marquee-tag${i % 2 ? ' alt' : ''}">${tag}</span>`).join('')}</div>
      </div>
      <div class="marquee-wrap">
        <div class="marquee-track reverse">${doubled2.map((tag, i) => `<span class="marquee-tag${i % 2 ? ' alt' : ''}">${tag}</span>`).join('')}</div>
      </div>
    </div>`;
}

function buildPage() {
  return `
    ${hero()}
    ${workflowSection()}
    ${dashboardSection()}
    ${filterTabs()}
    ${marquee()}
    <div class="discovery-grid" id="discovery-grid"></div>`;
}

function renderCard(tool, index) {
  const card = document.createElement('div');
  card.className = 'tool-card';
  card.style.animationDelay = `${index * 0.06}s`;
  card.dataset.toolId = String(tool.id);
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `Try ${tool.title}`);

  card.innerHTML = `
    <div class="card-media">
      <img
        class="card-img"
        src="${tool.image}"
        alt="${tool.title}"
        loading="lazy"
        onerror="this.src='${FALLBACK_IMG}'"
      />
      ${tool.video ? `
        <video
          class="card-video"
          src="${tool.video}"
          muted
          loop
          playsinline
          preload="none"
        ></video>` : ''}
      <div class="card-overlay"></div>
    </div>
    <div class="card-top-badges">
      ${tool.badge ? `<span class="badge-new">${tool.badge}</span>` : ''}
      <span class="badge-category">${tool.category}</span>
    </div>
    <div class="card-bottom">
      <h3 class="card-title">${tool.title}</h3>
      <p class="card-subtitle">${tool.subtitle}</p>
      <button class="try-now-btn" type="button">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        Try Now
      </button>
    </div>`;

  const video = card.querySelector('.card-video');
  const img = card.querySelector('.card-img');
  const button = card.querySelector('.try-now-btn');

  const playPreview = () => {
    if (!video || !img) return;
    video.play().catch(() => {});
    video.style.opacity = '1';
    img.style.opacity = '0';
  };

  const stopPreview = () => {
    if (!video || !img) return;
    video.pause();
    video.currentTime = 0;
    video.style.opacity = '0';
    img.style.opacity = '1';
  };

  card.addEventListener('click', () => openTool(tool.id));
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openTool(tool.id);
    }
  });
  button?.addEventListener('click', (event) => {
    event.stopPropagation();
    openTool(tool.id);
  });
  card.addEventListener('mouseenter', playPreview);
  card.addEventListener('mouseleave', stopPreview);
  card.addEventListener('focusin', playPreview);
  card.addEventListener('focusout', stopPreview);

  return card;
}

function showSkeletons() {
  const grid = document.getElementById('discovery-grid');
  if (!grid) return;
  grid.innerHTML = '';
  const heights = ['280px','340px','300px','320px','360px','290px','310px','350px','280px','330px','300px','340px'];
  heights.forEach(h => {
    const s = document.createElement('div');
    s.className = 'skeleton-card';
    s.style.height = h;
    grid.appendChild(s);
  });
}

function renderFeed(tools) {
  showSkeletons();
  setTimeout(() => {
    const grid = document.getElementById('discovery-grid');
    if (!grid) return;
    grid.style.opacity = '0';
    grid.style.transition = '';
    grid.innerHTML = '';
    tools.forEach((tool, i) => grid.appendChild(renderCard(tool, i)));
    requestAnimationFrame(() => {
      grid.style.transition = 'opacity 0.4s ease';
      grid.style.opacity = '1';
      animate(grid.querySelectorAll('.tool-card'), { opacity: [0, 1], y: [16, 0] }, { delay: stagger(0.04), duration: 0.34, easing: [0.16, 1, 0.3, 1] });
    });
  }, 850);
}

function visibleTools() {
  if (activeFilter === 'All') return TOOLS;
  if (activeFilter === 'NEW') return TOOLS.filter(tool => tool.badge === 'NEW');
  return TOOLS.filter(tool => tool.category === activeFilter.toUpperCase());
}

function bindFilterTabs() {
  feedEl?.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      feedEl.querySelectorAll('.filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderFeed(visibleTools());
    });
  });
}

export function mountDiscovery(container) {
  feedEl = container;
  container.innerHTML = buildPage();
  container.classList.add('view-enter');

  bindFilterTabs();

  container.querySelector('#workflow-open')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelectorAll('.workflow-card').forEach((card, index) => {
    card.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'creator', preset: WORKFLOW_CARDS[index]?.title ?? '' },
      }));
    });
  });
  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#hero-demo')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Demo showreel', message: 'Playing the NovaMorph showreel in the hero.' },
    }));
  });

  animate(container.querySelectorAll('.hero-word'), { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.1), duration: 0.42, easing: [0.16, 1, 0.3, 1] });
  animate(container.querySelector('.showreel-console'), { opacity: [0, 1], y: [24, 0], scale: [0.97, 1] }, { duration: 0.55, easing: [0.16, 1, 0.3, 1] });
  animate(container.querySelectorAll('.workflow-card, .dashboard-strip'), { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.08, { startDelay: 0.12 }), duration: 0.42, easing: [0.16, 1, 0.3, 1] });

  renderFeed(visibleTools());
}
