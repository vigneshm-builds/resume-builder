import { useCallback, useEffect, useRef, useState } from 'react';
import { showUrl } from '../data/model';
import { store } from '../data/store';
import { Field, useLeave, useUpdateHold } from '../ui/fields';
import { Icon } from '../ui/icons';
import { CurrentDesignChooser } from './DesignChooser';
import { designById, swatch } from './designs';
import { keepInside, makeEditable, type Action } from './edit';
import { addItem, addPoint, changeDesign, itemFilled, moveItem, refill, removeItem, setImage, setText, shift, type Portfolio, type SectionKey } from './model';
import { smallPicture } from './picture';
import { load, useSite } from './page';
import { Publish } from './Publish';
import { greeting, portfolios } from './store';
import './portfolio.css';

export function PortfolioPage({ id }: { id: string }) {
  const [p, setP] = useState<Portfolio | null | undefined>();
  useEffect(() => { void portfolios.get(id).then(setP); }, [id]);
  if (p === undefined) return <p role="status" className="wait">Opening your portfolio…</p>;
  if (!p) return <main className="lost"><h1>This portfolio is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/portfolio">Make a portfolio</a></main>;
  return <PortfolioEditor initial={p} />;
}

type Saved = 'saved' | 'saving' | 'kept';
const pdfDetails = [['name', 'name'], ['role', 'job title'], ['email', 'email'], ['about', 'summary']] as const;
const pdfSections: SectionKey[] = ['education', 'skills', 'projects', 'experience'];
function PortfolioEditor({ initial }: { initial: Portfolio }) {
  const [p, setP] = useState(initial), latest = useRef(initial), [saved, setSaved] = useState<Saved>('saved');
  /** The page is drawn again only when its parts change, not on every letter */
  const [shown, setShown] = useState(initial), [editing, setEditing] = useState(true);
  const [undo, setUndo] = useState<{ text: string; before: Portfolio } | null>(null), [message, setMessage] = useState<{ bad?: boolean; text: string } | null>(() => (greeting.text ? { text: greeting.text } : null)), [busy, setBusy] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null), place = useRef(0), focus = useRef(''), file = useRef<HTMLInputElement>(null), pictureFor = useRef('');
  const design = designById(p.design);
  const { html, failed, retry } = useSite(shown, editing);
  const [tab, setTab] = useState<'design' | 'details' | 'parts'>(matchMedia('(max-width: 63.99rem)').matches ? 'details' : 'design');
  const missingDetails = initial.pdfSource ? pdfDetails.filter(([key]) => !p[key].trim()) : [];
  const missingSections = initial.pdfSource ? pdfSections.filter(key => !p[key].some(itemFilled)) : [];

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
  useEffect(() => { document.title = 'Your portfolio | Resume Builder'; greeting.text = ''; document.querySelector<HTMLElement>('.studio h1')?.focus({ preventScroll: true }); }, []);

  const act = useRef<(a: Action) => void>(() => undefined);
  act.current = ({ do: what, section: s, id }) => {
    const now = latest.current;
    if (what === 'picture') { pictureFor.current = id; file.current?.click(); return; }
    if (what === 'add') { const next = addItem(now, s); change(next, { focus: `${s}.${next[s].at(-1)!.id}.title` }); return; }
    if (what === 'line') { change(addPoint(now, s, id), { focus: `${s}.${id}.points.${now[s].find(i => i.id === id)?.points.length ?? 0}` }); return; }
    if (what === 'remove') { change(removeItem(now, s, id), { undo: `Removed ${now[s].find(i => i.id === id)?.title || 'the entry'}` }); return; }
    change(moveItem(now, s, id, what === 'up' ? -1 : 1), { focus: `${s}.${id}.title` });
  };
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
  const look = (edit: boolean) => { place.current = frame.current?.contentWindow?.scrollY ?? 0; setShown(latest.current); setEditing(edit); if (!edit) window.scrollTo({ top: 0, behavior: 'instant' }); };
  const fillDetail = (key: typeof pdfDetails[number][0]) => {
    setTab('details');
    requestAnimationFrame(() => document.getElementById(`portfolio-${key}`)?.focus());
  };
  const fillSection = (s: SectionKey) => {
    const now = latest.current;
    const existing = now[s].find(item => !itemFilled(item));
    if (!existing) { act.current({ do: 'add', section: s, id: '' }); return; }
    const first = frame.current?.contentDocument?.querySelector<HTMLElement>(`[data-edit="${s}.${CSS.escape(existing.id)}.title"]`);
    first?.focus();
    first?.scrollIntoView({ block: 'center' });
  };

  const takePicture = async (f: File) => {
    const id = pictureFor.current;
    try { change(setImage(latest.current, id, await smallPicture(f, id === 'photo' ? 640 : 1280))); }
    catch { setMessage({ bad: true, text: 'That picture could not be opened. Use a JPG, PNG or WebP file.' }); }
  };
  const [published, setPublished] = useState<Portfolio>();
  const download = async () => {
    setBusy(true); setMessage(null);
    try {
      const { buildSite, zipSite } = await import('./site'), now = latest.current, zip = zipSite(now, await buildSite(now, load));
      const url = URL.createObjectURL(new Blob([zip.bytes], { type: 'application/zip' })), a = document.createElement('a');
      a.href = url; a.download = zip.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setPublished(now);
    } catch { setMessage({ bad: true, text: 'The website could not be made. Check your internet connection and try again.' }); }
    finally { setBusy(false); }
  };
  const link = (k: 'linkedin' | 'github' | 'site', label: string, placeholder: string) =>
    <Field label={label} type="url" value={showUrl(p[k])} placeholder={placeholder} onChange={v => change({ ...latest.current, [k]: v.trim() }, { draw: false })} />;
  const resume = p.resume ? store.get(p.resume) : null;

  return (
    <div className={editing ? 'studio' : 'studio previewing'}>
      <header className="bar">
        <a className="tool" href="#/portfolio" aria-label="All portfolios"><Icon name="back" /></a>
        <p className="bar-name">{p.name || 'My portfolio'}</p>
        <p className="bar-saved" role="status">{saved === 'saved' ? 'Saved on this device' : saved === 'saving' ? 'Saving changes…' : 'Kept in this tab'}</p>
        <button type="button" className="btn" aria-pressed={!editing} onClick={() => look(!editing)}>{editing ? 'Preview' : 'Edit'}</button>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void download()}><Icon name="download" />{busy ? 'Packing…' : 'Download website'}</button>
      </header>
      {saved === 'kept' && <div className="banner storage-warning"><p role="alert">Your browser could not save this portfolio. It is kept in this tab for now, so download the website before you close it.</p><button type="button" className="btn light" onClick={() => void save()}>Try saving again</button></div>}
      <main className="stage-frame">
        <h1 className="sr" tabIndex={-1}>Your portfolio</h1>
        {html ? <iframe ref={frame} title={editing ? 'Your portfolio. Click any text to change it.' : 'Preview of your portfolio'} srcDoc={html} onLoad={ready} />
          : failed ? <div className="studio-note" role="alert"><p>This design did not load.</p><button type="button" className="btn" onClick={retry}>Try again</button></div>
          : <p className="wait" role="status">Opening this design…</p>}
        {(message || undo) && <div className="studio-note" role="status">
          <p className={message?.bad ? 'error' : undefined}>{message?.text ?? undo!.text}</p>
          {undo && !message && <button type="button" className="btn" onClick={() => change(undo.before)}>Undo</button>}
          <button type="button" className="tool" aria-label="Close this message" onClick={() => { setMessage(null); setUndo(null); }}><Icon name="close" /></button>
        </div>}
      </main>
      <aside className="panel" data-scroll-place="panel" aria-label="Change your portfolio">
        <div className="modes" role="group" aria-label="What to change">{([['design', 'Design'], ['details', 'Details'], ['parts', 'Parts']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
        {editing && (missingDetails.length > 0 || missingSections.length > 0) && <details className="missing-pdf-parts">
          <summary>Missing from your PDF</summary>
          <div className="actions">
            {missingDetails.map(([key, label]) => <button className="chip" key={key} type="button" onClick={() => fillDetail(key)}>Add {label}</button>)}
            {missingSections.map(key => <button className="chip" key={key} type="button" onClick={() => fillSection(key)}>Add {p.titles[key].toLowerCase()}</button>)}
          </div>
        </details>}
        {tab === 'details' && <section onBlur={() => { if (shown !== latest.current) change(latest.current); }}>
          <Field inputId="portfolio-name" label="Name" value={p.name} onChange={name => change({ ...latest.current, name }, { draw: false })} />
          <Field inputId="portfolio-role" label="Role" value={p.role} onChange={role => change({ ...latest.current, role }, { draw: false })} />
          {initial.pdfSource && <Field inputId="portfolio-about" area label="Summary" value={p.about} onChange={about => change({ ...latest.current, about }, { draw: false })} />}
        </section>}
        <p className="hint">Click or tab to words to edit them.</p>
        {tab === 'design' && <><section><h2>Design</h2>
          <CurrentDesignChooser design={design} onSelect={next => change(changeDesign(latest.current, next.id, next.colours[0].id))} />
        </section>
        <section><h2>Colours</h2>
          <div className="swatches" role="radiogroup" aria-label="Colours">{design.colours.map(c => (
            <label key={c.id}><input type="radio" name="colours" className="sr" checked={p.colours === c.id} onChange={() => change({ ...latest.current, colours: c.id })} />
              <span className="swatch" aria-hidden="true">{swatch(c).map((v, i) => <i key={i} style={{ background: v }} />)}</span>{c.name}</label>
          ))}</div>
        </section>
        </>}
        {tab === 'details' && <><section><h2>Your photo</h2>
          <div className="photo-row">{p.photo && <img src={p.photo} alt="Your photo" />}
            <button type="button" className="btn" onClick={() => { pictureFor.current = 'photo'; file.current?.click(); }}>{p.photo ? 'Change photo' : 'Add a photo'}</button>
            {p.photo && <button type="button" className="btn" onClick={() => change(setImage(latest.current, 'photo', ''), { undo: 'Removed your photo' })}>Remove</button>}</div>
        </section>
        <section className="links-form" onBlur={() => { if (shown !== latest.current) change(latest.current); }}><h2>Your links</h2>
          <Field inputId="portfolio-email" label="Email" type="email" value={p.email} placeholder="name@example.com" onChange={v => change({ ...latest.current, email: v.trim() }, { draw: false })} />
          {link('linkedin', 'LinkedIn', 'linkedin.com/in/your-name')}{link('github', 'GitHub', 'github.com/your-name')}{link('site', 'Another website', 'example.com')}
          <Field label="Phone" type="tel" value={p.phone} hint="Anyone on the internet can see this. Leave it empty unless you want calls." onChange={v => change({ ...latest.current, phone: v }, { draw: false })} />
        </section>
        </>}
        {tab === 'parts' && <section><h2>Parts of the page</h2>
          <ul className="parts">{p.order.map((s, i) => (
            <li key={s}><label className="tick"><input type="checkbox" checked={!p.hidden.includes(s)} onChange={e => change({ ...latest.current, hidden: e.target.checked ? p.hidden.filter(h => h !== s) : [...p.hidden, s] })} />{p.titles[s]}{!p[s].length && <small>empty</small>}</label>
              <button type="button" className="tool" disabled={i === 0} aria-label={`Move ${p.titles[s]} up`} onClick={() => change({ ...latest.current, order: shift(p.order, i, -1) })}><Icon name="up" /></button>
              <button type="button" className="tool" disabled={i === p.order.length - 1} aria-label={`Move ${p.titles[s]} down`} onClick={() => change({ ...latest.current, order: shift(p.order, i, 1) })}><Icon name="down" /></button></li>
          ))}</ul>
          <p className="hint">Untick a part to hide it. Empty parts never appear in your finished website.</p>
        </section>}
        {tab === 'details' && resume && <section><h2>Resume changed?</h2>
          <p className="hint">This replaces the words here with the ones in your resume. Your design and pictures stay.</p>
          <button type="button" className="btn" onClick={() => change(refill(latest.current, resume), { undo: 'Filled again from your resume' })}>Fill again from my resume</button></section>}
      </aside>
      {published && <Publish site={published} close={() => setPublished(undefined)} />}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void takePicture(f); }} />
    </div>
  );
}
