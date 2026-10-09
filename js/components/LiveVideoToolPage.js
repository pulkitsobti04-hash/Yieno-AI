/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/LiveVideoToolPage.js — the page behind the video tools that are not
// built yet (Smart Shot, Edit Video, Motion Sync, Lip Sync, Relight). Their rows on
// the /video hub are marked "Coming soon" and do nothing when clicked, so this page
// is only reached by typing the address. It says plainly that the tool is not
// available and points at the two that are: no form, no preview, no price.
//
// (Text to Video and Image to Video have their own studio, VideoStudio.js.)

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function mountLiveVideoToolPage(container, tool) {
  container.innerHTML = `
    <div class="nm-stub-page view-enter">
      <span class="nm-stub-pill">Coming soon</span>
      <h1>${esc(tool.title)}</h1>
      <p>${esc(tool.desc)} This tool isn’t available yet. Text to Video and Image to Video are live now.</p>
      <button class="nm-stub-back" data-view="video" type="button">&#8592; Back to Video</button>
    </div>`;

  container.querySelector('.nm-stub-back')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video' }));
  });
}
