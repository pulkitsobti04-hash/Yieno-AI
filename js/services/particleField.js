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
const ACCENT = 0xD7FF3E;
const COUNT = 2600;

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
let renderer, scene, camera, points;
let fpsSampleStart = 0, fpsFrames = 0, fpsChecked = false;
let running = true;

const mouse = { x: 0, y: 0 };
const smooth = { x: 0, y: 0 };
let home, vel;
const clock = { t0: 0, get elapsed() { return (performance.now() - this.t0) / 1000; } };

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

  points.rotation.y = t * 0.035;
  points.rotation.x = smooth.y * 0.06;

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
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

  const mat = new THREE.PointsMaterial({
    color: ACCENT,
    size: 0.045,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  points = new THREE.Points(geo, mat);
  scene.add(points);

  clock.t0 = performance.now();
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);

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
  if (raf) cancelAnimationFrame(raf);
  raf = null;
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('resize', onResize);
  document.removeEventListener('visibilitychange', onVisibility);
  if (points) { points.geometry.dispose(); points.material.dispose(); }
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove(); }
  renderer = scene = camera = points = null;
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
