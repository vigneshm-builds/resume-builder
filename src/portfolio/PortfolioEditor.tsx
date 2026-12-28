import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showUrl } from '../data/model';
import { store } from '../data/store';
import { Field, useLeave, useUpdateHold } from '../ui/fields';
import { Icon } from '../ui/icons';
import { DesignPreview } from './DesignPreview';
import { DESIGNS, designById, swatch } from './designs';
import { keepInside, makeEditable, type Action } from './edit';
import { addItem, addPoint, moveItem, refill, removeItem, setImage, setText, shift, type Portfolio } from './model';
import { smallPicture } from './picture';
import { renderSite } from './render';
import { greeting, portfolios } from './store';
import './portfolio.css';

const root = () => new URL('portfolio/', document.baseURI).href;
const load = async (path: string) => {
  const r = await fetch(root() + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
const imported = new Map<string, Promise<{ template: string; render: typeof import('./imported').renderImported }>>();
function loadImported(id: string) {
  let ready = imported.get(id);
  if (!ready) {
    ready = Promise.all([load(`imported/${id}/template.html`), import('./imported')])
      .then(([html, { renderImported }]) => ({ template: new TextDecoder().decode(html), render: renderImported }));
    imported.set(id, ready);
    void ready.catch(() => imported.delete(id));
  }
  return ready;
}

export function PortfolioPage({ id }: { id: string }) {
  const [p, setP] = useState<Portfolio | null | undefined>();
  useEffect(() => { void portfolios.get(id).then(setP); }, [id]);
  if (p === undefined) return <p role="status" className="wait">Opening your portfolio…</p>;
  if (!p) return <main className="lost"><h1>This portfolio is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/portfolio">Make a portfolio</a></main>;
  return <PortfolioEditor initial={p} />;
}

type Saved = 'saved' | 'saving' | 'kept';
function PortfolioEditor({ initial }: { initial: Portfolio }) {
  const [p, setP] = useState(initial), latest = useRef(initial), [saved, setSaved] = useState<Saved>('saved');
  /** The page is drawn again only when its parts change, not on every letter */
  const [shown, setShown] = useState(initial), [editing, setEditing] = useState(true);
  const [undo, setUndo] = useState<{ text: string; before: Portfolio } | null>(null), [message, setMessage] = useState<{ bad?: boolean; text: string } | null>(() => (greeting.text ? { text: greeting.text } : null)), [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null), place = useRef(0), focus = useRef(''), file = useRef<HTMLInputElement>(null), pictureFor = useRef('');
  const design = designById(p.design);
  const [asset, setAsset] = useState<{ id: string; loaded?: Awaited<ReturnType<typeof loadImported>>; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0), chosen = designById(shown.design);
  useEffect(() => {
    if (!chosen.upstream) return;
    let current = true;
    void loadImported(chosen.id).then(loaded => {
      if (current) setAsset({ id: chosen.id, loaded });
    }, () => {
      if (current) setAsset({ id: chosen.id, failed: true });
    });
    return () => { current = false; };
  }, [chosen, attempt]);

  const save = useCallback(async () => {
    const now = latest.current, ok = await portfolios.save(now);
    if (latest.current === now) setSaved(ok ? 'saved' : 'kept');
  }, []);
  const change = (next: Portfolio, how: { draw?: boolean; undo?: string; focus?: string } = {}) => {
    const before = latest.current, now = { ...next, updatedAt: Date.now() };
    latest.current = now; setP(now); setSaved('saving'); setMessage(null);
    setUndo(how.undo ? { text: how.undo, before } : null);
    if (how.draw === false) return;
    place.current = frame.current?.contentWindow?.scrollY ?? 0; focus.current = how.focus ?? '';
    setShown(now);
  };
  useEffect(() => { if (p === initial) return; const t = setTimeout(save, 350); return () => clearTimeout(t); }, [p]);
  useLeave(() => { if (latest.current !== initial) void portfolios.save(latest.current); });
  useUpdateHold(saved === 'saving' ? 'Your portfolio is still saving. Try the update again in a moment.' : undefined);
  useEffect(() => { document.title = 'Your portfolio | Resume Builder'; greeting.text = ''; }, []);

  const act = useRef<(a: Action) => void>(() => undefined);
  act.current = ({ do: what, section: s, id }) => {
    const now = latest.current;
    if (what === 'picture') { pictureFor.current = id; file.current?.click(); return; }
    if (what === 'add') { const next = addItem(now, s); change(next, { focus: `${s}.${next[s].at(-1)!.id}.title` }); return; }
    if (what === 'line') { change(addPoint(now, s, id), { focus: `${s}.${id}.points.${now[s].find(i => i.id === id)?.points.length ?? 0}` }); return; }
    if (what === 'remove') { change(removeItem(now, s, id), { undo: `Removed ${now[s].find(i => i.id === id)?.title || 'the entry'}` }); return; }
    change(moveItem(now, s, id, what === 'up' ? -1 : 1), { focus: `${s}.${id}.title` });
  };
  const html = useMemo(() => {
    const options = { root: root(), edit: editing };
    if (!chosen.upstream) return renderSite(shown, options);
    if (asset?.id === chosen.id && asset.loaded) return asset.loaded.render(shown, asset.loaded.template, options);
    return '';
  }, [shown, editing, chosen, asset]);
  const ready = () => {
    const w = frame.current?.contentWindow, doc = w?.document;
    if (!w || !doc?.getElementById('main')) return;
    keepInside(doc);
    if (editing) makeEditable(doc, { onText: (path, value) => change(setText(latest.current, path, value), { draw: false }), onAction: a => act.current(a) });
    w.scrollTo({ top: place.current, behavior: 'instant' });
    const at = focus.current && doc.querySelector<HTMLElement>(`[data-edit="${CSS.escape(focus.current)}"]`);
    if (at) { at.focus({ preventScroll: true }); at.scrollIntoView({ block: 'center', behavior: 'instant' }); }
    focus.current = '';
  };
  const look = (edit: boolean) => { place.current = frame.current?.contentWindow?.scrollY ?? 0; setShown(latest.current); setEditing(edit); };

  const takePicture = async (f: File) => {
    const id = pictureFor.current;
    try { change(setImage(latest.current, id, await smallPicture(f, id === 'photo' ? 640 : 1280))); }
    catch { setMessage({ bad: true, text: 'That picture could not be opened. Use a JPG, PNG or WebP file.' }); }
  };
  const download = async () => {
    setBusy(true); setMessage(null);
    try {
      const { buildSite, zipSite } = await import('./site'), now = latest.current, zip = zipSite(now, await buildSite(now, load));
      const url = URL.createObjectURL(new Blob([zip.bytes], { type: 'application/zip' })), a = document.createElement('a');
      a.href = url; a.download = zip.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage({ text: `Downloaded ${zip.name}. Unzip it and open index.html. README.txt explains how to put it online for free.` });
    } catch { setMessage({ bad: true, text: 'The website could not be made. Check your internet connection and try again.' }); }
    finally { setBusy(false); }
  };
  const link = (k: 'linkedin' | 'github' | 'site', label: string, placeholder: string) =>
    <Field label={label} type="url" value={showUrl(p[k])} placeholder={placeholder} onChange={v => change({ ...latest.current, [k]: v.trim() }, { draw: false })} />;
  const resume = p.resume ? store.get(p.resume) : null;

  return (
    <div className="studio">
      <header className="bar">
        <a className="tool" href="#/portfolio" aria-label="All portfolios"><Icon name="back" /></a>
        <p className="bar-name">{p.name || 'My portfolio'}</p>
        <p className="bar-saved" role="status">{saved === 'saved' ? 'Saved on this device' : saved === 'saving' ? 'Saving changes…' : 'Kept in this tab'}</p>
        <button type="button" className="btn" aria-pressed={!editing} onClick={() => look(!editing)}>{editing ? 'Preview' : 'Back to editing'}</button>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void download()}><Icon name="download" />{busy ? 'Packing…' : 'Download website'}</button>
      </header>
      {saved === 'kept' && <div className="banner storage-warning"><p role="alert">Your browser could not save this portfolio. It is kept in this tab for now, so download the website before you close it.</p><button type="button" className="btn light" onClick={() => void save()}>Try saving again</button></div>}
      <main className="stage-frame">
        <h1 className="sr">Your portfolio</h1>
        {html ? <iframe ref={frame} title={editing ? 'Your portfolio. Click any text to change it.' : 'Preview of your portfolio'} srcDoc={html} onLoad={ready} />
          : asset?.id === chosen.id && asset.failed ? <div className="note" role="alert"><p>This design did not load.</p><button type="button" className="btn" onClick={() => { setAsset(undefined); setAttempt(attempt + 1); }}>Try again</button></div>
          : <p className="wait" role="status">Opening this design…</p>}
        {(message || undo) && <div className="note" role="status">
          <p className={message?.bad ? 'error' : undefined}>{message?.text ?? undo!.text}</p>
          {undo && !message && <button type="button" className="btn" onClick={() => change(undo.before)}>Undo</button>}
          <button type="button" className="tool" aria-label="Close this message" onClick={() => { setMessage(null); setUndo(null); }}><Icon name="close" /></button>
        </div>}
      </main>
      <aside className="panel" aria-label="Change your portfolio">
        <p className="hint">Click any words in the page to change them. Everything else is here.</p>
        <section><h2>Design</h2>
          <div className="worlds small" role="radiogroup" aria-label="Design">{DESIGNS.map(d => (
            <label key={d.id}><input type="radio" name="world" className="sr" checked={p.design === d.id} onChange={() => change({ ...latest.current, design: d.id, colours: d.colours[0].id })} />
              <DesignPreview design={d} />{d.name}</label>
          ))}</div>
        </section>
        {design.upstream && <p className="hint">{design.upstream.author} · MIT. <a href="portfolio/imported/LICENSES.txt" target="_blank" rel="noreferrer">Read the licences</a></p>}
        <section><h2>Colours</h2>
          <div className="swatches" role="radiogroup" aria-label="Colours">{design.colours.map(c => (
            <label key={c.id}><input type="radio" name="colours" className="sr" checked={p.colours === c.id} onChange={() => change({ ...latest.current, colours: c.id })} />
              <span className="swatch" aria-hidden="true">{swatch(c).map((v, i) => <i key={i} style={{ background: v }} />)}</span>{c.name}</label>
          ))}</div>
        </section>
        <section><h2>Your photo</h2>
          <div className="photo-row">{p.photo && <img src={p.photo} alt="Your photo" />}
            <button type="button" className="btn" onClick={() => { pictureFor.current = 'photo'; file.current?.click(); }}>{p.photo ? 'Change photo' : 'Add a photo'}</button>
            {p.photo && <button type="button" className="btn" onClick={() => change(setImage(latest.current, 'photo', ''), { undo: 'Removed your photo' })}>Remove</button>}</div>
        </section>
        <section className="links-form" onBlur={() => { if (shown !== latest.current) change(latest.current); }}><h2>Your links</h2>
          <Field label="Email" type="email" value={p.email} placeholder="name@example.com" onChange={v => change({ ...latest.current, email: v.trim() }, { draw: false })} />
          {link('linkedin', 'LinkedIn', 'linkedin.com/in/your-name')}{link('github', 'GitHub', 'github.com/your-name')}{link('site', 'Another website', 'example.com')}
          <Field label="Phone" type="tel" value={p.phone} hint="Anyone on the internet can see this. Leave it empty unless you want calls." onChange={v => change({ ...latest.current, phone: v }, { draw: false })} />
        </section>
        <section><h2>Parts of the page</h2>
          <ul className="parts">{p.order.map((s, i) => (
            <li key={s}><label className="tick"><input type="checkbox" checked={!p.hidden.includes(s)} onChange={e => change({ ...latest.current, hidden: e.target.checked ? p.hidden.filter(h => h !== s) : [...p.hidden, s] })} />{p.titles[s]}{!p[s].length && <small>empty</small>}</label>
              <button type="button" className="tool" disabled={i === 0} aria-label={`Move ${p.titles[s]} up`} onClick={() => change({ ...latest.current, order: shift(p.order, i, -1) })}><Icon name="up" /></button>
              <button type="button" className="tool" disabled={i === p.order.length - 1} aria-label={`Move ${p.titles[s]} down`} onClick={() => change({ ...latest.current, order: shift(p.order, i, 1) })}><Icon name="down" /></button></li>
          ))}</ul>
          <p className="hint">Empty parts never appear in your finished website.</p>
        </section>
        {resume && <section><h2>Resume changed?</h2>
          <p className="hint">This replaces the words here with the ones in your resume. Your design and pictures stay.</p>
          <button type="button" className="btn" onClick={() => change(refill(latest.current, resume), { undo: 'Filled again from your resume' })}>Fill again from my resume</button></section>}
      </aside>
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void takePicture(f); }} />
    </div>
  );
}
