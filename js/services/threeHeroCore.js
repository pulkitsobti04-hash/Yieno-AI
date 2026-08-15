/**
 * Yieno AI Platform — 3D Hero Neural Core
 * Interactive Three.js WebGL 3D Model Animation
 */

export function initHero3DCore(container) {
  const canvas = container ? container.querySelector('#nm-hero-3d-canvas') : document.getElementById('nm-hero-3d-canvas');
  if (!canvas) return;

  // Ensure Three.js is available
  if (typeof window.THREE === 'undefined') {
    // Retry after short delay if script is still loading
    setTimeout(() => initHero3DCore(container), 200);
    return;
  }

  const THREE = window.THREE;
  const parent = canvas.parentElement;
  if (!parent) return;

  const width = parent.clientWidth || 400;
  const height = parent.clientHeight || 400;

  // Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.z = 6.2;

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x0b0a0f, 2.5);
  scene.add(ambientLight);

  const purpleLight = new THREE.PointLight(0x8b5cf6, 4.5, 20);
  purpleLight.position.set(4, 4, 5);
  scene.add(purpleLight);

  const cyanLight = new THREE.PointLight(0x6366f1, 3.5, 20);
  cyanLight.position.set(-4, -3, 4);
  scene.add(cyanLight);

  const rimLight = new THREE.PointLight(0xd946ef, 2.0, 15);
  rimLight.position.set(0, 5, -3);
  scene.add(rimLight);

  // Group container for smooth mouse rotation
  const coreGroup = new THREE.Group();
  scene.add(coreGroup);

  // 1. Central Faceted Crystal Core (Icosahedron)
  const geomCore = new THREE.IcosahedronGeometry(1.5, 1);
  const matCore = new THREE.MeshStandardMaterial({
    color: 0x161324,
    metalness: 0.9,
    roughness: 0.15,
    flatShading: true,
    wireframe: false,
  });
  const meshCore = new THREE.Mesh(geomCore, matCore);
  coreGroup.add(meshCore);

  // 2. Glowing Wireframe Overlay
  const geomWire = new THREE.IcosahedronGeometry(1.51, 1);
  const matWire = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  });
  const meshWire = new THREE.Mesh(geomWire, matWire);
  coreGroup.add(meshWire);

  // 3. Inner Glowing Energy Sphere
  const geomInner = new THREE.SphereGeometry(0.75, 24, 24);
  const matInner = new THREE.MeshBasicMaterial({
    color: 0x9333ea,
    transparent: true,
    opacity: 0.6,
  });
  const meshInner = new THREE.Mesh(geomInner, matInner);
  coreGroup.add(meshInner);

  // 4. Gyroscopic Orbital Tech Rings
  const ringMat1 = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.45,
    wireframe: true,
  });
  const ringGeom1 = new THREE.TorusGeometry(2.1, 0.02, 16, 64);
  const ring1 = new THREE.Mesh(ringGeom1, ringMat1);
  ring1.rotation.x = Math.PI / 3;
  coreGroup.add(ring1);

  const ringMat2 = new THREE.MeshBasicMaterial({
    color: 0x6366f1,
    transparent: true,
    opacity: 0.3,
    wireframe: true,
  });
  const ringGeom2 = new THREE.TorusGeometry(2.35, 0.015, 16, 64);
  const ring2 = new THREE.Mesh(ringGeom2, ringMat2);
  ring2.rotation.y = Math.PI / 4;
  coreGroup.add(ring2);

  // 5. Floating Ambient Particle Field
  const particleCount = 48;
  const particleGeom = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount * 3; i += 3) {
    const r = 2.4 + Math.random() * 1.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 2 - 1);
    particlePositions[i] = r * Math.sin(phi) * Math.cos(theta);
    particlePositions[i + 1] = r * Math.sin(phi) * Math.sin(theta);
    particlePositions[i + 2] = r * Math.cos(phi);
  }

  particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xc084fc,
    size: 0.045,
    transparent: true,
    opacity: 0.7,
  });
  const particles = new THREE.Points(particleGeom, particleMat);
  coreGroup.add(particles);

  // Interaction State
  let mouseX = 0;
  let mouseY = 0;
  let targetRotationX = 0;
  let targetRotationY = 0;
  let isVisible = true;
  let animId = null;

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    mouseX = (e.clientX - cx) / (window.innerWidth / 2);
    mouseY = (e.clientY - cy) / (window.innerHeight / 2);

    targetRotationY = mouseX * 0.85;
    targetRotationX = mouseY * 0.65;
  }

  window.addEventListener('mousemove', onMouseMove, { passive: true });

  // Handle Resize
  function onResize() {
    if (!parent) return;
    const w = parent.clientWidth || 400;
    const h = parent.clientHeight || 400;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // Pause rendering when scrolled out of view to preserve 100% battery & CPU
  const observer = new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting;
  }, { threshold: 0.05 });
  observer.observe(canvas);

  // Click pulse animation
  canvas.addEventListener('click', () => {
    gsap?.to(coreGroup.scale, {
      x: 1.15,
      y: 1.15,
      z: 1.15,
      duration: 0.25,
      yoyo: true,
      repeat: 1,
      ease: 'power2.out',
    });
  });

  // Render Loop
  let clock = new THREE.Clock();

  function animate() {
    animId = requestAnimationFrame(animate);
    if (!isVisible) return;

    const delta = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    // Constant idle rotation
    meshCore.rotation.y += 0.008;
    meshCore.rotation.x += 0.004;

    meshWire.rotation.y += 0.008;
    meshWire.rotation.x += 0.004;

    ring1.rotation.z += 0.012;
    ring2.rotation.x -= 0.009;
    particles.rotation.y -= 0.003;

    // Subtle breathing pulse on inner glow
    const pulse = 1 + Math.sin(elapsedTime * 2.5) * 0.08;
    meshInner.scale.set(pulse, pulse, pulse);

    // Smooth inertia lerp towards mouse target
    coreGroup.rotation.y += (targetRotationY - coreGroup.rotation.y) * 0.05;
    coreGroup.rotation.x += (targetRotationX - coreGroup.rotation.x) * 0.05;

    // Floating bob
    coreGroup.position.y = Math.sin(elapsedTime * 1.5) * 0.12;

    renderer.render(scene, camera);
  }

  animate();
}
