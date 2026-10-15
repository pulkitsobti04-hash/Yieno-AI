import './style.css';
import liquidGL from 'liquid-gl';

function initLiquidGlass() {
  liquidGL({
    target: '.liquid-card',
    snapshot: 'body',
    resolution: 2.0,
    refraction: 0.02,
    bevelDepth: 0.1,
    frost: 0,
    specular: true,
    shadow: true,
    draggable: true,
    interaction: 'fluid',
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLiquidGlass);
} else {
  initLiquidGlass();
}
