/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/services/mobileCta.js — visibility of the fixed bottom "Start Free" bar
// (#nm-mob-cta in index.html, phones only via CSS).
//
// It is a sign-up prompt, so it only makes sense for a logged-out visitor on a
// marketing page. It is hidden for anyone signed in, and on every app view
// (studio, tools, library, settings …), where it would sit on top of the
// Generate button and the page's own content. Until the first auth check
// resolves it stays hidden, so a signed-in user never sees it flash.
import { onAuthChange } from './supabaseClient.js';
import { loadFreeDaily } from './copy.js';

let authKnown = false;
let signedIn = false;
let marketingView = true;

function apply() {
  const bar = document.getElementById('nm-mob-cta');
  if (!bar) return;
  bar.classList.toggle('is-hidden', !(authKnown && !signedIn && marketingView));
}

/** Call from the router whenever the view changes. */
export function setMobileCtaView({ marketing }) {
  marketingView = !!marketing;
  apply();
}

/** Call once at startup. Subscribes to sign-in / sign-out. */
export function initMobileCta() {
  apply(); // hidden until auth is known
  // the line under "Start dreaming" quotes the real daily allowance from the server
  loadFreeDaily().then((n) => {
    const sub = document.querySelector('.nm-mob-cta-sub');
    if (sub) sub.textContent = `${Number(n).toLocaleString('en-IN')} free stars every day, no card needed`;
  });
  onAuthChange((user) => {
    authKnown = true;
    signedIn = !!user;
    apply();
  }).catch(() => {
    // Auth unreachable: treat as signed out so the prompt still shows.
    authKnown = true;
    apply();
  });
}
