/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 * Version: 3.0.0
 *
 * This software is the confidential and proprietary
 * information of Yieno AI. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 */
// js/services/toastManager.js — Global toast notification service

const ICONS = {
  success: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  error:   `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  warning: `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  info:    `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};

let _root = null;

function getRoot() {
  if (!_root) _root = document.getElementById('toast-root');
  return _root;
}

export function formatToastText(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Error) return val.message || 'An error occurred';
  if (Array.isArray(val)) {
    return val.map(formatToastText).filter(Boolean).join('; ');
  }
  if (typeof val === 'object') {
    if (typeof val.message === 'string') return val.message;
    if (typeof val.error === 'string') return val.error;
    if (typeof val.error === 'object' && val.error !== null) return formatToastText(val.error);
    if (typeof val.msg === 'string') return val.msg;
    if (Array.isArray(val.detail)) return formatToastText(val.detail);
    if (typeof val.detail === 'string') return val.detail;
    try {
      const str = JSON.stringify(val);
      return str === '{}' ? 'An unexpected error occurred' : str;
    } catch {
      return String(val);
    }
  }
  return String(val);
}

/**
 * Show a toast notification.
 * @param {{ type?: 'success'|'error'|'warning'|'info', title?: string, message?: string, duration?: number }} opts
 */
export function showToast({ type = 'info', title = '', message = '', duration = 4000 } = {}) {
  const root = getRoot();
  if (!root) return;

  const safeTitle = formatToastText(title);
  const safeMessage = formatToastText(message);

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    ${ICONS[type] ?? ICONS.info}
    <div class="toast-body">
      ${safeTitle   ? `<div class="toast-title">${safeTitle}</div>`   : ''}
      ${safeMessage ? `<div class="toast-msg">${safeMessage}</div>`   : ''}
    </div>`;

  el.addEventListener('click', () => dismiss(el));

  root.appendChild(el);

  setTimeout(() => dismiss(el), duration);
}

function dismiss(el) {
  if (!el.isConnected) return;
  el.classList.add('removing');
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

/**
 * Listen for the global toast:show custom event so any component can
 * fire `document.dispatchEvent(new CustomEvent('toast:show', { detail: {...} }))`.
 */
export function initToastListener() {
  document.addEventListener('toast:show', (e) => showToast(e.detail));
}
