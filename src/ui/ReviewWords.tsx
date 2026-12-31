import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { keepStorage, store } from '../data/store';
import { assemble, choices, splitGroup, type Group, type Target } from '../pdf/importWords';
import { useUpdateHold } from './fields';
import './review.css';

export default function ReviewWords({ groups, close, reason }: { groups: Group[]; close: () => void; reason: string }) {
  const [rows, set] = useState(() => groups.map(g => ({...g, uncertain: g.target === 'check'}))), [error, warn] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useUpdateHold('Finish checking your PDF before updating.');
  function save() {
    try {
      const r = assemble(rows);
      keepStorage();
      store.save(r);
      close();
      location.hash = '#/edit/' + r.id + '/1';
    } catch (e) { warn((e as Error).message); }
  }
  return createPortal(<dialog ref={dialog} className="word-review" aria-labelledby="review-title" onCancel={close}>
    <header><h2 id="review-title">Check your words</h2><button className="btn" onClick={close}>Back</button></header>
    <p>{reason} Your original stays unchanged. Check the order and links. The new template replaces headings and bullet symbols. Pictures are left out. To move part of a section, place the cursor there and choose Split at cursor. The rest moves to Please check.</p>
    {['Found', 'Please check'].map((title, index) => {
      const fields = rows.map((g,i) => {
        if (g.uncertain !== !!index) return null;
        const update = (patch: Partial<Group>) => { set(rows.map((v,j) => i === j ? {...g,...patch} : v)); warn(''); };
        function split() {
          const field = document.getElementById('words-' + i) as HTMLTextAreaElement;
          const parts = splitGroup(g, field.selectionStart);
          if (parts.length === 1) { warn('Place the cursor between the words you want to separate.'); field.focus(); return; }
          set([...rows.slice(0,i), {...parts[0], uncertain: g.uncertain}, {...parts[1], uncertain: true}, ...rows.slice(i+1)]);
          warn('');
          requestAnimationFrame(() => document.getElementById('words-' + (i+1))?.focus());
        }
        return <section key={i}>
          <label>{g.heading}<textarea id={'words-' + i} rows={Math.min(8,g.text.split('\n').length+1)} value={g.text} onChange={e => update({text:e.target.value})} /></label>
          <label>Use as <select value={g.target} onChange={e => update({target:e.target.value as Target})}>
            {Object.entries(choices).map(([key,value]) => <option key={key} value={key}>{value}</option>)}
          </select></label>
          <button className="link" onClick={split}>Split at cursor</button>
        </section>;
      });
      return fields.some(Boolean) && <div key={title}><h3>{title}</h3>{fields}</div>;
    })}
    <footer>{error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={!rows.some(g => g.text.trim() && g.target !== 'omit')} onClick={save}>Save and start questions</button>
    </footer>
  </dialog>, document.body);
}
