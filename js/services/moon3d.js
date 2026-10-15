// Home hero moon: the real moon.glb rendered into the existing .nm-ho-moon
// disc. The flat CSS disc stays as the instant, no-JS, no-WebGL fallback and
// is only hidden once the model has loaded and drawn.
//
// - model: /assets/models/moon.glb (569 KB; the original had a 20 MB 8k
//   texture, resized to 2048x1024, geometry untouched)
// - loaded when the page is idle; THREE and GLTFLoader come from the CDN
//   globals already used by the hero scene
// - slow spin; static (one frame) under reduced motion / "Calmer screen"
// - paused while off-screen or in a hidden tab; fully disposed on unmount
// - draggable with mouse or touch (kept inside the hero, remembered for the
//   tab session, double-click resets); dragging also spins the moon

import { isCalm } from './yienoFx.js';

const MOON_URL = '/assets/models/moon.glb';
const POS_KEY = 'nmMoonPos';

/** @param {HTMLElement|null} host  the element the moon is drawn into
 *  @param {{ drag?: boolean, cls?: string }} [opts]
 *    drag: let the user move it (default true, the home hero moon)
 *    cls:  class added once the model has drawn (hides the flat fallback)
 *  @returns {() => void} cleanup */
export function mountMoon3D(host, { drag = true, cls = 'nm-ho-moon--3d' } = {}) {
  const THREE = window.THREE;
  if (!host || !THREE?.GLTFLoader || !THREE.WebGLRenderer) return () => {};

  let dead = false;
  let raf = 0;
  let renderer = null;
  let scene = null;
  let model = null;
  let io = null;
  let ro = null;
  let onVis = null;
  let visible = true;
  let dx = 0;
  let dy = 0;
  let dragCleanup = null;
  const disposables = [];
  const spin = !isCalm();

  const size = () => Math.max(24, Math.round(host.clientWidth || 84));

  function draw() {
    if (dead || !renderer) return;
    renderer.render(scene.userData.scene, scene.userData.camera);
  }

  function loop(t) {
    raf = 0;
    if (dead) return;
    // ~30 fps is plenty for a slow spin, and it rests while the page scrolls.
    const since = t - (loop.last || 0);
    if (visible && !document.hidden && since > 32 && !document.documentElement.classList.contains('nm-scrolling')) {
      model.rotation.y += Math.min(0.1, since / 1000) * 0.12; // ~52 s per turn
      draw();
      loop.last = t;
    }
    raf = requestAnimationFrame(loop);
  }

  const start = () => {
    if (dead) return;
    new THREE.GLTFLoader().load(MOON_URL, (gltf) => {
      if (dead) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.className = 'nm-ho-moon-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.setAttribute('data-liquid-ignore', '');
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(size(), size(), false);
        renderer.outputEncoding = THREE.sRGBEncoding;

        const root = gltf.scene;
        // The source uses KHR_materials_pbrSpecularGlossiness; a plain
        // lit standard material with the same colour map reads better at
        // this size and costs less.
        root.traverse((o) => {
          if (!o.isMesh) return;
          const map = o.material?.map || null;
          if (map) { map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; }
          const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
          o.material = mat;
          disposables.push(mat, map, o.geometry);
        });

        const box = new THREE.Box3().setFromObject(root);
        // A box's bounding sphere is its half-diagonal (1.7x too big for a
        // sphere), so take the radius from the largest side instead.
        const dim = box.getSize(new THREE.Vector3());
        const radius = Math.max(dim.x, dim.y, dim.z) / 2;
        // The asset is authored at radius ~100; normalise to a unit sphere.
        root.position.sub(box.getCenter(new THREE.Vector3()));
        const holder = new THREE.Group();
        holder.scale.setScalar(1 / radius);
        holder.add(root);
        model = new THREE.Group();
        model.add(holder);
        model.rotation.set(0.12, -0.6, 0.05);

        const sc = new THREE.Scene();
        sc.add(model);
        sc.add(new THREE.AmbientLight(0x8a90b8, 0.55));
        const sun = new THREE.DirectionalLight(0xfff3dc, 1.7);
        sun.position.set(-2.2, 1.6, 2.4);
        sc.add(sun);
        const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
        const fit = 1 / Math.sin((cam.fov * Math.PI) / 360);
        cam.position.set(0, 0, fit * 1.04);
        cam.lookAt(0, 0, 0);
        scene = { userData: { scene: sc, camera: cam } };

        host.appendChild(canvas);
        draw();
        // Next frame so the first drawn frame is on screen before the disc goes.
        requestAnimationFrame(() => { if (!dead) host.classList.add(cls); });

        dragCleanup = drag ? enableDrag() : null;
        if (spin) raf = requestAnimationFrame(loop);
        io = new IntersectionObserver((l) => { visible = l[l.length - 1].isIntersecting; if (visible && !spin) draw(); });
        io.observe(host);
        ro = new ResizeObserver(() => { if (renderer) { renderer.setSize(size(), size(), false); draw(); } });
        ro.observe(host);
        onVis = () => { if (!document.hidden && !spin) draw(); };
        document.addEventListener('visibilitychange', onVis);
      } catch (err) {
        console.warn('[Yieno AI] moon model unavailable, keeping the flat moon:', err);
        cleanup();
      }
    }, undefined, (err) => console.warn('[Yieno AI] moon.glb failed to load:', err));
  };

  function enableDrag() {
    const bound = host.closest('.nm-ho') || host.offsetParent;
    try {
      const saved = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) { dx = saved.x; dy = saved.y; }
    } catch { /* ignore */ }
    const place = () => { host.style.translate = dx || dy ? `${dx}px ${dy}px` : ''; };
    const clamp = () => {
      if (!bound) return;
      const b = bound.getBoundingClientRect();
      const r = host.getBoundingClientRect();
      // r includes the current offset; keep the whole moon inside the hero
      dx += Math.min(0, b.right - r.right) + Math.max(0, b.left - r.left);
      dy += Math.min(0, b.bottom - r.bottom) + Math.max(0, b.top - r.top);
    };
    const save = () => { try { sessionStorage.setItem(POS_KEY, JSON.stringify({ x: dx, y: dy })); } catch { /* ignore */ } };
    host.title = 'Drag me — double-click to put me back';
    place(); clamp(); place();

    let drag = null;
    let lastTap = 0;
    const down = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: dx, oy: dy, lx: e.clientX, moved: false };
      try { host.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      host.classList.add('is-dragging');
      e.preventDefault();
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
      dx = drag.ox + (e.clientX - drag.x);
      dy = drag.oy + (e.clientY - drag.y);
      place(); clamp(); place();
      if (model) { model.rotation.y += (e.clientX - drag.lx) * 0.012; draw(); }
      drag.lx = e.clientX;
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      host.classList.remove('is-dragging');
      try { host.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      // preventDefault on pointerdown suppresses the native dblclick, so a
      // quick second tap without movement is detected here.
      const now = performance.now();
      if (!moved && now - lastTap < 400) { lastTap = 0; dx = 0; dy = 0; place(); } else if (!moved) { lastTap = now; }
      save();
    };
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    return () => {
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.style.translate = '';
      host.classList.remove('is-dragging');
      host.removeAttribute('title');
    };
  }

  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  idle(start, { timeout: 3000 });

  function cleanup() {
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    dragCleanup?.();
    io?.disconnect(); ro?.disconnect();
    if (onVis) document.removeEventListener('visibilitychange', onVis);
    disposables.forEach((d) => { try { d?.dispose?.(); } catch { /* ignore */ } });
    if (renderer) {
      try { renderer.dispose(); renderer.forceContextLoss(); } catch { /* ignore */ }
      renderer.domElement?.remove();
    }
    host.classList.remove(cls);
    renderer = null;
  }
  return cleanup;
}
