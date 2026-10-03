/**
 * Yieno AI Platform — The Genesis Hands (Obsidian Chrome & Optical Glass Studio Engine)
 * Direction 1: High-Gloss Metallic & Smoked Glass Robotic Anatomy with Studio HDR Reflections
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
  renderer.toneMappingExposure = 1.25;

  // ── PROCEDURAL STUDIO HDRI REFLECTION ENVIRONMENT MAP ────────────────────
  function createStudioEnvMap() {
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 512;
    envCanvas.height = 256;
    const ctx = envCanvas.getContext('2d');
    if (!ctx) return null;

    // Dark obsidian studio background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0, '#0c0b14');
    bgGrad.addColorStop(0.5, '#06050a');
    bgGrad.addColorStop(1, '#020204');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Overhead high-intensity softbox strip
    ctx.save();
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(140, 15, 232, 50);

    // Left Electric Violet Key Strip (#8B5CF6)
    ctx.filter = 'blur(14px)';
    ctx.fillStyle = 'rgba(139, 92, 246, 0.92)';
    ctx.fillRect(25, 60, 65, 140);

    // Right Electric Magenta Key Strip (#D946EF)
    ctx.filter = 'blur(14px)';
    ctx.fillStyle = 'rgba(217, 70, 239, 0.92)';
    ctx.fillRect(422, 60, 65, 140);
    ctx.restore();

    const texture = new THREE.CanvasTexture(envCanvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  }

  const studioEnvMap = createStudioEnvMap();
  if (studioEnvMap) {
    scene.environment = studioEnvMap;
  }

  // ── STUDIO LIGHTING RIG (Kinetix-Inspired Razor Rim Lighting) ────────────
  // 1. Deep Ambient Shadow (guarantees text legibility at center)
  const ambientLight = new THREE.AmbientLight(0x06050a, 0.65);
  scene.add(ambientLight);

  // 2. Left Key Rim Light (Soft Sky Blue #6EC6FF)
  const leftRim = new THREE.PointLight(0x6EC6FF, 12.0, 22);
  leftRim.position.set(-6.8, 3.2, 2.2);
  scene.add(leftRim);

  // 3. Right Key Rim Light (Electric Cyan #00D9FF)
  const rightRim = new THREE.PointLight(0x00D9FF, 11.5, 22);
  rightRim.position.set(6.8, 3.2, 2.2);
  scene.add(rightRim);

  // 4. Top Grazing Specular Softbox Key (Icy White #E8F2FF)
  const topKey = new THREE.DirectionalLight(0xE8F2FF, 1.8);
  topKey.position.set(0, 8.0, -1.8);
  scene.add(topKey);

  // 5. Subtle Bottom Bounce (Deep Electric Blue #1E4FD6)
  const floorBounce = new THREE.PointLight(0x1E4FD6, 2.5, 12);
  floorBounce.position.set(0, -4.5, 1.5);
  scene.add(floorBounce);

  // Root Stage Group for Smooth Cursor Parallax
  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  // ── LUXURY PBR MATERIALS (Obsidian Chrome, Titanium & Smoked Glass) ──────
  const obsidianChromeMat = new THREE.MeshStandardMaterial({
    color: 0x0e0d16,
    metalness: 0.97,
    roughness: 0.12,
    envMap: studioEnvMap,
    envMapIntensity: 2.2,
  });

  const titaniumJointMat = new THREE.MeshStandardMaterial({
    color: 0x07060c,
    metalness: 0.98,
    roughness: 0.08,
    envMap: studioEnvMap,
    envMapIntensity: 2.6,
  });

  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1f1932,
    metalness: 0.08,
    roughness: 0.14,
    transmission: 0.85,
    ior: 1.52,
    thickness: 0.8,
    transparent: true,
    opacity: 0.9,
    envMap: studioEnvMap,
    envMapIntensity: 2.4,
  });

  const neonVioletMat = new THREE.MeshBasicMaterial({
    color: 0x6EC6FF,
    transparent: true,
    opacity: 0.95,
  });

  const neonMagentaMat = new THREE.MeshBasicMaterial({
    color: 0x00D9FF,
    transparent: true,
    opacity: 0.95,
  });

  // ── HIGH-FIDELITY PROCEDURAL ROBOTIC HAND GENERATOR ──────────────────────
  function createRoboticHand(isLeft = true) {
    const hand = new THREE.Group();
    const sideSign = isLeft ? -1 : 1;
    const accentMat = isLeft ? neonVioletMat : neonMagentaMat;

    // 1. Forearm & Wrist Assembly (Segmented Ceramic & Anodized Titanium)
    const forearmGroup = new THREE.Group();
    const armGeo = new THREE.CylinderGeometry(0.72, 0.86, 2.6, 16, 1);
    const armMesh = new THREE.Mesh(armGeo, obsidianChromeMat);
    armMesh.position.set(0, -1.6, -0.4);
    armMesh.rotation.x = -0.18;
    forearmGroup.add(armMesh);

    // Carbon-Titanium Wrist Collar with Neon Track
    const collarGeo = new THREE.TorusGeometry(0.76, 0.045, 12, 32);
    const collarMesh = new THREE.Mesh(collarGeo, titaniumJointMat);
    collarMesh.position.set(0, -0.45, -0.2);
    collarMesh.rotation.x = Math.PI / 2;
    forearmGroup.add(collarMesh);

    const neonRingGeo = new THREE.TorusGeometry(0.77, 0.015, 8, 32);
    const neonRing = new THREE.Mesh(neonRingGeo, accentMat);
    neonRing.position.set(0, -0.45, -0.2);
    neonRing.rotation.x = Math.PI / 2;
    forearmGroup.add(neonRing);

    hand.add(forearmGroup);

    // 2. Ergonomic Chamfered Palm Plate
    const palmGroup = new THREE.Group();
    const palmGeo = new THREE.BoxGeometry(1.5, 1.65, 0.44);
    const palmMesh = new THREE.Mesh(palmGeo, obsidianChromeMat);
    palmMesh.position.set(0, 0.38, 0);
    palmGroup.add(palmMesh);

    // Smoked Glass Palm Inset Indicator
    const glassInsetGeo = new THREE.BoxGeometry(0.24, 1.15, 0.46);
    const glassInset = new THREE.Mesh(glassInsetGeo, smokedGlassMat);
    glassInset.position.set(sideSign * 0.28, 0.38, 0);
    palmGroup.add(glassInset);

    // Internal Neon Filament
    const neonLineGeo = new THREE.BoxGeometry(0.04, 0.95, 0.48);
    const neonLine = new THREE.Mesh(neonLineGeo, accentMat);
    neonLine.position.set(sideSign * 0.28, 0.38, 0);
    palmGroup.add(neonLine);

    hand.add(palmGroup);

    // 3. Articulated Titanium Fingers with Smoked Glass Caps
    const fingerConfigs = [
      { name: 'thumb',  x: -0.72, y: -0.05, z: 0.24,  scale: 0.96, curl: 0.54, spread: -0.48 },
      { name: 'index',  x: -0.50, y: 1.20,  z: 0.08,  scale: 1.0,  curl: 0.48, spread: -0.15 },
      { name: 'middle', x: -0.16, y: 1.30,  z: 0.02,  scale: 1.08, curl: 0.42, spread: -0.02 },
      { name: 'ring',   x: 0.20,  y: 1.22,  z: -0.02, scale: 0.98, curl: 0.46, spread: 0.14 },
      { name: 'pinky',  x: 0.52,  y: 1.05,  z: -0.06, scale: 0.86, curl: 0.56, spread: 0.30 },
    ];

    const fingerGroups = [];

    fingerConfigs.forEach(cfg => {
      const fingerGroup = new THREE.Group();
      fingerGroup.position.set(sideSign * cfg.x, cfg.y, cfg.z);

      // Knuckle Bearing (High-Gloss Titanium)
      const knuckleGeo = new THREE.SphereGeometry(0.17 * cfg.scale, 16, 16);
      const knuckle = new THREE.Mesh(knuckleGeo, titaniumJointMat);
      fingerGroup.add(knuckle);

      // Phalanx 1 (Proximal Bone)
      const p1Len = 0.68 * cfg.scale;
      const p1Geo = new THREE.CylinderGeometry(0.125 * cfg.scale, 0.15 * cfg.scale, p1Len, 14);
      const p1Mesh = new THREE.Mesh(p1Geo, obsidianChromeMat);
      p1Mesh.position.set(0, p1Len / 2, 0);

      const phalanx1 = new THREE.Group();
      phalanx1.add(p1Mesh);
      phalanx1.rotation.z = sideSign * cfg.spread;
      phalanx1.rotation.x = cfg.curl;

      // Phalanx 2 (Intermediate Bone)
      const midJointGeo = new THREE.SphereGeometry(0.14 * cfg.scale, 16, 16);
      const midJoint = new THREE.Mesh(midJointGeo, titaniumJointMat);
      midJoint.position.set(0, p1Len, 0);
      phalanx1.add(midJoint);

      const p2Len = 0.52 * cfg.scale;
      const p2Geo = new THREE.CylinderGeometry(0.095 * cfg.scale, 0.125 * cfg.scale, p2Len, 14);
      const p2Mesh = new THREE.Mesh(p2Geo, obsidianChromeMat);
      p2Mesh.position.set(0, p2Len / 2, 0);

      const phalanx2 = new THREE.Group();
      phalanx2.position.set(0, p1Len, 0);
      phalanx2.rotation.x = cfg.curl * 1.15;
      phalanx2.add(p2Mesh);

      // Phalanx 3 & Smoked Optical Glass Fingertip (Distal)
      const tipJointGeo = new THREE.SphereGeometry(0.105 * cfg.scale, 14, 14);
      const tipJoint = new THREE.Mesh(tipJointGeo, titaniumJointMat);
      tipJoint.position.set(0, p2Len, 0);
      phalanx2.add(tipJoint);

      const p3Len = 0.42 * cfg.scale;
      const p3Geo = new THREE.ConeGeometry(0.095 * cfg.scale, p3Len, 14);
      const p3Mesh = new THREE.Mesh(p3Geo, smokedGlassMat);
      p3Mesh.position.set(0, p3Len / 2, 0);

      const phalanx3 = new THREE.Group();
      phalanx3.position.set(0, p2Len, 0);
      phalanx3.rotation.x = cfg.curl * 1.25;
      phalanx3.add(p3Mesh);

      // Micro LED Optical Emitter inside glass tip
      const ledGeo = new THREE.SphereGeometry(0.038 * cfg.scale, 8, 8);
      const ledMesh = new THREE.Mesh(ledGeo, accentMat);
      ledMesh.position.set(0, p3Len * 0.85, 0.02);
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

  // Position hands on outer flanks framing the hero stage cleanly
  const leftHand = leftHandData.root;
  leftHand.position.set(-5.6, -0.2, -0.5);
  leftHand.rotation.set(0.18, 0.58, 0.16);
  stageGroup.add(leftHand);

  const rightHand = rightHandData.root;
  rightHand.position.set(5.6, -0.2, -0.5);
  rightHand.rotation.set(0.18, -0.58, -0.16);
  stageGroup.add(rightHand);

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

    // Hand Parallax & Spatial Tilting
    stageGroup.rotation.y = currentMouseX * 0.18;
    stageGroup.rotation.x = -currentMouseY * 0.12;
    stageGroup.position.y = breath * 0.05 - currentScroll * 1.2;

    // Left Hand Subtle Articulation (Framing outer left)
    leftHand.position.x = -5.6 + currentMouseX * 0.18 - promptFocusAmount * 0.3;
    leftHand.position.y = -0.2 + breath * 0.035;
    leftHand.rotation.z = 0.16 + breath * 0.012;

    // Right Hand Subtle Articulation (Framing outer right)
    rightHand.position.x = 5.6 + currentMouseX * 0.18 + promptFocusAmount * 0.3;
    rightHand.position.y = -0.2 + breath * 0.035;
    rightHand.rotation.z = -0.16 - breath * 0.012;

    // Micro-finger curling animation
    leftHandData.fingers.forEach((f, idx) => {
      const fBreath = Math.sin(elapsedTime * 0.78 + idx * 0.4) * 0.03;
      f.p1.rotation.x = f.baseCurl + fBreath + promptFocusAmount * 0.1;
      f.p2.rotation.x = (f.baseCurl * 1.15) + fBreath * 1.1 + promptFocusAmount * 0.12;
    });

    rightHandData.fingers.forEach((f, idx) => {
      const fBreath = Math.sin(elapsedTime * 0.78 + idx * 0.4) * 0.03;
      f.p1.rotation.x = f.baseCurl + fBreath + promptFocusAmount * 0.1;
      f.p2.rotation.x = (f.baseCurl * 1.15) + fBreath * 1.1 + promptFocusAmount * 0.12;
    });

    renderer.render(scene, camera);
  }

  animate();
}
