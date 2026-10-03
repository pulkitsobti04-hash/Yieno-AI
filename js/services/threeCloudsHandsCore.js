/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * threeCloudsHandsCore.js — Real Three.js 3D Hands & Floating Cloud Volumetrics
 *
 * Loads the real 3D hand models (hand-left.glb, hand-right.glb) downloaded into
 * /assets/models/, re-skins with ethereal cyan-rimmed PBR materials, and adds
 * floating volumetric 3D clouds and luminous particle wisps that open and disperse
 * in lockstep with the user's scroll.
 */

let _scene = null;
let _camera = null;
let _renderer = null;
let _animId = null;
let _stageGroup = null;
let _leftHandGroup = null;
let _rightHandGroup = null;
let _cloudsGroup = null;
let _particlesMesh = null;
let _scrollProgress = 0;
let _targetScroll = 0;
let _mouseX = 0;
let _mouseY = 0;
let _targetMouseX = 0;
let _targetMouseY = 0;
let _isVisible = true;
let _observer = null;
let _canvas = null;
let _ambientCloudsGroup = null;
let _ambientClouds = [];

export function updateClouds3DScroll(progress) {
  _targetScroll = Math.max(0, Math.min(1, progress));
}

export function stopClouds3DCore() {
  if (_animId) {
    cancelAnimationFrame(_animId);
    _animId = null;
  }
  if (_observer) {
    _observer.disconnect();
    _observer = null;
  }
  if (_renderer) {
    _renderer.dispose();
    _renderer = null;
  }
  if (_canvas) {
    _canvas.style.opacity = '';
    _canvas = null;
  }
  _scene = null;
  _camera = null;
  _stageGroup = null;
  _leftHandGroup = null;
  _rightHandGroup = null;
  _cloudsGroup = null;
  _ambientCloudsGroup = null;
  _ambientClouds = [];
  _particlesMesh = null;
}

export function initClouds3DCore(container) {
  stopClouds3DCore();

  const canvas = container ? container.querySelector('#nm-clouds-3d-canvas') : document.getElementById('nm-clouds-3d-canvas');
  if (!canvas) return;
  _canvas = canvas;

  const THREE = window.THREE;
  if (!THREE) {
    setTimeout(() => initClouds3DCore(container), 150);
    return;
  }

  const parent = canvas.parentElement;
  if (!parent) return;

  let width = parent.clientWidth || window.innerWidth;
  let height = parent.clientHeight || window.innerHeight;

  // 1. Scene & Camera
  _scene = new THREE.Scene();
  _camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  _camera.position.set(0, 0.4, 7.8);

  // 2. High Performance Renderer
  _renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  _renderer.setSize(width, height);
  _renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  _renderer.toneMapping = THREE.ACESFilmicToneMapping;
  _renderer.toneMappingExposure = 1.35;

  // 3. Ethereal Dreamscape Studio Lighting
  const ambientLight = new THREE.AmbientLight(0x060A14, 1.2);
  _scene.add(ambientLight);

  const leftKeyRim = new THREE.PointLight(0x6EC6FF, 9.0, 24);
  leftKeyRim.position.set(-5.5, 3.0, 2.5);
  _scene.add(leftKeyRim);

  const rightKeyRim = new THREE.PointLight(0x00D9FF, 11.0, 24);
  rightKeyRim.position.set(5.5, 3.0, 2.5);
  _scene.add(rightKeyRim);

  const topSoftKey = new THREE.DirectionalLight(0xE8F2FF, 2.2);
  topSoftKey.position.set(0, 7.0, -1.0);
  _scene.add(topSoftKey);

  const floorBounce = new THREE.PointLight(0x1E4FD6, 4.5, 16);
  floorBounce.position.set(0, -4.0, 2.0);
  _scene.add(floorBounce);

  // Core Stage Group
  _stageGroup = new THREE.Group();
  _scene.add(_stageGroup);

  // 4. Luxury Ethereal PBR Materials
  const etherealGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xE8F2FF,
    emissive: 0x00D9FF,
    emissiveIntensity: 0.18,
    metalness: 0.25,
    roughness: 0.18,
    transmission: 0.65,
    ior: 1.45,
    transparent: true,
    opacity: 0.92,
  });

  const cyanRimAccentMaterial = new THREE.MeshStandardMaterial({
    color: 0x00D9FF,
    emissive: 0x00D9FF,
    emissiveIntensity: 0.6,
    metalness: 0.5,
    roughness: 0.2,
  });

  // 5. Procedural Articulated Hands (Instant Fallback & Framework)
  function createProceduralHand(isLeft = true) {
    const handGroup = new THREE.Group();
    const side = isLeft ? -1 : 1;

    // Wrist / Forearm
    const armGeo = new THREE.CylinderGeometry(0.55, 0.7, 2.4, 16);
    const armMesh = new THREE.Mesh(armGeo, etherealGlassMaterial);
    armMesh.position.set(0, -1.5, -0.2);
    armMesh.rotation.x = -0.25;
    handGroup.add(armMesh);

    // Cyan wrist ring
    const ringGeo = new THREE.TorusGeometry(0.62, 0.035, 12, 32);
    const ringMesh = new THREE.Mesh(ringGeo, cyanRimAccentMaterial);
    ringMesh.position.set(0, -0.4, -0.1);
    ringMesh.rotation.x = Math.PI / 2;
    handGroup.add(ringMesh);

    // Palm
    const palmGeo = new THREE.BoxGeometry(1.3, 1.4, 0.42);
    const palmMesh = new THREE.Mesh(palmGeo, etherealGlassMaterial);
    palmMesh.position.set(0, 0.3, 0);
    handGroup.add(palmMesh);

    // 5 Cupped Fingers
    const fingerDefs = [
      { x: -0.55, y: -0.05, z: 0.2, len: 1.1, rotZ: -0.4, rotX: 0.6 },  // Thumb
      { x: -0.42, y: 1.05,  z: 0.05, len: 1.3, rotZ: -0.12, rotX: 0.5 }, // Index
      { x: -0.12, y: 1.15,  z: 0.0, len: 1.4, rotZ: 0.0,  rotX: 0.45 }, // Middle
      { x: 0.18,  y: 1.08,  z: -0.05, len: 1.3, rotZ: 0.12, rotX: 0.48 }, // Ring
      { x: 0.46,  y: 0.95,  z: -0.08, len: 1.1, rotZ: 0.25, rotX: 0.55 }, // Pinky
    ];

    fingerDefs.forEach(f => {
      const fGeo = new THREE.CylinderGeometry(0.12, 0.15, f.len, 12);
      const fMesh = new THREE.Mesh(fGeo, etherealGlassMaterial);
      fMesh.position.set(side * f.x, f.y, f.z);
      fMesh.rotation.z = side * f.rotZ;
      fMesh.rotation.x = f.rotX;
      handGroup.add(fMesh);

      // Fingertip glowing emitter
      const tipGeo = new THREE.SphereGeometry(0.1, 10, 10);
      const tipMesh = new THREE.Mesh(tipGeo, cyanRimAccentMaterial);
      tipMesh.position.set(side * f.x, f.y + f.len * 0.45, f.z + 0.15);
      handGroup.add(tipMesh);
    });

    return handGroup;
  }

  _leftHandGroup = createProceduralHand(true);
  _rightHandGroup = createProceduralHand(false);

  _leftHandGroup.position.set(-2.2, -0.6, 0);
  _leftHandGroup.rotation.set(0.3, 0.65, 0.25);
  _stageGroup.add(_leftHandGroup);

  _rightHandGroup.position.set(2.2, -0.6, 0);
  _rightHandGroup.rotation.set(0.3, -0.65, -0.25);
  _stageGroup.add(_rightHandGroup);

  // 6. Try to load GLTF Hands if GLTFLoader is available
  const GLTFLoaderClass = window.THREE?.GLTFLoader;
  if (GLTFLoaderClass) {
    const loader = new GLTFLoaderClass();

    loader.load('/assets/models/hand-left.glb', (gltf) => {
      if (gltf && gltf.scene) {
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.material = etherealGlassMaterial;
            child.castShadow = true;
          }
        });
        gltf.scene.scale.set(14, 14, 14);
        gltf.scene.position.set(0, 0.3, 0);
        _leftHandGroup.clear();
        _leftHandGroup.add(gltf.scene);
      }
    }, undefined, () => {});

    loader.load('/assets/models/hand-right.glb', (gltf) => {
      if (gltf && gltf.scene) {
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.material = etherealGlassMaterial;
            child.castShadow = true;
          }
        });
        gltf.scene.scale.set(14, 14, 14);
        gltf.scene.position.set(0, 0.3, 0);
        _rightHandGroup.clear();
        _rightHandGroup.add(gltf.scene);
      }
    }, undefined, () => {});

    // 6c. Load 3D Low-Poly Ambient Clouds Model (Background Drifting Clouds)
    _ambientCloudsGroup = new THREE.Group();
    _stageGroup.add(_ambientCloudsGroup);

    loader.load('/assets/models/cloud-lowpoly.glb', (gltf) => {
      if (gltf && gltf.scene) {
        // Custom low-poly dreamy material with #6EC6FF (sky blue) and #E8F2FF (icy white) tones
        const ambientCloudMat = new THREE.MeshPhysicalMaterial({
          color: 0xD8ECFF,
          emissive: 0x489BFF,
          emissiveIntensity: 0.28,
          roughness: 0.36,
          metalness: 0.04,
          transmission: 0.58,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          flatShading: true,
        });

        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.material = ambientCloudMat;
            child.castShadow = true;
          }
        });

        // 6 ambient drifting clouds placed at depth intervals across background, framing hero
        const cloudConfigs = [
          { x: -4.8, y:  1.6, z: -2.8, scale: 0.82, driftSpeedX: -0.55, driftSpeedY: 0.32, rotSpeed:  0.08 },
          { x:  4.8, y:  1.7, z: -3.0, scale: 0.88, driftSpeedX:  0.58, driftSpeedY: 0.35, rotSpeed: -0.10 },
          { x: -4.3, y: -1.5, z: -2.0, scale: 0.65, driftSpeedX: -0.42, driftSpeedY: 0.22, rotSpeed:  0.07 },
          { x:  4.4, y: -1.4, z: -2.2, scale: 0.70, driftSpeedX:  0.45, driftSpeedY: 0.26, rotSpeed: -0.08 },
          { x: -2.8, y:  3.3, z: -4.8, scale: 0.95, driftSpeedX: -0.32, driftSpeedY: 0.18, rotSpeed:  0.05 },
          { x:  2.9, y:  3.2, z: -4.5, scale: 0.92, driftSpeedX:  0.35, driftSpeedY: 0.20, rotSpeed: -0.06 },
        ];

        cloudConfigs.forEach((cfg) => {
          const clone = gltf.scene.clone(true);
          clone.position.set(cfg.x, cfg.y, cfg.z);
          clone.scale.setScalar(cfg.scale);
          clone.rotation.set(0.08, Math.random() * Math.PI * 2, -0.04);
          _ambientCloudsGroup.add(clone);
          _ambientClouds.push({
            mesh: clone,
            baseX: cfg.x,
            baseY: cfg.y,
            baseZ: cfg.z,
            scale: cfg.scale,
            driftSpeedX: cfg.driftSpeedX,
            driftSpeedY: cfg.driftSpeedY,
            rotSpeed: cfg.rotSpeed,
          });
        });
      }
    }, undefined, (err) => {
      console.warn('Ambient clouds GLB loading deferred:', err);
    });
  }

  // 7. 3D Floating Volumetric Clouds Cluster (Hovering between hands)
  _cloudsGroup = new THREE.Group();
  _cloudsGroup.position.set(0, 0.4, 0.2);
  _stageGroup.add(_cloudsGroup);

  const cloudMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xF5F8FF,
    emissive: 0x6EC6FF,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    transmission: 0.55,
    transparent: true,
    opacity: 0.88,
  });

  // Multiple merged puff spheres forming fluffy 3D cloud shapes
  const puffPositions = [
    [-0.6, 0.1, 0, 0.65],
    [0.0, 0.35, 0.1, 0.85],
    [0.7, 0.15, -0.1, 0.7],
    [-0.3, -0.2, 0.2, 0.55],
    [0.4, -0.15, 0.15, 0.6],
    [0.0, -0.1, -0.2, 0.7],
  ];

  puffPositions.forEach(([x, y, z, r]) => {
    const puffGeo = new THREE.SphereGeometry(r, 16, 16);
    const puffMesh = new THREE.Mesh(puffGeo, cloudMaterial);
    puffMesh.position.set(x, y, z);
    _cloudsGroup.add(puffMesh);
  });

  // 8. Luminous Ethereal Particle Wisps (Embers floating around clouds)
  const particleCount = 220;
  const particleGeo = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);
  const particleScales = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 4.5;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 3.5;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
    particleScales[i] = Math.random() * 0.08 + 0.03;
  }

  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: 0x00D9FF,
    size: 0.08,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
  });

  _particlesMesh = new THREE.Points(particleGeo, particleMat);
  _stageGroup.add(_particlesMesh);

  // 9. Mouse Movement Listener
  function onMouseMove(e) {
    _targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    _targetMouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
  }
  window.addEventListener('mousemove', onMouseMove, { passive: true });

  // 10. Resize Listener
  function onResize() {
    if (!parent) return;
    width = parent.clientWidth || window.innerWidth;
    height = parent.clientHeight || window.innerHeight;
    _camera.aspect = width / height;
    _camera.updateProjectionMatrix();
    _renderer.setSize(width, height);
    _renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }
  window.addEventListener('resize', onResize);

  // 11. Visibility Observer
  _observer = new IntersectionObserver((entries) => {
    _isVisible = entries[0].isIntersecting;
  }, { threshold: 0.01 });
  _observer.observe(canvas);

  // 12. Cinematic Animation Loop
  const clock = new THREE.Clock();

  function animate() {
    _animId = requestAnimationFrame(animate);
    if (!_isVisible) return;

    const elapsedTime = clock.getElapsedTime();

    // Damped smoothing
    _mouseX += (_targetMouseX - _mouseX) * 0.05;
    _mouseY += (_targetMouseY - _mouseY) * 0.05;
    _scrollProgress += (_targetScroll - _scrollProgress) * 0.08;

    // Meditative breath (6s loop)
    const breath = Math.sin(elapsedTime * 0.95);

    // Stage spatial tilting
    _stageGroup.rotation.y = _mouseX * 0.16;
    _stageGroup.rotation.x = -_mouseY * 0.12;

    // Scroll-driven hand opening & gesture evolution:
    // When scroll progress increases, hands gently expand and open outward
    const handSpread = _scrollProgress * 1.8;
    const handOpenRot = _scrollProgress * 0.45;

    _leftHandGroup.position.x = -2.2 - handSpread * 0.6;
    _leftHandGroup.position.y = -0.6 + breath * 0.04 - _scrollProgress * 0.3;
    _leftHandGroup.rotation.z = 0.25 - handOpenRot;
    _leftHandGroup.rotation.y = 0.65 - handOpenRot * 0.6;

    _rightHandGroup.position.x = 2.2 + handSpread * 0.6;
    _rightHandGroup.position.y = -0.6 + breath * 0.04 - _scrollProgress * 0.3;
    _rightHandGroup.rotation.z = -0.25 + handOpenRot;
    _rightHandGroup.rotation.y = -0.65 + handOpenRot * 0.6;

    // Cloud lifting and dispersing on scroll
    if (_cloudsGroup) {
      _cloudsGroup.position.y = 0.4 + breath * 0.08 + _scrollProgress * 1.8;
      _cloudsGroup.scale.setScalar(Math.max(0.2, 1.0 + _scrollProgress * 0.6 - _scrollProgress * _scrollProgress * 1.2));
      _cloudsGroup.rotation.y = elapsedTime * 0.15;
    }

    // Scroll-linked drift and organic floating for 3D ambient clouds:
    if (_ambientClouds && _ambientClouds.length) {
      _ambientClouds.forEach((cloud, i) => {
        const wave = Math.sin(elapsedTime * 0.75 + i * 1.4);
        const waveCos = Math.cos(elapsedTime * 0.55 + i * 1.1);

        // Scroll-driven drift: clouds separate and drift outwards and upwards with parallax
        const scrollDriftX = _scrollProgress * cloud.driftSpeedX * 3.2;
        const scrollDriftY = _scrollProgress * cloud.driftSpeedY * 3.6;

        cloud.mesh.position.x = cloud.baseX + scrollDriftX + wave * 0.12;
        cloud.mesh.position.y = cloud.baseY + scrollDriftY + waveCos * 0.10;
        cloud.mesh.rotation.y += cloud.rotSpeed * 0.012;
        cloud.mesh.rotation.z = wave * 0.04;
      });
    }

    // Particle swirl
    if (_particlesMesh) {
      _particlesMesh.rotation.y = elapsedTime * 0.08;
      _particlesMesh.rotation.x = breath * 0.05;
    }

    // Fade 3D stage gently at finale so hands dissolve smoothly before unpinning
    if (_canvas) {
      const stageFade = _scrollProgress > 0.86 ? Math.max(0, 1 - (_scrollProgress - 0.86) * 7.5) : 1;
      _canvas.style.opacity = stageFade.toFixed(3);
    }

    _renderer.render(_scene, _camera);
  }

  animate();
}
