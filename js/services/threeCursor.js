/**
 * Yieno AI Platform — 3D Element Cursor
 * Interactive Three.js WebGL 3D Floating Cursor
 */

export function init3DCursor() {
  if (typeof window === 'undefined') return;
  // Disable on touch devices or reduced motion
  if (window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;

  function setup() {
    if (typeof window.THREE === 'undefined') {
      setTimeout(setup, 150);
      return;
    }

    const THREE = window.THREE;

    // Check if canvas already exists or create one
    let canvas = document.getElementById('nm-cursor-3d-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'nm-cursor-3d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
    }

    let width = window.innerWidth;
    let height = window.innerHeight;

    // Three.js Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 500;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Convert screen coordinates (px) to Three.js world space at z=0
    function screenToWorld(x, y) {
      const v = new THREE.Vector3(
        (x / width) * 2 - 1,
        -(y / height) * 2 + 1,
        0.5
      );
      v.unproject(camera);
      const dir = v.sub(camera.position).normalize();
      const distance = -camera.position.z / dir.z;
      return camera.position.clone().add(dir.multiplyScalar(distance));
    }

    // ── 3D Cursor Group ───────────────────────────────────────────
    const cursorGroup = new THREE.Group();
    scene.add(cursorGroup);
    cursorGroup.visible = false;

    // 1. Central 3D Crystal Core (Octahedron)
    const coreGeom = new THREE.OctahedronGeometry(12, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x1d1736,
      metalness: 0.9,
      roughness: 0.15,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    cursorGroup.add(coreMesh);

    // 2. Glowing Wireframe Shell
    const wireGeom = new THREE.OctahedronGeometry(12.6, 0);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    const wireMesh = new THREE.Mesh(wireGeom, wireMat);
    cursorGroup.add(wireMesh);

    // 3. Inner Pulsing Light Dot
    const dotGeom = new THREE.SphereGeometry(3.5, 16, 16);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    const dotMesh = new THREE.Mesh(dotGeom, dotMat);
    cursorGroup.add(dotMesh);

    // 4. Orbital Gyroscopic Rings
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.6,
      wireframe: true,
    });
    const ringGeom1 = new THREE.TorusGeometry(18, 0.6, 8, 36);
    const ring1 = new THREE.Mesh(ringGeom1, ringMat1);
    ring1.rotation.x = Math.PI / 3;
    cursorGroup.add(ring1);

    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.45,
      wireframe: true,
    });
    const ringGeom2 = new THREE.TorusGeometry(22, 0.5, 8, 36);
    const ring2 = new THREE.Mesh(ringGeom2, ringMat2);
    ring2.rotation.y = Math.PI / 4;
    cursorGroup.add(ring2);

    // 5. Orbiting Stardust Nodes
    const satellitesGroup = new THREE.Group();
    cursorGroup.add(satellitesGroup);

    const satGeom = new THREE.SphereGeometry(1.6, 8, 8);
    const satMat1 = new THREE.MeshBasicMaterial({ color: 0xd946ef });
    const satMat2 = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const sat1 = new THREE.Mesh(satGeom, satMat1);
    const sat2 = new THREE.Mesh(satGeom, satMat2);
    satellitesGroup.add(sat1);
    satellitesGroup.add(sat2);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x161324, 2.0);
    scene.add(ambientLight);

    const light1 = new THREE.PointLight(0x8b5cf6, 4.0, 300);
    light1.position.set(40, 40, 60);
    cursorGroup.add(light1);

    const light2 = new THREE.PointLight(0x6366f1, 3.0, 300);
    light2.position.set(-40, -30, 40);
    cursorGroup.add(light2);

    // ── Mouse & Physics State ─────────────────────────────────────
    let targetX = width / 2;
    let targetY = height / 2;
    let curX = targetX;
    let curY = targetY;
    let prevX = targetX;
    let prevY = targetY;
    let velX = 0;
    let velY = 0;
    let isHovering = false;
    let isMouseDown = false;
    let currentScale = 1.0;
    let targetScale = 1.0;
    let clock = new THREE.Clock();

    function onMouseMove(e) {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!cursorGroup.visible) cursorGroup.visible = true;
    }

    function onMouseDown() {
      isMouseDown = true;
      targetScale = 0.85;
    }

    function onMouseUp() {
      isMouseDown = false;
      targetScale = isHovering ? 1.45 : 1.0;
    }

    function onMouseLeave() {
      cursorGroup.visible = false;
    }

    function onMouseEnter() {
      cursorGroup.visible = true;
    }

    function checkHover(e) {
      const el = e.target;
      const hoverable = el?.closest?.('button, a, input, textarea, select, [role=button], [role=tab], .nm-card, .nm-deck-card, .nm-tool-card, .nm-prompt-preset-pill, .nm-style-chip');
      isHovering = !!hoverable;
      if (!isMouseDown) {
        targetScale = isHovering ? 1.45 : 1.0;
      }
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    document.addEventListener('mouseover', checkHover, { passive: true });

    function onResize() {
      width = window.innerWidth;
      height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    }
    window.addEventListener('resize', onResize);

    // ── Animation Render Loop ─────────────────────────────────────
    function animate() {
      requestAnimationFrame(animate);

      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();

      // Smooth lag / lerp towards actual mouse position
      curX += (targetX - curX) * 0.22;
      curY += (targetY - curY) * 0.22;

      velX = targetX - prevX;
      velY = targetY - prevY;
      prevX = targetX;
      prevY = targetY;

      // Project into 3D world coordinates
      const worldPos = screenToWorld(curX, curY);
      cursorGroup.position.copy(worldPos);

      // Smooth scale transition
      currentScale += (targetScale - currentScale) * 0.18;
      cursorGroup.scale.set(currentScale, currentScale, currentScale);

      // Constant rotational spin
      const rotSpeed = isHovering ? 0.045 : 0.02;
      coreMesh.rotation.y += rotSpeed;
      coreMesh.rotation.x += rotSpeed * 0.6;
      wireMesh.rotation.y += rotSpeed;
      wireMesh.rotation.x += rotSpeed * 0.6;

      ring1.rotation.z += rotSpeed * 1.4;
      ring2.rotation.x -= rotSpeed * 1.1;

      // Orbiting satellites
      sat1.position.x = Math.cos(elapsed * 3.5) * 26;
      sat1.position.y = Math.sin(elapsed * 3.5) * 26;
      sat1.position.z = Math.sin(elapsed * 2.2) * 14;

      sat2.position.x = Math.cos(elapsed * 3.5 + Math.PI) * 26;
      sat2.position.y = Math.sin(elapsed * 3.5 + Math.PI) * 26;
      sat2.position.z = Math.cos(elapsed * 2.2) * 14;

      // Dynamic tilt based on movement velocity (physics)
      const targetTiltZ = -velX * 0.018;
      const targetTiltX = velY * 0.018;
      cursorGroup.rotation.z += (targetTiltZ - cursorGroup.rotation.z) * 0.15;
      cursorGroup.rotation.x += (targetTiltX - cursorGroup.rotation.x) * 0.15;

      // Hover color brightness boost
      if (isHovering) {
        wireMat.color.setHex(0xd946ef);
        ringMat1.color.setHex(0xa855f7);
      } else {
        wireMat.color.setHex(0xa855f7);
        ringMat1.color.setHex(0x8b5cf6);
      }

      renderer.render(scene, camera);
    }

    animate();
  }

  setup();
}
