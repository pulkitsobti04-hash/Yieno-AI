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
  'Which tool should I use?',
  'Help me describe a memory',
  'How do stars work?',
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
    <section class="nm-chat-page nm-dsn">
      <div class="nm-chat-header">
        <span class="nm-chat-avatar" aria-hidden="true">✧</span>
        <div class="nm-chat-header-text">
          <h1>Guide <span class="nm-chat-free-badge">Free</span></h1>
          <p>Not sure how to describe it? Tell me in your own words.</p>
        </div>
      </div>
      <div class="nm-chat-window" id="nm-chat-window" role="log" aria-label="Conversation" aria-live="polite"></div>
      <div class="nm-chat-helper-chips">
        ${HELPER_CHIPS.map(c => `<button type="button" class="prompt-chip nm-d-chip nm-d-chip--sm" data-chat-chip="${c.replace(/"/g, '&quot;')}">${c}</button>`).join('')}
      </div>
      <form class="nm-chat-input-row" id="nm-chat-form" aria-label="Ask the Guide">
        <label class="nm-sr" for="nm-chat-input">Message</label>
        <input class="nm-chat-input" id="nm-chat-input" type="text"
          placeholder="What's on your mind?" autocomplete="off" />
        <button class="nm-chat-stop" id="nm-chat-stop" type="button" style="display:none">Stop</button>
        <button class="nm-chat-send nm-d-btn nm-d-btn--gold" id="nm-chat-send" type="submit">Send</button>
      </form>
      <span class="nm-chat-note">The Guide can make mistakes — trust your own eyes.</span>
    </section>`;
}

// A reply that quotes a ready-to-use description gets a shortcut into Create Image.
function extractPrompt(text) {
  if (!text) return '';
  const m = text.match(/[“"]([^”"\n]{24,600})[”"]/) || text.match(/^>\s+(.{24,600})$/m);
  return m ? m[1].trim() : '';
}

function appendMessage(window_, role, text) {
  const el = document.createElement('div');
  el.className = `nm-chat-msg nm-chat-msg--${role}`;
  el.innerHTML = `<div class="nm-chat-bubble">${role === 'user' ? escapeHtml(text) : formatMarkdown(text)}</div>`;
  window_.appendChild(el);
  window_.scrollTop = window_.scrollHeight;
  if (role === 'assistant') addPromptAction(el, text);
  return el.querySelector('.nm-chat-bubble');
}

function addPromptAction(el, text) {
  el.querySelector('.nm-chat-action')?.remove();
  const prompt = extractPrompt(text);
  if (!prompt) return;
  const a = document.createElement('button');
  a.type = 'button';
  a.className = 'nm-chat-action';
  a.textContent = 'Use these words in Create Image →';
  a.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-create', initialPrompt: prompt } }));
  });
  el.appendChild(a);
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
      addPromptAction(bubble.closest('.nm-chat-msg'), reply);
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

export function mountChat(container, options = {}) {
  container.innerHTML = buildPage();
  bindEvents(container);

  const window_ = container.querySelector('#nm-chat-window');
  history.forEach(m => appendMessage(window_, m.role, m.content));
  if (!history.length) {
    appendMessage(window_, 'assistant', "Hi, I’m the Yieno Guide. Tell me what you’re imagining — even if it’s messy. I’ll turn it into words Yieno understands and help you pick the right tool.");
  }
  if (options?.initialPrompt) {
    const input = container.querySelector('#nm-chat-input');
    if (input) {
      input.value = options.initialPrompt;
      input.focus();
    }
  }
}
