/**
 * Yieno AI Platform — The Genesis Hands (Hero 3D Studio Engine)
 * Direction 1: Minimalist Robotic Creator Hands with Kinetix-Style Studio Rim Lighting
 * High-precision procedural 3D robotic anatomy in Three.js
 */

export function initHero3DCore(container) {
  const canvas = container ? container.querySelector('#nm-hero-3d-canvas') : document.getElementById('nm-hero-3d-canvas');
  if (!canvas) return;

  // Ensure Three.js is loaded
  if (typeof window.THREE === 'undefined') {
    setTimeout(() => initHero3DCore(container), 150);
    return;
  }

  const THREE = window.THREE;
  const parent = canvas.parentElement;
  if (!parent) return;

  let width = parent.clientWidth || window.innerWidth;
  let height = parent.clientHeight || 580;

  // Scene & Cinematic Perspective Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 0.2, 9.2);

  // High Performance WebGL Renderer with High Dynamic Range Tone Mapping
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // ── STUDIO LIGHTING RIG (Kinetix-Inspired Darkroom Rim Lighting) ──────────
  // 1. Deep Ambient Shadow (keeps front faces dark for 100% text legibility)
  const ambientLight = new THREE.AmbientLight(0x06050a, 0.55);
  scene.add(ambientLight);

  // 2. Left Key Rim Light (Electric Violet #8B5CF6)
  const leftRim = new THREE.PointLight(0x8B5CF6, 9.5, 20);
  leftRim.position.set(-6.2, 2.8, 1.8);
  scene.add(leftRim);

  // 3. Right Key Rim Light (Electric Magenta #D946EF)
  const rightRim = new THREE.PointLight(0xD946EF, 9.0, 20);
  rightRim.position.set(6.2, 2.8, 1.8);
  scene.add(rightRim);

  // 4. Top Grazing Specular Key (Catches chamfers & knuckle bevels)
  const topKey = new THREE.DirectionalLight(0xE0E7FF, 1.3);
  topKey.position.set(0, 7.5, -2.2);
  scene.add(topKey);

  // 5. Internal Spark Bounce Light (Glows onto inner fingertips)
  const sparkLight = new THREE.PointLight(0xD946EF, 2.8, 8.5);
  sparkLight.position.set(0, 0.35, 0.4);
  scene.add(sparkLight);

  // Root Stage Group for Smooth Cursor Parallax
  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  // ── MATERIALS (Matte Obsidian Ceramic & Anodized Titanium) ────────────────
  const plateMaterial = new THREE.MeshStandardMaterial({
    color: 0x111018,
    metalness: 0.88,
    roughness: 0.28,
    flatShading: true,
  });

  const jointMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0910,
    metalness: 0.95,
    roughness: 0.18,
    flatShading: true,
  });

  const accentMaterial = new THREE.MeshBasicMaterial({
    color: 0x8B5CF6,
    transparent: true,
    opacity: 0.85,
  });

  const magentaAccentMat = new THREE.MeshBasicMaterial({
    color: 0xD946EF,
    transparent: true,
    opacity: 0.85,
  });

  // ── PROCEDURAL ROBOTIC HAND GENERATOR ────────────────────────────────────
  function createRoboticHand(isLeft = true) {
    const hand = new THREE.Group();
    const sideSign = isLeft ? -1 : 1;

    // 1. Forearm & Wrist Assembly
    const forearmGroup = new THREE.Group();
    const armGeo = new THREE.CylinderGeometry(0.68, 0.82, 2.4, 10, 1);
    const armMesh = new THREE.Mesh(armGeo, plateMaterial);
    armMesh.position.set(0, -1.5, -0.4);
    armMesh.rotation.x = -0.18;
    forearmGroup.add(armMesh);

    // Wrist Collar Ring
    const collarGeo = new THREE.TorusGeometry(0.72, 0.05, 8, 24);
    const collarMesh = new THREE.Mesh(collarGeo, isLeft ? accentMaterial : magentaAccentMat);
    collarMesh.position.set(0, -0.4, -0.2);
    collarMesh.rotation.x = Math.PI / 2;
    forearmGroup.add(collarMesh);

    hand.add(forearmGroup);

    // 2. Palm & Metacarpal Plate
    const palmGroup = new THREE.Group();
    const palmGeo = new THREE.BoxGeometry(1.45, 1.6, 0.42);
    const palmMesh = new THREE.Mesh(palmGeo, plateMaterial);
    palmMesh.position.set(0, 0.35, 0);
    palmGroup.add(palmMesh);

    // Palm Inset Channel Accent
    const channelGeo = new THREE.BoxGeometry(0.08, 1.1, 0.44);
    const channelMesh = new THREE.Mesh(channelGeo, isLeft ? accentMaterial : magentaAccentMat);
    channelMesh.position.set(sideSign * 0.25, 0.35, 0);
    palmGroup.add(channelMesh);

    hand.add(palmGroup);

    // 3. Articulated Robotic Fingers (Thumb, Index, Middle, Ring, Pinky)
    const fingerConfigs = [
      { name: 'thumb',  x: -0.68, y: -0.05, z: 0.22,  scale: 0.95, curl: 0.52, spread: -0.45 },
      { name: 'index',  x: -0.48, y: 1.15,  z: 0.06,  scale: 1.0,  curl: 0.48, spread: -0.14 },
      { name: 'middle', x: -0.16, y: 1.25,  z: 0.02,  scale: 1.08, curl: 0.42, spread: -0.02 },
      { name: 'ring',   x: 0.18,  y: 1.18,  z: -0.02, scale: 0.98, curl: 0.46, spread: 0.12 },
      { name: 'pinky',  x: 0.48,  y: 1.02,  z: -0.06, scale: 0.85, curl: 0.55, spread: 0.28 },
    ];

    const fingerGroups = [];

    fingerConfigs.forEach(cfg => {
      const fingerGroup = new THREE.Group();
      // Mirror X coordinates for right hand
      fingerGroup.position.set(sideSign * cfg.x, cfg.y, cfg.z);

      // Knuckle Joint
      const knuckleGeo = new THREE.SphereGeometry(0.16 * cfg.scale, 8, 8);
      const knuckle = new THREE.Mesh(knuckleGeo, jointMaterial);
      fingerGroup.add(knuckle);

      // Phalanx 1 (Proximal)
      const p1Len = 0.65 * cfg.scale;
      const p1Geo = new THREE.CylinderGeometry(0.12 * cfg.scale, 0.14 * cfg.scale, p1Len, 8);
      const p1Mesh = new THREE.Mesh(p1Geo, plateMaterial);
      p1Mesh.position.set(0, p1Len / 2, 0);

      const phalanx1 = new THREE.Group();
      phalanx1.add(p1Mesh);
      phalanx1.rotation.z = sideSign * cfg.spread;
      phalanx1.rotation.x = cfg.curl;

      // Phalanx 2 (Intermediate)
      const midJointGeo = new THREE.SphereGeometry(0.13 * cfg.scale, 8, 8);
      const midJoint = new THREE.Mesh(midJointGeo, jointMaterial);
      midJoint.position.set(0, p1Len, 0);
      phalanx1.add(midJoint);

      const p2Len = 0.5 * cfg.scale;
      const p2Geo = new THREE.CylinderGeometry(0.09 * cfg.scale, 0.12 * cfg.scale, p2Len, 8);
      const p2Mesh = new THREE.Mesh(p2Geo, plateMaterial);
      p2Mesh.position.set(0, p2Len / 2, 0);

      const phalanx2 = new THREE.Group();
      phalanx2.position.set(0, p1Len, 0);
      phalanx2.rotation.x = cfg.curl * 1.15;
      phalanx2.add(p2Mesh);

      // Phalanx 3 & Fingertip (Distal)
      const tipJointGeo = new THREE.SphereGeometry(0.10 * cfg.scale, 8, 8);
      const tipJoint = new THREE.Mesh(tipJointGeo, jointMaterial);
      tipJoint.position.set(0, p2Len, 0);
      phalanx2.add(tipJoint);

      const p3Len = 0.38 * cfg.scale;
      const p3Geo = new THREE.ConeGeometry(0.09 * cfg.scale, p3Len, 8);
      const p3Mesh = new THREE.Mesh(p3Geo, plateMaterial);
      p3Mesh.position.set(0, p3Len / 2, 0);

      const phalanx3 = new THREE.Group();
      phalanx3.position.set(0, p2Len, 0);
      phalanx3.rotation.x = cfg.curl * 1.25;
      phalanx3.add(p3Mesh);

      // Micro LED Emitter on Fingertip
      const ledGeo = new THREE.SphereGeometry(0.035 * cfg.scale, 6, 6);
      const ledMesh = new THREE.Mesh(ledGeo, isLeft ? accentMaterial : magentaAccentMat);
      ledMesh.position.set(0, p3Len, 0.04);
      phalanx3.add(ledMesh);

      phalanx2.add(phalanx3);
      phalanx1.add(phalanx2);
      fingerGroup.add(phalanx1);

      palmGroup.add(fingerGroup);
      fingerGroups.push({ group: fingerGroup, p1: phalanx1, p2: phalanx2, p3: phalanx3, baseCurl: cfg.curl });
    });

    return { root: hand, fingers: fingerGroups };
  }

  // Generate Left & Right Hands
  const leftHandData = createRoboticHand(true);
  const rightHandData = createRoboticHand(false);

  // Position hands in artistic sculpting / cupping posture framing the center
  const leftHand = leftHandData.root;
  leftHand.position.set(-3.1, -0.15, 0.3);
  leftHand.rotation.set(0.24, 0.52, 0.22);
  stageGroup.add(leftHand);

  const rightHand = rightHandData.root;
  rightHand.position.set(3.1, -0.15, 0.3);
  rightHand.rotation.set(0.24, -0.52, -0.22);
  stageGroup.add(rightHand);

  // ── THE SUSPENDED LIGHT CORE (The Genesis Spark) ─────────────────────────
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(0, 0.35, 0.4);
  stageGroup.add(sparkGroup);

  // 1. Faceted Core Crystal
  const sparkCoreGeo = new THREE.IcosahedronGeometry(0.32, 1);
  const sparkCoreMat = new THREE.MeshStandardMaterial({
    color: 0x1a1226,
    roughness: 0.1,
    metalness: 0.9,
    flatShading: true,
  });
  const sparkCore = new THREE.Mesh(sparkCoreGeo, sparkCoreMat);
  sparkGroup.add(sparkCore);

  // 2. Glowing Wireframe Shell
  const sparkWireGeo = new THREE.IcosahedronGeometry(0.33, 1);
  const sparkWireMat = new THREE.MeshBasicMaterial({
    color: 0x8B5CF6,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });
  const sparkWire = new THREE.Mesh(sparkWireGeo, sparkWireMat);
  sparkGroup.add(sparkWire);

  // 3. Radiant Inner Glow Sphere
  const glowGeo = new THREE.SphereGeometry(0.22, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xD946EF,
    transparent: true,
    opacity: 0.75,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  sparkGroup.add(glowMesh);

  // 4. Subtle Orbital Light Filaments
  const filamentGeo1 = new THREE.TorusGeometry(0.55, 0.008, 8, 48);
  const filamentMat1 = new THREE.MeshBasicMaterial({
    color: 0x8B5CF6,
    transparent: true,
    opacity: 0.35,
  });
  const filament1 = new THREE.Mesh(filamentGeo1, filamentMat1);
  filament1.rotation.x = Math.PI / 3;
  sparkGroup.add(filament1);

  const filamentGeo2 = new THREE.TorusGeometry(0.68, 0.006, 8, 48);
  const filamentMat2 = new THREE.MeshBasicMaterial({
    color: 0xD946EF,
    transparent: true,
    opacity: 0.25,
  });
  const filament2 = new THREE.Mesh(filamentGeo2, filamentMat2);
  filament2.rotation.y = Math.PI / 3;
  sparkGroup.add(filament2);

  // ── EVENT LISTENERS & INERTIA INTERACTION ────────────────────────────────
  let targetMouseX = 0;
  let targetMouseY = 0;
  let currentMouseX = 0;
  let currentMouseY = 0;
  let targetScroll = 0;
  let currentScroll = 0;
  let promptFocusAmount = 0;
  let targetPromptFocus = 0;
  let isVisible = true;
  let animId = null;

  function onMouseMove(e) {
    targetMouseX = (e.clientX / window.innerWidth) * 2.0 - 1.0;
    targetMouseY = -(e.clientY / window.innerHeight) * 2.0 + 1.0;
  }
  window.addEventListener('mousemove', onMouseMove, { passive: true });

  function onScroll() {
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    targetScroll = Math.min(Math.max(scrollY / 450.0, 0.0), 1.0);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Trigger focus gesture on prompt input focus or typing
  const heroInput = document.getElementById('nm-hero-prompt-input');
  if (heroInput) {
    heroInput.addEventListener('focus', () => { targetPromptFocus = 1.0; });
    heroInput.addEventListener('blur', () => { targetPromptFocus = 0.0; });
    heroInput.addEventListener('input', () => { targetPromptFocus = 1.0; });
  }
  document.querySelectorAll('.nm-style-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      targetPromptFocus = 1.0;
      setTimeout(() => { targetPromptFocus = 0.0; }, 800);
    });
  });

  // Handle Resize
  function onResize() {
    if (!parent) return;
    width = parent.clientWidth || window.innerWidth;
    height = parent.clientHeight || 580;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }
  window.addEventListener('resize', onResize);

  // Pause rendering when scrolled out of view for zero battery drain
  const observer = new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting;
  }, { threshold: 0.02 });
  observer.observe(canvas);

  // ── CINEMATIC RENDER & BREATHING ANIMATION LOOP ──────────────────────────
  const clock = new THREE.Clock();

  function animate() {
    animId = requestAnimationFrame(animate);
    if (!isVisible) return;

    const delta = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    // Heavy Damped Spring Inertia Interpolation
    currentMouseX += (targetMouseX - currentMouseX) * 0.045;
    currentMouseY += (targetMouseY - currentMouseY) * 0.045;
    currentScroll += (targetScroll - currentScroll) * 0.065;
    promptFocusAmount += (targetPromptFocus - promptFocusAmount) * 0.08;

    // Slow Meditative Breathing (8-second cycle)
    const breath = Math.sin(elapsedTime * 0.78);
    const microTremor = Math.sin(elapsedTime * 2.2) * 0.008;

    // Hand Parallax & Spatial Tilting
    stageGroup.rotation.y = currentMouseX * 0.22;
    stageGroup.rotation.x = -currentMouseY * 0.14;
    stageGroup.position.y = breath * 0.06 - currentScroll * 1.2;

    // Left Hand Subtle Articulation
    leftHand.position.x = -3.1 + currentMouseX * 0.15 - promptFocusAmount * 0.25;
    leftHand.position.y = -0.15 + breath * 0.04;
    leftHand.rotation.z = 0.22 + breath * 0.015;

    // Right Hand Subtle Articulation
    rightHand.position.x = 3.1 + currentMouseX * 0.15 + promptFocusAmount * 0.25;
    rightHand.position.y = -0.15 + breath * 0.04;
    rightHand.rotation.z = -0.22 - breath * 0.015;

    // Micro-finger curling animation
    leftHandData.fingers.forEach((f, idx) => {
      const fBreath = Math.sin(elapsedTime * 0.78 + idx * 0.4) * 0.035;
      f.p1.rotation.x = f.baseCurl + fBreath + promptFocusAmount * 0.12;
      f.p2.rotation.x = (f.baseCurl * 1.15) + fBreath * 1.2 + promptFocusAmount * 0.14;
    });

    rightHandData.fingers.forEach((f, idx) => {
      const fBreath = Math.sin(elapsedTime * 0.78 + idx * 0.4) * 0.035;
      f.p1.rotation.x = f.baseCurl + fBreath + promptFocusAmount * 0.12;
      f.p2.rotation.x = (f.baseCurl * 1.15) + fBreath * 1.2 + promptFocusAmount * 0.14;
    });

    // Central Spark Dynamic Motion
    sparkCore.rotation.y += 0.006;
    sparkCore.rotation.x += 0.004;
    sparkWire.rotation.y -= 0.008;
    filament1.rotation.z += 0.009;
    filament2.rotation.x -= 0.007;

    const sparkPulse = 1.0 + Math.sin(elapsedTime * 2.4) * 0.06 + promptFocusAmount * 0.35;
    sparkGroup.scale.set(sparkPulse, sparkPulse, sparkPulse);
    sparkLight.intensity = 2.8 + Math.sin(elapsedTime * 2.4) * 0.6 + promptFocusAmount * 2.5;

    renderer.render(scene, camera);
  }

  animate();
}
