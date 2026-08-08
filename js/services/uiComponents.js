/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/uiComponents.js — shared JS behaviour for the base components
// defined in css/styles.css's "BASE COMPONENTS" section (.nm-select,
// .nm-segmented). One implementation of open/close/keyboard-nav/sliding-pill
// math instead of every page hand-rolling its own, so all custom selects and
// segmented controls behave identically.

let openSelect = null; // at most one .nm-select open at a time across the page

function closeOpenSelect() {
  if (!openSelect) return;
  openSelect.root.classList.remove('open');
  openSelect.root.setAttribute('aria-expanded', 'false');
  openSelect = null;
}

document.addEventListener('click', (e) => {
  if (!openSelect) return;
  if (openSelect.root.contains(e.target)) return;
  closeOpenSelect();
}, { capture: true });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openSelect) closeOpenSelect();
});

/**
 * Renders a custom (non-native) select into `container` and wires its
 * open/close/keyboard/selection behaviour.
 *
 * @param {HTMLElement} container
 * @param {{
 *   options: Array<{ value: string, label: string }>,
 *   value?: string,
 *   ariaLabel: string,
 *   onChange: (value: string) => void,
 *   className?: string,
 * }} config
 * @returns {{ setValue(value: string): void }}
 */
export function mountSelect(container, { options, value, ariaLabel, onChange, className }) {
  let current = value ?? options[0]?.value;
  let highlightIndex = Math.max(0, options.findIndex(o => o.value === current));

  const root = document.createElement('div');
  root.className = className ? `nm-select ${className}` : 'nm-select';
  root.setAttribute('role', 'listbox');
  root.setAttribute('aria-label', ariaLabel);
  root.setAttribute('aria-expanded', 'false');

  function currentLabel() {
    return options.find(o => o.value === current)?.label ?? '';
  }

  function renderOptions() {
    return options.map((opt, i) => `
      <div class="nm-select-option${i === highlightIndex ? ' highlighted' : ''}"
        role="option" data-value="${opt.value}" aria-selected="${opt.value === current}">
        ${opt.label}
      </div>`).join('');
  }

  root.innerHTML = `
    <button type="button" class="nm-select-trigger" aria-haspopup="listbox">
      <span class="nm-select-trigger-label">${currentLabel()}</span>
      <svg class="nm-select-trigger-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </button>
    <div class="nm-select-listbox">${renderOptions()}</div>`;

  container.innerHTML = '';
  container.appendChild(root);

  const trigger = root.querySelector('.nm-select-trigger');
  const listbox = root.querySelector('.nm-select-listbox');
  const label = root.querySelector('.nm-select-trigger-label');

  function open() {
    if (openSelect && openSelect.root !== root) closeOpenSelect();
    root.classList.add('open');
    root.setAttribute('aria-expanded', 'true');
    openSelect = { root, close: closeOpenSelect };
  }

  function select(newValue) {
    current = newValue;
    highlightIndex = options.findIndex(o => o.value === current);
    label.textContent = currentLabel();
    listbox.querySelectorAll('.nm-select-option').forEach(el => {
      el.setAttribute('aria-selected', String(el.dataset.value === current));
    });
    onChange(current);
  }

  trigger.addEventListener('click', () => {
    if (root.classList.contains('open')) closeOpenSelect();
    else open();
  });

  listbox.querySelectorAll('.nm-select-option').forEach(el => {
    el.addEventListener('click', () => {
      select(el.dataset.value);
      closeOpenSelect();
    });
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (!root.classList.contains('open')) { e.preventDefault(); open(); return; }
      e.preventDefault();
      select(options[highlightIndex].value);
      closeOpenSelect();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!root.classList.contains('open')) { open(); return; }
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      highlightIndex = (highlightIndex + dir + options.length) % options.length;
      listbox.querySelectorAll('.nm-select-option').forEach((el, i) => {
        el.classList.toggle('highlighted', i === highlightIndex);
      });
      listbox.children[highlightIndex]?.scrollIntoView({ block: 'nearest' });
    }
  });

  return {
    setValue(newValue) { select(newValue); },
  };
}

/**
 * Renders a segmented control (sliding-pill tab group) into `container`.
 *
 * @param {HTMLElement} container
 * @param {{
 *   items: Array<{ value: string, label: string }>,
 *   value?: string,
 *   onChange: (value: string) => void,
 * }} config
 * @returns {{ setValue(value: string): void }}
 */
export function mountSegmented(container, { items, value, onChange }) {
  let current = value ?? items[0]?.value;

  const root = document.createElement('div');
  root.className = 'nm-segmented';
  root.setAttribute('role', 'tablist');
  root.innerHTML = `
    <span class="nm-segmented-pill" aria-hidden="true"></span>
    ${items.map(item => `
      <button type="button" class="nm-segmented-item" role="tab"
        data-value="${item.value}" aria-selected="${item.value === current}">${item.label}</button>`).join('')}`;

  container.innerHTML = '';
  container.appendChild(root);

  const pill = root.querySelector('.nm-segmented-pill');

  function slidePill() {
    const active = root.querySelector('.nm-segmented-item[aria-selected="true"]');
    if (!active) return;
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.transform = `translateX(${active.offsetLeft - 3}px)`;
  }

  function select(newValue) {
    current = newValue;
    root.querySelectorAll('.nm-segmented-item').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.value === current));
    });
    slidePill();
    onChange(current);
  }

  root.querySelectorAll('.nm-segmented-item').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.value === current) return;
      select(btn.dataset.value);
    });
  });

  // Layout isn't settled until the control is actually in the DOM with
  // real dimensions — one rAF after mount is enough for the pill's first
  // measurement to land on the real widths instead of 0.
  requestAnimationFrame(slidePill);
  window.addEventListener('resize', slidePill);

  return {
    setValue(newValue) { select(newValue); },
  };
}
