/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ChatPanel.js — Yieno AI assistant chat, streamed from
// /api/chat (Groq). Vanilla JS, no framework.
import { streamChat } from '../services/novaApi.js';

let history = []; // [{role, content}]
let controller = null;

// Quiet suggestions above the input — makes an empty chat feel useful
// instead of a blank box. Click inserts text into the input; it doesn't
// send, so the user can still edit before submitting.
const HELPER_CHIPS = [
  'Improve my prompt',
  'Ideas for a product shot',
  'How do credits work?',
];

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function buildPage() {
  return `
    <section class="nm-chat-page">
      <div class="nm-chat-header">
        <h1>Yieno AI Assistant <span class="nm-chat-free-badge">Free — 0 credits</span></h1>
        <p>Ask for help using Yieno AI, or get help writing a great generation prompt.</p>
      </div>
      <div class="nm-chat-window" id="nm-chat-window" aria-live="polite"></div>
      <div class="nm-chat-helper-chips">
        ${HELPER_CHIPS.map(c => `<button type="button" class="prompt-chip" data-chat-chip="${c.replace(/"/g, '&quot;')}">${c}</button>`).join('')}
      </div>
      <form class="nm-chat-input-row" id="nm-chat-form">
        <input class="nm-chat-input" id="nm-chat-input" type="text"
          placeholder="Ask Yieno AI anything…" autocomplete="off" />
        <button class="nm-chat-stop" id="nm-chat-stop" type="button" style="display:none">Stop</button>
        <button class="nm-chat-send" id="nm-chat-send" type="submit"><span class="nm-surge" aria-hidden="true"></span>Send</button>
      </form>
    </section>`;
}

function appendMessage(window_, role, text) {
  const el = document.createElement('div');
  el.className = `nm-chat-msg nm-chat-msg--${role}`;
  el.innerHTML = `<div class="nm-chat-bubble">${escapeHtml(text)}</div>`;
  window_.appendChild(el);
  window_.scrollTop = window_.scrollHeight;
  return el.querySelector('.nm-chat-bubble');
}

function appendError(window_, message) {
  const el = document.createElement('div');
  el.className = 'nm-chat-msg nm-chat-msg--error';
  el.innerHTML = `<div class="nm-chat-bubble">${escapeHtml(message)}</div>`;
  window_.appendChild(el);
  window_.scrollTop = window_.scrollHeight;
}

function setSending(container, sending) {
  const send = container.querySelector('#nm-chat-send');
  send.disabled = sending;
  send.classList.toggle('is-charging', sending);
  container.querySelector('#nm-chat-input').disabled = sending;
  container.querySelector('#nm-chat-stop').style.display = sending ? '' : 'none';
}

function bindEvents(container) {
  const form   = container.querySelector('#nm-chat-form');
  const input  = container.querySelector('#nm-chat-input');
  const window_ = container.querySelector('#nm-chat-window');
  const stopBtn = container.querySelector('#nm-chat-stop');

  stopBtn.addEventListener('click', () => {
    controller?.abort();
  });

  container.querySelectorAll('[data-chat-chip]').forEach(chip => {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.chatChip;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    history.push({ role: 'user', content: text });
    appendMessage(window_, 'user', text);
    input.value = '';
    setSending(container, true);

    const bubble = appendMessage(window_, 'assistant', '');
    let reply = '';
    controller = new AbortController();

    try {
      await streamChat(history, (token) => {
        reply += token;
        bubble.textContent = reply;
        window_.scrollTop = window_.scrollHeight;
      }, controller.signal);
      history.push({ role: 'assistant', content: reply });
    } catch (err) {
      if (err?.name === 'AbortError') {
        bubble.textContent = reply || '(stopped)';
        if (reply) history.push({ role: 'assistant', content: reply });
      } else if (err?.needsAuth) {
        bubble.closest('.nm-chat-msg')?.remove();
        history.pop(); // don't keep the unanswered user message in history
        document.dispatchEvent(new CustomEvent('auth:open'));
      } else {
        bubble.closest('.nm-chat-msg')?.remove();
        appendError(window_, err?.error || 'Chat is unavailable right now. Please try again.');
      }
    } finally {
      controller = null;
      setSending(container, false);
      input.focus();
    }
  });
}

export function mountChat(container) {
  container.innerHTML = buildPage();
  bindEvents(container);

  const window_ = container.querySelector('#nm-chat-window');
  history.forEach(m => appendMessage(window_, m.role, m.content));
  if (!history.length) {
    appendMessage(window_, 'assistant', "Hi! I'm the Yieno AI assistant. Ask me anything about the platform, or paste a rough idea and I'll help turn it into a great prompt.");
  }
}
