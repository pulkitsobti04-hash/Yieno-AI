/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */

// NavigationSidebar.js — Sidebar replaced by top navbar in v2.0
// setActiveNav delegates to the top navbar managed by HeaderPanel.js

const VIEW_TO_NAV = {
  discovery: 'discover',
  creator:   'studio',
  projects:  'projects',
  automation:'automation',
  pricing:   'pricing',
  billing:   'pricing',
  settings:  'pricing',
};

/**
 * mountSidebar — sidebar removed in v2.0; hides the container if present.
 * @param {HTMLElement|null} container
 */
export function mountSidebar(container) {
  if (container) container.style.display = 'none';
}

/**
 * setActiveNav — updates the active state on the top navbar links.
 * @param {string} viewId
 */
export function setActiveNav(viewId) {
  const navKey = VIEW_TO_NAV[viewId] ?? viewId;
  document.querySelectorAll('.nm-navlink').forEach(link => {
    link.classList.toggle('active', link.dataset.view === navKey);
  });
}
