/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * 3D Interactive Element Cursor (Three.js)
 * Lightweight, elegant rotating neon 3D crystal element that follows the cursor.
 */

let _initialized = false;

export function init3DCursor() {
  if (_initialized) return;
  if (typeof window === 'undefined' || window.innerWidth <= 600) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('nm-3d-cursor-canvas');
  if (!canvas) return;

  // Wait for Three.js if defer loading
  if (!window.THREE) {
    window.addEventListener('load', () => init3DCursor(), { once: true });
    return;
  }

  _initialized = true;
  const THREE = window.THREE;

  // Scene setup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 500;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  // Group for the 3D cursor assembly
  const cursorGroup = new THREE.Group();
  scene.add(cursorGroup);

  // 1. Central faceted 3D Octahedron / Crystal Diamond (liquid metal jewelry tier)
  const coreGeo = new THREE.OctahedronGeometry(9, 0);
  const coreMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    emissive: 0x18181b,
    specular: 0xffffff,
    shininess: 100,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  cursorGroup.add(coreMesh);

  // 2. Glowing wireframe edge cage
  const wireGeo = new THREE.OctahedronGeometry(9.6, 0);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    wireframe: true,
    transparent: true,
    opacity: 0.8,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  cursorGroup.add(wireMesh);

  // 3. Orbital thin gyroscope ring
  const ringGeo = new THREE.TorusGeometry(14, 0.55, 8, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xa1a1aa,
    transparent: true,
    opacity: 0.7,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 3;
  cursorGroup.add(ringMesh);

  // 4. Subtle ambient & directional lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
  scene.add(ambientLight);

  const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.5);
  dirLight1.position.set(100, 100, 200);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0xd4d4d8, 1.2);
  dirLight2.position.set(-100, -100, 150);
  scene.add(dirLight2);

  // Screen coordinate conversion helper
  function toWorldCoords(screenX, screenY) {
    const vec = new THREE.Vector3();
    const pos = new THREE.Vector3();

    vec.set(
      (screenX / window.innerWidth) * 2 - 1,
      -(screenY / window.innerHeight) * 2 + 1,
      0.5
    );

    vec.unproject(camera);
    vec.sub(camera.position).normalize();
    const distance = -camera.position.z / vec.z;
    pos.copy(camera.position).add(vec.multiplyScalar(distance));
    return pos;
  }

  let mouseScreenX = -500;
  let mouseScreenY = -500;
  let prevScreenX = -500;
  let prevScreenY = -500;
  let velocityX = 0;
  let velocityY = 0;

  let currentWorldPos = new THREE.Vector3(0, 0, 0);
  let targetWorldPos = new THREE.Vector3(0, 0, 0);

  let isHovering = false;
  let isPointerDown = false;
  let isVisible = false;
  let targetScale = 1;
  let currentScale = 0.01;
  let spinSpeed = 1;

  // Window resize handler
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize, { passive: true });

  // Mouse tracking
  const onMouseMove = (e) => {
    mouseScreenX = e.clientX;
    mouseScreenY = e.clientY;

    if (!isVisible) {
      isVisible = true;
      prevScreenX = mouseScreenX;
      prevScreenY = mouseScreenY;
      const initialPos = toWorldCoords(mouseScreenX, mouseScreenY);
      currentWorldPos.copy(initialPos);
    }

    velocityX = (mouseScreenX - prevScreenX) * 0.08;
    velocityY = (mouseScreenY - prevScreenY) * 0.08;
    prevScreenX = mouseScreenX;
    prevScreenY = mouseScreenY;

    // Check if hovering interactive target
    const target = e.target.closest('a, button, input, textarea, select, [role="button"], .nm-glass-card, .nm-caps-card, .frontier-model-card, .nm-quick-tool-card, .nm-style-chip');
    isHovering = Boolean(target);
  };

  const onMouseDown = () => { isPointerDown = true; };
  const onMouseUp = () => { isPointerDown = false; };
  const onMouseLeave = () => { isVisible = false; };
  const onMouseEnter = () => { isVisible = true; };

  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('mousedown', onMouseDown, { passive: true });
  window.addEventListener('mouseup', onMouseUp, { passive: true });
  document.addEventListener('mouseleave', onMouseLeave);
  document.addEventListener('mouseenter', onMouseEnter);

  // Animation render loop
  let rafId = 0;
  let running = !document.hidden;

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running && !rafId) {
      animateLoop();
    }
  });

  function animateLoop() {
    if (!running) {
      rafId = 0;
      return;
    }

    // Determine target scale & spin speed based on state
    if (!isVisible) {
      targetScale = 0;
    } else if (isPointerDown) {
      targetScale = 0.8;
      spinSpeed = 2.8;
    } else if (isHovering) {
      targetScale = 1.35;
      spinSpeed = 2.2;
    } else {
      targetScale = 1.0;
      spinSpeed = 1.0;
    }

    // Smooth scale lerp
    currentScale += (targetScale - currentScale) * 0.14;
    cursorGroup.scale.set(currentScale, currentScale, currentScale);

    // Color feedback on hover
    if (isHovering) {
      coreMat.color.setHex(0x38bdf8);
      coreMat.emissive.setHex(0x0369a1);
      wireMat.color.setHex(0xd946ef);
      ringMat.color.setHex(0xa855f7);
    } else {
      coreMat.color.setHex(0x8b5cf6);
      coreMat.emissive.setHex(0x3b0764);
      wireMat.color.setHex(0x38bdf8);
      ringMat.color.setHex(0xd946ef);
    }

    if (isVisible) {
      targetWorldPos = toWorldCoords(mouseScreenX + 14, mouseScreenY + 14);
      // Smooth position lerp
      currentWorldPos.x += (targetWorldPos.x - currentWorldPos.x) * 0.16;
      currentWorldPos.y += (targetWorldPos.y - currentWorldPos.y) * 0.16;
      currentWorldPos.z += (targetWorldPos.z - currentWorldPos.z) * 0.16;
      cursorGroup.position.copy(currentWorldPos);

      // Continuous 3D rotation + velocity lean
      coreMesh.rotation.x += 0.02 * spinSpeed;
      coreMesh.rotation.y += 0.03 * spinSpeed;

      wireMesh.rotation.x += 0.02 * spinSpeed;
      wireMesh.rotation.y += 0.03 * spinSpeed;

      ringMesh.rotation.x += 0.015 * spinSpeed;
      ringMesh.rotation.y -= 0.025 * spinSpeed;
      ringMesh.rotation.z += 0.01 * spinSpeed;

      // Velocity-based inertia tilt
      cursorGroup.rotation.z += (-velocityX * 0.06 - cursorGroup.rotation.z) * 0.1;
      cursorGroup.rotation.x += (velocityY * 0.06 - cursorGroup.rotation.x) * 0.1;

      // Decay velocity
      velocityX *= 0.88;
      velocityY *= 0.88;
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animateLoop);
  }

  animateLoop();
}
