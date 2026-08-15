/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { transformImage } from '../services/novaApi.js';
import { buildToolPageShell } from './ToolPageShell.js';
export function mountLiveImageToolPage(container, tool) {
  container.innerHTML = buildToolPageShell({ eyebrow: 'Image', title: `${tool.title}.`, sub: tool.desc + '.', metaLine: 'AI image transformation · PNG output', bodyId: 'mode-workspace' });
  const root = container.querySelector('#mode-workspace');
  root.innerHTML = `<div class="nm-gated-workspace"><div class="nm-gated-editor"><label class="nm-gated-upload" for="image-source-input"><input id="image-source-input" type="file" accept="image/*" required><strong>Upload source image</strong><small>PNG, JPG, or WebP</small></label>${tool.id === 'faceSwap' ? '<label class="nm-gated-upload" for="image-face-input"><input id="image-face-input" type="file" accept="image/*"><strong>Upload face reference</strong><small>Used as an additional visual reference</small></label>' : ''}<label class="nm-gated-field"><span>Instruction</span><textarea placeholder="Describe the change (optional for variations and upscale)"></textarea></label><button class="nm-gated-primary">Generate · 1 credit</button></div><div class="nm-gated-preview"><div><strong>Your result will appear here</strong><small>Upload an image and generate a real transformation.</small></div></div></div>`;
  const sourceInput = root.querySelector('#image-source-input');
  const faceInput = root.querySelector('#image-face-input');
  const button = root.querySelector('button');
  const preview = root.querySelector('.nm-gated-preview');

  const getSelectedFile = () => sourceInput?.files?.[0] ?? null;

  sourceInput?.addEventListener('change', () => {
    const file = getSelectedFile();
    if (file) {
      const url = URL.createObjectURL(file);
      const label = sourceInput.parentElement?.querySelector('strong');
      if (label) label.textContent = file.name;
      preview.innerHTML = `
        <div style="position:relative;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px">
          <img src="${url}" alt="Source preview" style="max-width:100%;max-height:80%;object-fit:contain;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.4)">
          <span style="font-size:12px;color:var(--text-secondary);font-family:var(--font-mono)">Ready for ${tool.title} · Click Generate</span>
        </div>`;
    }
  });

  button.addEventListener('click', async () => {
    const file = getSelectedFile();
    if (!file) {
      document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'error', title: 'No image selected', message: 'Please upload a source image before generating.' } }));
      sourceInput?.click();
      return;
    }

    button.disabled = true;
    button.textContent = 'Generating…';

    try {
      const data = await new Promise((ok, bad) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result).split(',')[1]);
        r.onerror = bad;
        r.readAsDataURL(file);
      });

      const { imageUrl } = await transformImage(tool.id, data, root.querySelector('textarea').value.trim());
      preview.innerHTML = `<img src="${imageUrl}" alt="Generated ${tool.title}" style="width:100%;height:100%;object-fit:cover;border-radius:11px">`;
    } catch (e) {
      button.disabled = false;
      button.textContent = 'Generate · 1 credit';
      document.dispatchEvent(new CustomEvent('toast:show',{detail:{type:'error',title:'Transformation failed',message:e?.error || 'Please try again.'}}));
    }
  });

  container.querySelector('#btn-back-discovery')?.addEventListener('click', () => document.dispatchEvent(new CustomEvent('nav:navigate',{detail:'image'})));
}
