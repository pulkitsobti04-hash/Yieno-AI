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
let _ambientCloudsGroup = null;
let _ambientClouds = [];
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

  // 4. Subtle 3D Ambient Clouds (Framing the deep background)
  _ambientCloudsGroup = new THREE.Group();
  _stageGroup.add(_ambientCloudsGroup);

  const GLTFLoaderClass = window.THREE?.GLTFLoader;
  if (GLTFLoaderClass) {
    const loader = new GLTFLoaderClass();

    loader.load('/assets/models/cloud-lowpoly.glb', (gltf) => {
      if (gltf && gltf.scene) {
        // Soft, distant, translucent dreamy material with #6EC6FF and #E8F2FF tones
        const ambientCloudMat = new THREE.MeshPhysicalMaterial({
          color: 0xD8ECFF,
          emissive: 0x3080EA,
          emissiveIntensity: 0.16,
          roughness: 0.45,
          metalness: 0.02,
          transmission: 0.72,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          flatShading: true,
        });

        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.material = ambientCloudMat;
            child.castShadow = false;
          }
        });

        // 3 distant ambient drifting clouds framing the stage from the far background
        const cloudConfigs = [
          { x: -5.4, y:  2.2, z: -5.8, scale: 0.50, driftSpeedX: -0.22, driftSpeedY: 0.14, rotSpeed:  0.04 },
          { x:  5.4, y:  2.0, z: -6.0, scale: 0.54, driftSpeedX:  0.24, driftSpeedY: 0.16, rotSpeed: -0.05 },
          { x:  0.0, y:  4.2, z: -7.2, scale: 0.60, driftSpeedX:  0.05, driftSpeedY: 0.12, rotSpeed:  0.03 },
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

  // 5. Subtle Stardust Motes (Gentle ambient depth)
  const particleCount = 45;
  const particleGeo = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * 8.0;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 6.0;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.0 - 1.5;
  }

  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: 0x6EC6FF,
    size: 0.04,
    transparent: true,
    opacity: 0.40,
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
    _stageGroup.rotation.y = _mouseX * 0.10;
    _stageGroup.rotation.x = -_mouseY * 0.06;

    // Scroll-linked drift and organic floating for 3D ambient clouds:
    if (_ambientClouds && _ambientClouds.length) {
      _ambientClouds.forEach((cloud, i) => {
        const wave = Math.sin(elapsedTime * 0.75 + i * 1.4);
        const waveCos = Math.cos(elapsedTime * 0.55 + i * 1.1);

        // Scroll-driven drift: clouds separate and drift outwards and upwards with parallax
        const scrollDriftX = _scrollProgress * cloud.driftSpeedX * 2.8;
        const scrollDriftY = _scrollProgress * cloud.driftSpeedY * 3.2;

        cloud.mesh.position.x = cloud.baseX + scrollDriftX + wave * 0.10;
        cloud.mesh.position.y = cloud.baseY + scrollDriftY + waveCos * 0.08;
        cloud.mesh.rotation.y += cloud.rotSpeed * 0.010;
        cloud.mesh.rotation.z = wave * 0.03;
      });
    }

    // Particle swirl
    if (_particlesMesh) {
      _particlesMesh.rotation.y = elapsedTime * 0.05;
      _particlesMesh.rotation.x = breath * 0.03;
    }

    // Fade 3D stage gently at finale so everything dissolves smoothly before unpinning
    if (_canvas) {
      const stageFade = _scrollProgress > 0.88 ? Math.max(0, 1 - (_scrollProgress - 0.88) * 8.0) : 1;
      _canvas.style.opacity = stageFade.toFixed(3);
    }

    _renderer.render(_scene, _camera);
  }

  animate();
}
