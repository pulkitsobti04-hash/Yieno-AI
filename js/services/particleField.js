/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/particleField.js — full-bleed, cursor-reactive particle field
// behind the landing page only (see app.js's router, which calls stop() on
// every navigation away from 'discovery'). Replaces the earlier single-object
// hero centrepiece — the two effects would otherwise both load Three.js and
// run their own WebGL context at once, doubling cost for no visual benefit.
// Same guard philosophy as everything else 3D in this app:
//   - skipped entirely (no network request, no canvas) on touch devices,
//     prefers-reduced-motion, and low-core-count hardware
//   - devicePixelRatio capped, render loop paused when the tab is hidden
//   - self-monitors FPS for the first couple of seconds and tears itself
//     down to the static CSS gradient fallback if it can't hold 50fps
const THREE_CDN = 'https://unpkg.com/three@0.160.0/build/three.module.min.js';
const ACCENT = 0x00D9FF; // Electric cyan
const COOL = 0x6EC6FF;   // Soft sky blue
const DARK = 0x060A14;   // Deep midnight blue-black
const COUNT = 2600;
// Links are deliberately disabled: the full-screen line web obscures content
// at real viewport sizes. The particle field remains the background layer.
const MAX_LINKS = 0;
const LINK_DISTANCE = 1.55;

function isEligible() {
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if ((navigator.hardwareConcurrency ?? 8) <= 4) return false;
  if (!window.WebGLRenderingContext) return false;
  return true;
}

let mount = null;
let started = false;
let cleaned = true; // starts "cleaned" — nothing to tear down until start() runs
let raf = null;
let renderer, scene, camera, points, lines, lineGeometry, lineMaterial;
let accentColor, darkColor;
let fpsSampleStart = 0, fpsFrames = 0, fpsChecked = false;
let running = true;
let linkFrame = 0;

const mouse = { x: 0, y: 0 };
const smooth = { x: 0, y: 0 };
let home, vel;
const clock = { t0: 0, get elapsed() { return (performance.now() - this.t0) / 1000; } };

// 0 (top of page) → 1 (bottom) — drives the camera push-in/rotation/colour
// shift below. Lenis (already running for the whole app, see app.js) emits
// a `scroll` event with a ready-made progress value; fall back to a plain
// native listener if Lenis isn't around for some reason.
let scrollProgress = 0;
let lenisScrollHandler = null;
function computeNativeScrollProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  scrollProgress = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
function onNativeScroll() { computeNativeScrollProgress(); }

function applyFallback() {
  mount?.classList.remove('is-live');
}

function onMouseMove(e) {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -((e.clientY / innerHeight) * 2 - 1);
}

function onResize() {
  if (!renderer || !camera) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

function onVisibility() {
  running = !document.hidden;
  if (running && !raf && renderer) raf = requestAnimationFrame(tick);
}

function updateLinks(position) {
  if (!lineGeometry || !lineMaterial) return;
  const target = lineGeometry.attributes.position.array;
  const distanceSquared = LINK_DISTANCE * LINK_DISTANCE;
  const sampleCount = Math.min(COUNT, 360);
  let links = 0;
  for (let i = 0; i < sampleCount && links < MAX_LINKS; i += 3) {
    const i3 = i * 3;
    const ax = position[i3], ay = position[i3 + 1], az = position[i3 + 2];
    for (let j = i + 7; j < sampleCount && links < MAX_LINKS; j += 7) {
      const j3 = j * 3;
      const dx = ax - position[j3], dy = ay - position[j3 + 1], dz = az - position[j3 + 2];
      if (dx * dx + dy * dy + dz * dz > distanceSquared) continue;
      const offset = links * 6;
      target[offset] = ax; target[offset + 1] = ay; target[offset + 2] = az;
      target[offset + 3] = position[j3]; target[offset + 4] = position[j3 + 1]; target[offset + 5] = position[j3 + 2];
      links++;
    }
  }
  lineGeometry.setDrawRange(0, links * 2);
  lineGeometry.attributes.position.needsUpdate = true;
  lineMaterial.opacity = 0.16 + Math.max(0, Math.sin(clock.elapsed * 3.2)) * 0.16;
}

function tick(now) {
  raf = null;
  if (!running || cleaned) return;

  if (!fpsChecked) {
    if (fpsSampleStart === 0) fpsSampleStart = now;
    fpsFrames++;
    const elapsed = now - fpsSampleStart;
    if (elapsed > 2000) {
      fpsChecked = true;
      const fps = (fpsFrames / elapsed) * 1000;
      if (fps < 50) { cleanup(); applyFallback(); return; }
    }
  }

  const t = clock.elapsed;

  // Heavy damping — this lag is what makes the field feel weighty rather
  // than twitchy. Do not lower this toward 1; it's deliberately slow.
  smooth.x += (mouse.x - smooth.x) * 0.025;
  smooth.y += (mouse.y - smooth.y) * 0.025;

  const arr = points.geometry.attributes.position.array;
  const mx = smooth.x * 9, my = smooth.y * 6;

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const wob = Math.sin(t * 0.4 + i * 0.02) * 0.16;

    // Cursor repulsion — particles push away, then ease home.
    const dx = arr[i3] - mx, dy = arr[i3 + 1] - my;
    const d2 = dx * dx + dy * dy + 0.0001;
    const force = Math.min(2.4 / d2, 0.9);

    vel[i3] += dx * force * 0.012;
    vel[i3 + 1] += dy * force * 0.012;

    // Spring back to the resting sphere shell.
    vel[i3] += (home[i3] - arr[i3]) * 0.006;
    vel[i3 + 1] += (home[i3 + 1] - arr[i3 + 1]) * 0.006;
    vel[i3 + 2] += (home[i3 + 2] + wob - arr[i3 + 2]) * 0.006;

    // Friction — this, not the spring, is what stops it feeling twitchy.
    vel[i3] *= 0.94; vel[i3 + 1] *= 0.94; vel[i3 + 2] *= 0.94;

    arr[i3] += vel[i3];
    arr[i3 + 1] += vel[i3 + 1];
    arr[i3 + 2] += vel[i3 + 2];
  }
  points.geometry.attributes.position.needsUpdate = true;
  if (++linkFrame % 3 === 0) updateLinks(arr);

  // Scroll drives the scene: the camera pushes in, the cloud rotates
  // further and drifts up, and its colour eases from accent toward the
  // page's dark base — reads as the background actively transforming as
  // you scroll, not just sitting there.
  const s = scrollProgress;
  camera.position.z = 14 - s * 6;
  points.rotation.y = t * 0.035 + s * Math.PI * 0.9;
  points.rotation.x = smooth.y * 0.06 + s * 0.4;
  points.position.y = s * 3;
  points.material.color.copy(accentColor).lerp(darkColor, s * 0.5);
  points.material.opacity = 0.55 - s * 0.22;

  renderer.render(scene, camera);
  raf = requestAnimationFrame(tick);
}

async function start() {
  if (started) return;
  started = true;
  cleaned = false;

  let THREE;
  try {
    THREE = await import(/* @vite-ignore */ THREE_CDN);
  } catch {
    applyFallback();
    return;
  }
  if (cleaned) return; // stopped while three.js was loading

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.z = 14;

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  mount.appendChild(renderer.domElement);
  mount.classList.add('is-live');

  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  home = new Float32Array(COUNT * 3);
  vel = new Float32Array(COUNT * 3);

  // Distribute on a sphere shell — reads as an organic cloud rather than a
  // uniform cube of dots.
  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const th = Math.acos(2 * Math.random() - 1);
    const ph = 2 * Math.PI * Math.random();
    const r = 6 + Math.random() * 3.2;
    const x = r * Math.sin(th) * Math.cos(ph);
    const y = r * Math.sin(th) * Math.sin(ph);
    const z = r * Math.cos(th);
    pos[i3] = home[i3] = x;
    pos[i3 + 1] = home[i3 + 1] = y;
    pos[i3 + 2] = home[i3 + 2] = z;
    const tint = new THREE.Color(ACCENT).lerp(new THREE.Color(COOL), Math.random() * 0.55);
    col[i3] = tint.r;
    col[i3 + 1] = tint.g;
    col[i3 + 2] = tint.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xFFFFFF,
    size: 0.045,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true,
  });

  points = new THREE.Points(geo, mat);
  scene.add(points);

  lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LINKS * 6), 3));
  lineMaterial = new THREE.LineBasicMaterial({
    color: ACCENT, transparent: true, opacity: 0.22,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  lines = new THREE.LineSegments(lineGeometry, lineMaterial);
  points.add(lines);

  accentColor = new THREE.Color(0xFFFFFF);
  darkColor = new THREE.Color(DARK);

  clock.t0 = performance.now();
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);

  if (window._nmLenis?.on) {
    // Not every "scroll" emit from Lenis carries a `progress` field (some
    // are raw wheel/touch delta events) — only update on the ones that do,
    // so a delta-only event never nulls out the last known progress.
    lenisScrollHandler = (e) => { if (typeof e?.progress === 'number') scrollProgress = e.progress; };
    window._nmLenis.on('scroll', lenisScrollHandler);
  } else {
    computeNativeScrollProgress();
    window.addEventListener('scroll', onNativeScroll, { passive: true });
  }

  raf = requestAnimationFrame(tick);
}

function cleanup() {
  if (cleaned) return;
  cleaned = true;
  started = false;
  running = false;
  fpsChecked = false;
  fpsFrames = 0;
  fpsSampleStart = 0;
  linkFrame = 0;
  if (raf) cancelAnimationFrame(raf);
  raf = null;
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('resize', onResize);
  document.removeEventListener('visibilitychange', onVisibility);
  if (lenisScrollHandler && window._nmLenis?.off) window._nmLenis.off('scroll', lenisScrollHandler);
  lenisScrollHandler = null;
  window.removeEventListener('scroll', onNativeScroll);
  scrollProgress = 0;
  if (points) { points.geometry.dispose(); points.material.dispose(); }
  if (lineGeometry) lineGeometry.dispose();
  if (lineMaterial) lineMaterial.dispose();
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove(); }
  renderer = scene = camera = points = lines = lineGeometry = lineMaterial = null;
  mount?.classList.remove('is-live');
}

export function initParticleField() {
  mount = document.getElementById('nm-field');
  if (!mount) return;
  if (!isEligible()) { applyFallback(); return; }
  running = true;
  start();
}

export function stopParticleField() {
  cleanup();
}
