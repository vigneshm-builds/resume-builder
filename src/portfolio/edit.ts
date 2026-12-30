import type { SectionKey } from './model';
import { SECTIONS } from './model';

export type Action = { do: 'add' | 'up' | 'down' | 'remove' | 'line' | 'picture'; section: SectionKey; id: string };
interface Handlers { onText(path: string, value: string): void; onAction(a: Action): void }

const STYLE = `
[data-edit] { cursor: text; border-radius: 3px; outline: 2px dashed transparent; outline-offset: 4px; transition: outline-color .15s; min-width: 2.5rem; min-height: 1em; }
[data-edit]:hover { outline-color: color-mix(in srgb, currentColor 45%, transparent); }
[data-edit]:focus { outline: 3px solid #ff4a1c; }
[data-edit]:empty::after { content: attr(data-hint); }
@media (prefers-reduced-motion: reduce) { [data-edit] { transition: none; } }
.edit-link { font-size: .9375rem; overflow-wrap: anywhere; }
.edit-tools { grid-column: 1 / -1; }
.edit-tools, .edit-add { display: flex; flex-wrap: wrap; gap: .375rem; margin-top: 1rem !important; font: 600 .875rem/1.2 system-ui, sans-serif; pointer-events: auto; }
.edit-tools button, .edit-add button { min-height: 2.5rem; padding: .375rem .75rem; border: 1.5px solid #87919d; border-radius: 8px; background: #fff; color: #1c232c; font: inherit; cursor: pointer; }
.edit-tools button:hover, .edit-add button:hover { border-color: #1c232c; background: #f0f2f4; }
.edit-tools :focus-visible, .edit-add :focus-visible { outline: 3px solid #c23408; outline-offset: 2px; }
.edit-tools button:disabled { opacity: .4; cursor: default; }
.stops > [data-add] { margin-top: -48vh; }
.edit-note { opacity: .8; }
@media (max-width: 859px) { .edit-tools button, .edit-add button { min-height: 2.75rem; } }
`;

/** Makes the page inside the preview editable. The page itself has no editing code, so a downloaded website stays clean. */
export function makeEditable(doc: Document, { onText, onAction }: Handlers) {
  const style = doc.createElement('style'); style.textContent = STYLE; doc.head.append(style);
  const button = (label: string, name: string, act: () => void, off = false) => {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', name); b.disabled = off; b.addEventListener('click', act); return b;
  };
  for (const el of doc.querySelectorAll<HTMLElement>('[data-edit]')) {
    el.contentEditable = 'plaintext-only';
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.tabIndex = 0; el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', el.dataset.hint!); el.spellcheck = true;
    el.addEventListener('input', () => {
      const value = el.textContent ?? '';
      // Browsers leave a line break behind, which would hide the hint
      if (!value.trim()) el.textContent = '';
      const path = el.dataset.edit!;
      // Navigation can repeat an editable heading in the same document.
      for (const other of doc.querySelectorAll<HTMLElement>('[data-edit="' + CSS.escape(path) + '"]')) {
        if (other !== el) other.textContent = value;
      }
      onText(path, value);
    });
    el.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const [section, id, part] = el.dataset.edit!.split('.');
      if (part === 'points' && el.textContent?.trim()) onAction({ do: 'line', section: section as SectionKey, id }); else el.blur();
    });
    el.addEventListener('paste', e => {
      e.preventDefault();
      doc.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s+/g, ' '));
    });
  }
  for (const el of doc.querySelectorAll<HTMLElement>('[data-item]')) {
    const [section, id] = el.dataset.item!.split('.') as [SectionKey, string], all = [...el.parentElement!.querySelectorAll<HTMLElement>(':scope > [data-item]')], at = all.indexOf(el);
    const what = el.querySelector('[data-edit$=".title"]')?.textContent || 'this entry', tools = doc.createElement('div');
    tools.className = 'edit-tools';
    const act = (d: Action['do']) => () => onAction({ do: d, section, id });
    if (section === 'projects') tools.append(button(el.querySelector('.shot, img') ? 'Change picture' : 'Add a picture', `Picture for ${what}`, act('picture')));
    if (section !== 'awards') tools.append(button(section === 'skills' ? 'Add a skill' : 'Add a line', `Add a line to ${what}`, act('line')));
    tools.append(button('Up', `Move ${what} up`, act('up'), at === 0), button('Down', `Move ${what} down`, act('down'), at === all.length - 1), button('Remove', `Remove ${what}`, act('remove')));
    // Give the buttons their own row, even in a design that lays an entry out side by side
    const box = doc.defaultView?.getComputedStyle(el);
    if (box?.display === 'flex' && box.flexDirection === 'row') { el.style.flexWrap = 'wrap'; tools.style.width = '100%'; }
    el.append(tools);
  }
  for (const el of doc.querySelectorAll<HTMLElement>('[data-add]')) {
    const section = el.dataset.add as SectionKey;
    el.className = 'edit-add'; el.append(button(SECTIONS[section].add, SECTIONS[section].add, () => onAction({ do: 'add', section, id: '' })));
  }
}

/** Links must not leave the page while someone is editing or checking it */
export function keepInside(doc: Document) {
  doc.addEventListener('click', e => {
    const a = (e.target as Element).closest('a');
    if (!a) return;
    if ((e.target as Element).closest('[data-edit]')) { e.preventDefault(); return; }
    const href = a.getAttribute('href') ?? '';
    e.preventDefault();
    if (href.startsWith('#')) doc.getElementById(href.slice(1))?.scrollIntoView();
    else if (/^https?:/.test(href) && !doc.querySelector('[data-edit]')) window.open(href, '_blank', 'noopener');
  });
}
