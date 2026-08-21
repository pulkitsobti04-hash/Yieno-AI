/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ChatPanel.js — Yieno AI assistant chat, streamed from /api/chat (Groq).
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

function formatMarkdown(text) {
  if (!text) return '';
  let html = escapeHtml(text);

  // Format code blocks ```code```
  html = html.replace(/```(?:[a-zA-Z]*\n)?([\s\S]*?)```/g, (_, code) => {
    return `<div class="chat-code-block"><pre><code>${code.trim()}</code></pre></div>`;
  });

  // Format inline code `code`
  html = html.replace(/`([^`]+)`/g, '<code class="chat-inline-code">$1</code>');

  // Format bold **text**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Format blockquotes / prompts
  html = html.replace(/^>\s+(.*)$/gm, '<blockquote class="chat-quote">$1</blockquote>');

  // Format bullet items
  html = html.replace(/^[•\-\*]\s+(.*)$/gm, '<li class="chat-list-item">$1</li>');
  html = html.replace(/((?:<li class="chat-list-item">.*?<\/li>\s*)+)/g, '<ul class="chat-list">$1</ul>');

  // Format paragraphs
  const paragraphs = html.split(/\n\n+/);
  return paragraphs.map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<ul') || trimmed.startsWith('<div class="chat-code-block"') || trimmed.startsWith('<blockquote')) {
      return trimmed;
    }
    return `<p class="chat-p">${trimmed.replace(/\n/g, '<br>')}</p>`;
  }).join('');
}

function buildPage() {
  return `
    <section class="nm-chat-page">
      <div class="nm-chat-header">
        <div class="badge appear appear--pop">
          <svg class="badge-star" viewBox="0 0 24 24">
            <path d="M12 2.6C12.55 2.6 12.88 3.15 13.08 4.7c.62 4.7 1.52 5.6 6.22 6.22 1.55.2 2.1.53 2.1 1.08s-.55.88-2.1 1.08c-4.7.62-5.6 1.52-6.22 6.22-.2 1.55-.53 2.1-1.08 2.1s-.88-.55-1.08-2.1c-.62-4.7-1.52-5.6-6.22-6.22C3.15 12.88 2.6 12.55 2.6 12s.55-.88 2.1-1.08c4.7-.62 5.6-1.52 6.22-6.22C11.12 3.15 11.45 2.6 12 2.6Z" />
          </svg>
          <span>Neural Creative Assistant • Free 0 Credits</span>
        </div>
        <h1 class="nm-chat-title">
          Yieno AI <em>Studio Assistant</em>
        </h1>
        <p class="nm-chat-sub">Ask anything about prompt engineering, style mixing, camera choreography, or platform features.</p>
      </div>
      <div class="nm-chat-window" id="nm-chat-window" aria-live="polite"></div>
      <div class="nm-chat-helper-chips">
        ${HELPER_CHIPS.map(c => `<button type="button" class="prompt-chip" data-chat-chip="${c.replace(/"/g, '&quot;')}">${c}</button>`).join('')}
      </div>
      <form class="nm-chat-input-row" id="nm-chat-form">
        <input class="nm-chat-input" id="nm-chat-input" type="text"
          placeholder="Ask for prompt ideas, camera motions, or creative workflows…" autocomplete="off" />
        <button class="nm-chat-stop" id="nm-chat-stop" type="button" style="display:none">Stop</button>
        <button class="nm-chat-send btn-solid" id="nm-chat-send" type="submit"><span class="nm-surge" aria-hidden="true"></span>Send</button>
      </form>
    </section>`;
}

function appendMessage(window_, role, text) {
  const el = document.createElement('div');
  el.className = `nm-chat-msg nm-chat-msg--${role}`;
  el.innerHTML = `<div class="nm-chat-bubble">${role === 'user' ? escapeHtml(text) : formatMarkdown(text)}</div>`;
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
        bubble.innerHTML = formatMarkdown(reply);
        window_.scrollTop = window_.scrollHeight;
      }, controller.signal);
      history.push({ role: 'assistant', content: reply });
    } catch (err) {
      if (err?.name === 'AbortError') {
        bubble.innerHTML = formatMarkdown(reply || '(stopped)');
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
    appendMessage(window_, 'assistant', "Hi! I'm your Yieno AI assistant. Ask me anything about creating images, videos, voiceovers, or improving your prompts!");
  }
}
