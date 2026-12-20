// Lightweight rich-text editor (contenteditable + execCommand) with an HTML source mode.
// Output is always sanitised again on the server before it is stored.
import { h, esc, toast, uploadImage, promptBox } from './core.js';

export function createEditor(initialHtml = '', onChange = () => {}) {
  const area = h('div', { class: 'ed-area prose', contenteditable: 'true', spellcheck: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Content' });
  const source = h('textarea', { class: 'ed-source', hidden: true, spellcheck: 'false', 'aria-label': 'HTML source' });
  area.innerHTML = initialHtml;
  let sourceMode = false, saved = null;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* ignore */ }

  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (sel.rangeCount && area.contains(sel.anchorNode)) saved = sel.getRangeAt(0).cloneRange();
  });
  const restore = () => { area.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
  const exec = (cmd, val) => { restore(); document.execCommand(cmd, false, val); onChange(); };
  const selectedText = () => { restore(); return getSelection().toString(); };

  const btns = [
    ['H2', 'Heading 2', () => exec('formatBlock', 'h2')], ['H3', 'Heading 3', () => exec('formatBlock', 'h3')], ['¶', 'Paragraph', () => exec('formatBlock', 'p')], '|',
    [h('b', null, 'B'), 'Bold', () => exec('bold')], [h('i', null, 'I'), 'Italic', () => exec('italic')], [h('u', null, 'U'), 'Underline', () => exec('underline')], '|',
    ['• List', 'Bulleted list', () => exec('insertUnorderedList')], ['1. List', 'Numbered list', () => exec('insertOrderedList')], ['❝', 'Quote', () => exec('formatBlock', 'blockquote')], '|',
    ['Link', 'Insert link', async () => {
      const url = await promptBox('Insert link', 'URL', 'https://');
      if (!url) return;
      if (!/^(https?:\/\/|mailto:|\/|#)/i.test(url)) return toast('Links must start with https://, mailto:, / or #', 'error');
      exec('createLink', url);
    }], ['Unlink', 'Remove link', () => exec('unlink')],
    ['Image', 'Insert image', () => fileInput.click()], ['</>', 'Inline code', () => exec('insertHTML', `<code>${esc(selectedText() || 'code')}</code>`)],
    ['Code block', 'Code block', () => exec('insertHTML', `<pre><code>${esc(selectedText() || 'code')}</code></pre><p><br></p>`)], ['―', 'Horizontal rule', () => exec('insertHorizontalRule')], '|',
    ['↶', 'Undo', () => exec('undo')], ['↷', 'Redo', () => exec('redo')],
  ];
  const fileInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', hidden: true });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0]; if (!f) return;
    try {
      const url = await uploadImage(f); const alt = (await promptBox('Image description', 'Alt text (for accessibility)', '')) || '';
      exec('insertHTML', `<img src="${esc(url)}" alt="${esc(alt)}">`); toast('Image inserted', 'success');
    } catch (e) { toast(e.message, 'error'); } finally { fileInput.value = ''; }
  });

  const toolbar = h('div', { class: 'ed-toolbar', role: 'toolbar', 'aria-label': 'Formatting' });
  for (const b of btns) {
    if (b === '|') { toolbar.append(h('span', { class: 'sep' })); continue; }
    const btn = h('button', { type: 'button', title: b[1], 'aria-label': b[1] }, b[0]);
    btn.addEventListener('mousedown', (e) => e.preventDefault()); // keep selection in the editor
    btn.addEventListener('click', () => { if (!sourceMode) b[2](); });
    toolbar.append(btn);
  }
  const srcBtn = h('button', { type: 'button', class: 'push', title: 'Edit HTML source' }, 'HTML');
  srcBtn.addEventListener('click', () => {
    sourceMode = !sourceMode; srcBtn.classList.toggle('on', sourceMode);
    if (sourceMode) { source.value = area.innerHTML.replace(/(<\/(p|h[1-6]|ul|ol|li|pre|blockquote|table|figure)>)/g, '$1\n'); }
    else area.innerHTML = source.value;
    area.hidden = sourceMode; source.hidden = !sourceMode;
    toolbar.querySelectorAll('button:not(.push)').forEach((b) => { b.disabled = sourceMode; b.style.opacity = sourceMode ? .4 : ''; });
  });
  toolbar.append(srcBtn);

  area.addEventListener('input', () => onChange());
  source.addEventListener('input', () => onChange());
  area.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });

  const el = h('div', { class: 'ed' }, toolbar, area, source, fileInput);
  return {
    el,
    getHtml: () => (sourceMode ? source.value : area.innerHTML).trim().replace(/^<br>$/, ''),
    setHtml: (html) => { area.innerHTML = html; source.value = html; },
  };
}
