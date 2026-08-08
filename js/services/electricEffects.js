/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// Lightweight, desktop-only electric cursor trail and landing-section
// power-on treatment. Kept separate from the WebGL field so either effect
// can gracefully fail without affecting navigation or generation flows.

function desktopEligible() {
  return !matchMedia('(hover: none)').matches
    && !matchMedia('(prefers-reduced-motion: reduce)').matches
    && (navigator.hardwareConcurrency || 8) > 4;
}

export function initElectricEffects() {
  if (window.__nmElectricEffects || !desktopEligible()) return;
  const canvas = document.getElementById('nm-trail');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  window.__nmElectricEffects = true;

  let width = 0, height = 0, rafId = 0, running = !document.hidden;
  let points = [];
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth; height = innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const frame = () => {
    rafId = 0;
    if (!running) return;
    ctx.clearRect(0, 0, width, height);
    for (let i = 1; i < points.length; i++) {
      const previous = points[i - 1];
      const current = points[i];
      const alpha = current.life * 0.42;
      ctx.strokeStyle = `rgba(139,92,246,${alpha})`;
      ctx.lineWidth = Math.max(0.5, current.life * 2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(current.x + (Math.random() - 0.5) * 1.5, current.y + (Math.random() - 0.5) * 1.5);
      ctx.stroke();
      current.life *= 0.9;
    }
    points = points.filter(point => point.life > 0.06);
    rafId = requestAnimationFrame(frame);
  };
  const onVisibility = () => {
    running = !document.hidden;
    if (running && !rafId) rafId = requestAnimationFrame(frame);
  };
  addEventListener('resize', resize, { passive: true });
  addEventListener('mousemove', event => {
    points.push({ x: event.clientX, y: event.clientY, life: 1 });
    if (points.length > 16) points.shift();
  }, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  if (running) rafId = requestAnimationFrame(frame);
}

export function initSectionFlicker(container) {
  if (!desktopEligible() || !container || !('IntersectionObserver' in window)) return;
  const sections = container.querySelectorAll('.nm-sample-strip, .nm-how-section');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('nm-power-on');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.18 });
  sections.forEach(section => observer.observe(section));
}
