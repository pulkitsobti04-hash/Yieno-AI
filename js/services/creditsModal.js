/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/creditsModal.js — the out-of-credits state. Real, dismissible,
// not a dead end: explains when free credits come back AND offers real
// credit packs via Razorpay (api/billing.js (?action=create-order), api/billing.js (?action=verify-payment)) —
// or chat, which costs 0 credits, as a free alternative in the meantime.
import { CREDIT_PACKS, buyCreditPack } from './payments.js';
import { getCurrentUser } from './supabaseClient.js';
import { loadVideoPricing, applyPricingLabels } from './videoPricing.js';

let modalEl = null;

function packCard(pack) {
  return `
    <div class="nm-pack-card">
      <div class="nm-pack-credits">${pack.credits}<span> credits</span></div>
      <div class="nm-pack-images">≈ ${pack.images || pack.credits} images<span class="js-pack-videos" data-pack-credits="${pack.credits}"></span></div>
      <div class="nm-pack-price">${pack.label}</div>
      <button class="btn btn-primary nm-pack-buy" data-pack="${pack.id}" type="button">Top up ${pack.label}</button>
    </div>`;
}

export function showOutOfCreditsModal() {
  if (modalEl) return; // already showing
  const root = document.createElement('div');
  root.className = 'nm-credits-modal-backdrop';
  root.innerHTML = `
    <div class="nm-credits-modal nm-credits-modal--wide" role="dialog" aria-modal="true" aria-label="Out of credits">
      <button class="nm-credits-modal-close" id="nm-credits-modal-close" type="button" aria-label="Close">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <h3>You're out of credits</h3>
      <p>Free credits reset daily at midnight UTC — or top up now. Credits never expire.</p>
      <div class="nm-pack-grid">${CREDIT_PACKS.slice(0, 3).map(packCard).join('')}</div>
      <button class="nm-credits-modal-chat" id="nm-credits-modal-chat" type="button">Or open chat — always free →</button>
    </div>`;
  document.body.appendChild(root);
  modalEl = root;
  applyPricingLabels(root); // instant if the price table is already cached
  loadVideoPricing().then(() => applyPricingLabels(root)).catch(() => {});

  const close = () => {
    root.remove();
    modalEl = null;
  };
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  root.querySelector('#nm-credits-modal-close')?.addEventListener('click', close);
  root.querySelector('#nm-credits-modal-chat')?.addEventListener('click', () => {
    close();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'chat' }));
  });

  root.querySelectorAll('.nm-pack-buy').forEach(btn => {
    btn.addEventListener('click', async () => {
      const packId = btn.dataset.pack;
      const allButtons = [...root.querySelectorAll('.nm-pack-buy')];
      allButtons.forEach(b => { b.disabled = true; });
      const defaultText = btn.textContent;
      btn.textContent = 'Opening…';

      try {
        const user = await getCurrentUser();
        const result = await buyCreditPack(packId, { email: user?.email });
        close();
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: {
            type: 'success',
            title: `${result.credits} credits added`,
            message: result.balance != null ? `New balance: ${result.balance} credits.` : undefined,
          },
        }));
        document.dispatchEvent(new CustomEvent('credits:updated', { detail: result }));
      } catch (err) {
        if (err?.dismissed) {
          // User closed Razorpay's own checkout — not an error, just cancelled.
        } else if (err?.needsAuth) {
          document.dispatchEvent(new CustomEvent('auth:open'));
        } else {
          document.dispatchEvent(new CustomEvent('toast:show', {
            detail: { type: 'error', title: 'Purchase failed', message: err?.error || 'Please try again.' },
          }));
        }
      } finally {
        allButtons.forEach(b => { b.disabled = false; });
        btn.textContent = defaultText;
      }
    });
  });
}
