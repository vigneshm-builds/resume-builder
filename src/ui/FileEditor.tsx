import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { files, type SavedFile } from '../data/files';
import type { SaveStatus } from '../data/storage';
import { uid } from '../data/model';
import { websiteRoom } from '../portfolio/resumeSource';
import { entryTitle, isDot, model, modelFor, sections, subs, titles, whole, type Entry, type Kind, type NewEntry, type Section } from '../pdf/entries';
import { matchEdits, remember } from '../pdf/match';
import type { Block, Page } from '../pdf/read';
import type { Edits, Result } from '../pdf/write';
import { FileScorePanel } from './FileScorePanel';
import { Icon } from './icons';
import { pdfProblem, UseWords } from './Upload';
import { StorageWarning } from './StorageWarning';
import { SaveMessage } from './SaveMessage';

/** New sections that are only a list of lines */
const LISTS = ['Certifications', 'Achievements'];
const LOCKS = /[\ue000-\uf8ff]/, bare = (s: string) => s.replace(/^(mailto:|tel:|https?:\/\/)(www\.)?/i, '').replace(/\/$/, '').toLowerCase();
const loadWriter = () => Promise.all([import('../pdf/write'), import('../pdf/spare')]);
type ScoredDraft = { result: Result; page: Page; overflow: number; failed?: boolean };

/** The finished PDF itself, drawn on screen, so it always matches the download */
function Sheet({ page, out, active, onPick }: { page: Page; out: Result; active: string; onPick: (key: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), turn = useRef<Promise<unknown>>(Promise.resolve()), [width, setWidth] = useState(0);
  const [x0, y0, x1, y1] = page.view, W = x1 - x0, H = y1 - y0;
  useEffect(() => { const o = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    if (!width) return;
    let stop = false;
    turn.current = turn.current.then(async () => {
      if (stop) return;
      const { loadPdfJs } = await import('../pdf/pdfjs'), js = await loadPdfJs(), task = js.getDocument({ data: out.bytes.slice(), verbosity: 0 });
      try {
        const p = await (await task.promise).getPage(1), scale = width * Math.min(devicePixelRatio || 1, 2.5) / W, view = p.getViewport({ scale }), next = document.createElement('canvas');
        next.width = Math.round(view.width); next.height = Math.round(view.height);
        await p.render({ canvas: next, viewport: view }).promise;
        const c = canvas.current; if (stop || !c) return;
        c.width = next.width; c.height = next.height; c.getContext('2d')!.drawImage(next, 0, 0);
      } finally { void task.destroy(); }
    }).catch(() => undefined);
    return () => { stop = true; };
  }, [out, width, W]);
  return (
    <div className="page pdf-page" ref={box} style={{ aspectRatio: `${W} / ${H}`, '--sheet-ratio': W / H } as CSSProperties}>
      <canvas ref={canvas} role="img" aria-label="Your page as it will download" />
      {out.boxes.map(b => (
        <span key={b.key} aria-hidden="true" className={b.key === active ? 'spot on' : 'spot'} onClick={() => onPick(b.key)}
          style={{ left: `${(b.x0 - x0 - 2) / W * 100}%`, top: `${(y1 - b.y1) / H * 100}%`, width: `${(b.x1 - b.x0 + 4) / W * 100}%`, height: `${(b.y1 - b.y0) / H * 100}%` }} />
      ))}
    </div>
  );
}

function Grow({ id, value, label, hint, bad, onChange, onFocus }: { id: string; value: string; label: string; hint?: string; bad?: boolean; onChange: (v: string) => void; onFocus: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; } };
  useLayoutEffect(fit, [value]);
  useEffect(() => { let w = 0; const o = new ResizeObserver(([e]) => { if (e.contentRect.width !== w) { w = e.contentRect.width; fit(); } }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return <textarea ref={ref} id={id} rows={1} value={value} placeholder={hint} aria-label={label} aria-invalid={bad || undefined} spellCheck onFocus={onFocus} onChange={e => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))} />;
}

export function FileEditor({ id }: { id: string }) {
  const [file, setFile] = useState<SavedFile | null>(null), [page, setPage] = useState<Page | null>(null), [out, setOut] = useState<Result | null>(null), [problem, setProblem] = useState(''), [saveStatus, setSaveStatus] = useState<SaveStatus>('saving');
  const [active, setActive] = useState(''), [undo, setUndo] = useState<{ name: string; before: Edits } | null>(null), [message, setMessage] = useState<{ bad?: boolean; text: string } | null>(null), [tick, setTick] = useState(0), [lost, setLost] = useState(0);
  const [scored, setScored] = useState<ScoredDraft | null>(null);
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), latest = useRef<SavedFile | null>(null), made = useRef<Edits | null>(null);

  useEffect(() => {
    let stop = false;
    void (async () => {
      const f = await files.get(id); if (stop) return;
      if (!f) { setProblem('This PDF is not on this device. It may have been deleted, or uploaded in another browser.'); return; }
      document.title = `${f.name} | Resume Builder`;
      try {
        const open = await import('../pdf/open');
        const p = open.takeOpenedPage(id) ?? await (await import('../pdf/read')).readPage(f.bytes, await open.loadPdfJs());
        if (!stop) {
          const { edits, lost } = matchEdits(p, f.edits, f.was ?? {});
          latest.current = { ...f, edits };
          setPage(p); setFile(latest.current); setLost(lost); setSaveStatus(files.failure(id) ?? 'saved');
        }
      }
      catch (e) { if (!stop) setProblem(pdfProblem(e) ?? 'The editor did not load. Check your internet and open this page again.'); }
    })();
    return () => { stop = true; };
  }, [id]);

  useEffect(() => { if (page) heading.current?.focus({ preventScroll: true }); }, [page]);
  const edits = file?.edits;
  const change = (e: Edits, deleted?: string) => {
    if (!latest.current) return;
    setMessage(null); setUndo(deleted ? { name: deleted, before: latest.current.edits } : null);
    const n = { ...latest.current, edits: e, was: remember(page!, e), updatedAt: Date.now() };
    latest.current = n;
    files.stage(n);
    setSaveStatus(files.failure(id) ?? 'saving');
    setFile(n);
  };
  const flush = async () => {
    const done = await files.flush(id);
    setSaveStatus(done ? 'saved' : files.failure(id) ?? 'saving');
  };
  useEffect(() => {
    if (!file || !files.unsaved(id)) return;
    const timer = setTimeout(() => void flush(), 250);
    return () => clearTimeout(timer);
  }, [id, file]);
  // Make the real PDF again shortly after typing stops
  useEffect(() => {
    if (!page || !edits) return;
    let stop = false;
    const update = async () => {
      try {
        const [{ writePage }, { spare }] = await loadWriter(), r = await writePage(page, edits, spare);
        if (!stop) { made.current = edits; setOut(r); setMessage(null); }
      } catch (e) { console.error(e); if (!stop) setMessage({ bad: true, text: 'The page could not be updated. If you see “Save and update”, choose it before trying again.' }); }
    };
    // Paint the editable lines first. Warm up the writer immediately afterwards.
    let t: ReturnType<typeof setTimeout>;
    const frame = made.current ? 0 : requestAnimationFrame(() => { t = setTimeout(update, 0); });
    if (!frame) t = setTimeout(update, 180);
    return () => { stop = true; cancelAnimationFrame(frame); clearTimeout(t); };
  }, [page, edits, tick]);
  useEffect(() => {
    if (!page || !out || made.current !== edits) return;
    if (out.bytes === page.bytes) {
      setScored({ result: out, page, overflow: out.over });
      return;
    }
    let stop = false;
    const stillCurrent = () => !stop && latest.current?.edits === edits;
    // The PDF writer already waits 180 ms. Read once after typing has stopped.
    const timer = setTimeout(async () => {
      try {
        const [{ loadPdfJs }, { readPage }] = await Promise.all([import('../pdf/pdfjs'), import('../pdf/read')]);
        const draft = await readPage(out.bytes, await loadPdfJs());
        if (stillCurrent()) setScored({ result: out, page: draft, overflow: out.over });
      } catch {
        if (stillCurrent()) setScored(old => ({ result: out, page: old?.page ?? page, overflow: old?.overflow ?? 0, failed: true }));
      }
    }, 820);
    return () => { stop = true; clearTimeout(timer); };
  }, [page, edits, out]);
  useEffect(() => {
    const save = () => { void flush(); };
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
    return () => { void files.flush(id); removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', save); };
  }, [id]);

  const [part, setPart] = useState('original-0');
  const rows = useMemo(() => (page ? sections(page) : []), [page]);

  if (problem) return <div className="lost"><h1>This PDF cannot be opened</h1><p>{problem}</p><a className="btn primary" href="#/">Back to start</a></div>;
  if (!file || !page || !edits) return <div className="lost" role="status"><p>Opening your PDF…</p></div>;

  const pick = (key: string) => {
    dialog.current?.close(); setActive(key);
    const section = document.querySelector(`[id^="f-${key}-"]`)?.closest<HTMLElement>('[data-pdf-part]');
    if (section) setPart(section.dataset.pdfPart!);
    requestAnimationFrame(() => { const el = document.querySelector<HTMLTextAreaElement>(`[id^="f-${key}-"]`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  };
  const fix: import('./ScoreView').FixAction = (input, target) => {
    const fields = Array.from(document.querySelectorAll<HTMLTextAreaElement>('.pdf-lines textarea'));
    const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const needle = typeof target !== 'string' ? target.text
      : target.startsWith('date:') ? target.slice(5).match(/(?:19|20)\d{2}.*(?:19|20)\d{2}/)?.[0]
      : target.split(':')[1];
    const matches = needle ? fields.filter(f => normalize(f.value).includes(normalize(needle))) : [];
    const occurrence = typeof target === 'string' ? 0 : input.lines.slice(0, input.lines.indexOf(target)).filter(l => l.text === target.text).length;
    const section = typeof target !== 'string' || target === 'example' ? /project|experience|internship/i
      : target.startsWith('skill') ? /skill/i : /school|degree|template/.test(target) ? /education/i : /contact/i;
    const group = Array.from(document.querySelectorAll<HTMLElement>('[data-pdf-part]')).find(g => section.test(g.querySelector('h2')?.textContent ?? ''));
    const nearby = fields.filter(f => group?.contains(f) && !f.closest('.pdf-head'));
    const localMatch = matches.find(f => nearby.includes(f));
    const contact = target === 'email' || target === 'phone' ? nearby.find(f => /@|\d{3}/.test(f.value)) ?? nearby[1] : undefined;
    const field = (typeof target === 'string' ? localMatch : matches[occurrence]) ?? matches[0] ?? contact ?? nearby[0];
    const part = field?.closest<HTMLElement>('[data-pdf-part]')?.dataset.pdfPart ?? (newSections.length ? 'new' : 'original-0');
    setPart(part);
    requestAnimationFrame(() => (field ?? document.getElementById('pdf-' + part)?.querySelector<HTMLElement>('button,textarea'))?.focus());
  };
  const setText = (b: Block, v: string) => { const text = { ...edits.text }; if (v === b.text) delete text[b.id]; else text[b.id] = v; change({ ...edits, text }); };
  const drop = (b: Block) => change({ ...edits, gone: [...edits.gone, b.id] }, b.text.replace(new RegExp(LOCKS, 'g'), '').trim().slice(0, 40));
  const after = (b: Block) => edits.added.filter(a => a.after === b.id);
  const add = (b: Block) => { const a = { id: uid(), after: b.id, text: '' }; change({ ...edits, added: [...edits.added, a] }); setTimeout(() => document.getElementById(`f-${a.id}-0`)?.focus(), 30); };
  const plain = (b: Block) => b.text.replace(new RegExp(LOCKS, 'g'), '').trim();

  const one = (b: Block) => {
    const value = edits.text[b.id] ?? b.text, parts = value.split(LOCKS), fixed = b.text.split(LOCKS), locks = value.match(new RegExp(LOCKS, 'g')) ?? [], key = String(b.id), dot = !!(b.bullet.length || b.dot), wide = out?.wide.includes(key);
    const put = (i: number, v: string) => setText(b, parts.map((p, k) => (k === i ? v.replace(new RegExp(LOCKS, 'g'), '') : p) + (locks[k] ?? '')).join(''));
    // An address the words do not show, such as a link on the word "LinkedIn"
    const links = b.links.filter(l => { const u = bare(page.links[l].url), w = page.links[l].words.toLowerCase().replace(/^www\./, ''); return !w || !(u.includes(bare(w)) || /^tel:/i.test(page.links[l].url)); });
    return (
      <div className={`line${b.align === 'right' ? ' side' : ''}${active === key ? ' on' : ''}`} key={b.id}>
        <div className="line-in">
          {dot && <span className="line-dot" aria-hidden="true" />}
          <div className="line-parts">{parts.map((p, i) => ((fixed[i]?.trim() || parts.length === 1) ? <Grow key={i} id={`f-${key}-${i}`} value={p} bad={wide} label={`${b.heading ? 'Heading' : dot ? 'Bullet' : 'Text'}: ${plain(b).slice(0, 60)}`} onChange={v => put(i, v)} onFocus={() => setActive(key)} /> : null))}</div>
          <button type="button" className="tool" onClick={() => drop(b)} aria-label={`Delete ${plain(b).slice(0, 60)}`} title="Delete"><Icon name="trash" /></button>
        </div>
        {wide && <p className="error">This is too long for its place. Shorten it.</p>}
        {links.map(l => <label className="line-link" key={l}><span>Link on “{page.links[l].words || 'icon'}”</span><input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} value={edits.links[l] ?? page.links[l].url} onChange={e => change({ ...edits, links: { ...edits.links, [l]: e.target.value } })} /></label>)}
      </div>
    );
  };
  const block = (b: Block) => (
    <div key={b.id} className="line-set">
      {!edits.gone.includes(b.id) && one(b)}
      {after(b).map(a => (
        <div className={`line${active === a.id ? ' on' : ''}`} key={a.id}><div className="line-in">
          {(b.bullet.length > 0 || b.dot) && <span className="line-dot" aria-hidden="true" />}
          <div className="line-parts"><Grow id={`f-${a.id}-0`} label="New line" value={a.text} onChange={v => change({ ...edits, added: edits.added.map(x => (x.id === a.id ? { ...x, text: v } : x)) })} onFocus={() => setActive(a.id)} /></div>
          <button type="button" className="tool" onClick={() => change({ ...edits, added: edits.added.filter(x => x.id !== a.id) }, a.text.slice(0, 40) || 'the new line')} aria-label="Delete the new line" title="Delete"><Icon name="trash" /></button>
        </div></div>
      ))}
    </div>
  );
  const setEntry = (n: NewEntry) => change({ ...edits, entries: edits.entries.map(x => (x.id === n.id ? n : x)) });
  const start = (n: Omit<NewEntry, 'id' | 'texts' | 'bullets'>, clean = edits) => {
    const id = uid(); if (n.head) setPart(id);
    change({ ...clean, entries: [...clean.entries, { ...n, id, texts: {}, bullets: [''] }] });
    setTimeout(() => document.getElementById(`f-${id}`)?.querySelector('textarea')?.focus(), 40);
  };
  const like = (s: Section) => model(s.entries) ?? modelFor(rows, s.kind);
  const nameOf = (k: Kind) => ({ work: 'internship or job', project: 'project', education: 'course or school', other: 'entry' })[k];
  const swap = (s: Section, e: Entry) => {
    const ids = new Set(e.rows.flat().map(b => b.id)), text = Object.fromEntries(Object.entries(edits.text).filter(([k]) => !ids.has(+k)));
    start({ after: e.last.id, like: (whole(e) ? e : like(s)!).id, instead: e.id }, { ...edits, text, gone: edits.gone.filter(k => !ids.has(k)), added: edits.added.filter(a => !ids.has(a.after)) });
  };
  const dropEntry = (e: Entry) => { const ids = e.rows.flat().map(b => b.id); change({ ...edits, gone: [...new Set([...edits.gone, ...ids])], added: edits.added.filter(a => !ids.includes(a.after)) }, plain(e.rows[0][0]).slice(0, 40)); };
  const removeNew = (n: NewEntry) => change({ ...edits, entries: edits.entries.filter(x => x.id !== n.id && x.within !== n.id) }, n.head?.text ?? (Object.values(n.texts)[0]?.slice(0, 40) || 'the new entry'));
  /** The boxes for a new entry follow the lines of the entry it copies */
  const fresh = (n: NewEntry) => {
    const all = rows.flatMap(s => s.entries), e = all.find(x => x.id === n.like); if (!e) return null;
    const home = rows.find(s => s.entries.includes(e))!, kind = n.within ? 'work' : home.kind, list = !!n.head && LISTS.includes(n.head.text), dots = all.some(x => subs(x).length) || page.blocks.some(isDot);
    const lines = n.bullets.length ? n.bullets : [''], put = (i: number, v: string) => setEntry({ ...n, bullets: lines.map((t, k) => (k === i ? v : t)) });
    let firstLeft = true;
    const label = (b: Block) => { const t = plain(b); if (b.align === 'right') return /\d{4}|present/i.test(t) ? 'Dates' : 'Place'; if (firstLeft) { firstLeft = false; return n.head ? (n.head.text === 'Projects' ? 'Name' : 'Company or title') : n.within && rows.length && edits.entries.find(x => x.id === n.within)?.head?.text === 'Projects' ? 'Name' : kind === 'work' ? 'Company or title' : home.kind === 'education' ? 'Course or college' : 'Name'; } return 'Second line'; };
    return (
      <div className="new-entry" id={`f-${n.id}`} key={n.id}>
        <div className="new-head">
          <h3>{n.head ? `New section: ${n.head.text}` : n.instead !== undefined ? `Replaces ${plain(all.find(x => x.id === n.instead)!.rows[0][0]).slice(0, 40)}` : n.within ? 'Another one' : `New ${nameOf(home.kind)}`}</h3>
          <button type="button" className="tool" onClick={() => removeNew(n)} aria-label={n.instead !== undefined ? 'Bring the old one back' : 'Delete the new entry'} title={n.instead !== undefined ? 'Bring the old one back' : 'Delete'}><Icon name={n.instead !== undefined ? 'back' : 'trash'} /></button>
        </div>
        {!list && titles(e).map(r => <div className={r.length > 1 ? 'line-row n2' : undefined} key={r[0].id}>{r.map(b => {
          const key = `${n.id}_${b.id}`, name = label(b);
          return <div className={`new-field${active === key ? ' on' : ''}`} key={b.id}><span aria-hidden="true">{name}</span><Grow id={`f-${key}-0`} label={name} hint={`Like “${plain(b).slice(0, 34)}”`} bad={out?.wide.includes(key)} value={n.texts[b.id] ?? ''} onChange={v => setEntry({ ...n, texts: { ...n.texts, [b.id]: v } })} onFocus={() => setActive(key)} /></div>;
        })}</div>)}
        {dots && (kind !== 'education' || !!n.head || subs(e).length > 0) && <div className="new-field"><span aria-hidden="true">{list ? 'Lines' : 'What you did'}</span>
          {lines.map((t, i) => (
            <div className="line-in" key={i}><span className="line-dot" aria-hidden="true" />
              <div className="line-parts"><Grow id={`f-${n.id}_b${i}-0`} label={`Bullet ${i + 1}`} hint={i ? '' : list ? 'One line for each' : 'What you did, what you used and the result'} value={t} onChange={v => put(i, v)} onFocus={() => setActive(`${n.id}_b${i}`)} /></div>
              {lines.length > 1 && <button type="button" className="tool" onClick={() => setEntry({ ...n, bullets: lines.filter((_, k) => k !== i) })} aria-label={`Delete bullet ${i + 1}`} title="Delete"><Icon name="trash" /></button>}
            </div>
          ))}
          <button type="button" className="link add-line" onClick={() => { setEntry({ ...n, bullets: [...lines, ''] }); setTimeout(() => document.getElementById(`f-${n.id}_b${lines.length}-0`)?.focus(), 40); }}><Icon name="plus" />Add a line here</button>
        </div>}
      </div>
    );
  };
  // Sections most freshers need that this file does not have
  const have = (r: RegExp) => rows.some(s => s.head && r.test(s.head.text)) || edits.entries.some(n => n.head && r.test(n.head.text));
  const flow = rows.filter(s => s.head && s.entries.length), lastOf = (k: Kind) => flow.filter(s => s.kind === k).at(-1);
  const place = (k: Kind) => ((k === 'other' ? flow.at(-1) : lastOf(k)) ?? lastOf('project') ?? lastOf('work') ?? flow.at(-1))!.entries.at(-1)!.last.id;
  const sample = modelFor(rows, 'work'), newSections = flow.length && sample ? [
    { name: 'Internships', kind: 'work' as Kind, r: /intern|experience|employment|training/i }, { name: 'Projects', kind: 'project' as Kind, r: /project/i },
    ...(page.blocks.some(isDot) ? [{ name: 'Certifications', kind: 'other' as Kind, r: /certif/i }, { name: 'Achievements', kind: 'other' as Kind, r: /achieve|award|honou?r/i }] : []),
  ].filter(s => !have(s.r)) : [];
  const bullet = isDot, current = made.current === edits;
  const scoreStatus = !current || scored?.result !== out
    ? 'Updating resume checks…'
    : scored?.failed ? 'We could not read these edits. Showing the last checks.' : '';

  const make = async (share: boolean) => {
    if (!out || !current) return;
    const f = new File([out.bytes as BlobPart], `${file.name.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'My'}_edited.pdf`, { type: 'application/pdf' });
    try {
      if (share) { await navigator.share({ files: [f] }); return; }
      const url = URL.createObjectURL(f), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage({ text: `Downloaded ${f.name}` });
    } catch (e) { if ((e as Error).name !== 'AbortError') setMessage({ bad: true, text: 'The file could not be shared. Download it instead.' }); }
  };
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
  const over = out?.over ?? 0, tight = out?.wide.length ?? 0;
  const status = out && (
    <div className={`fit ${over || tight ? 'over' : 'full'}`}>
      <p><Icon name={over || tight ? 'alert' : 'check'} />{over ? `About ${over} ${over > 1 ? 'lines run' : 'line runs'} off the page. Shorten or delete some text.` : tight ? 'Some text is too long for its place. Shorten it.' : 'Fits on one page'}</p>
      {out.borrowed.length > 0 && <p className="hint">Your PDF does not contain every letter you typed, so a matching font was used for: {out.borrowed.slice(0, 6).join(', ')}{out.borrowed.length > 6 ? ` and ${out.borrowed.length - 6} more` : ''}.</p>}
      {out.missing.length > 0 && <p className="hint">These characters cannot be printed and were left out: {out.missing.slice(0, 12).join(' ')}</p>}
    </div>
  );
  // Keep fields mounted so closing a section preserves drafts and the job description.
  const fold = (key: string, title: string, children: React.ReactNode) => (
    <section key={key} className="finish-part" data-pdf-part={key}>
      <h2><button type="button" aria-expanded={part === key} aria-controls={'pdf-' + key} onClick={() => setPart(part === key ? '' : key)}>
        {title}<span aria-hidden="true">{part === key ? '−' : '+'}</span>
      </button></h2>
      <div id={'pdf-' + key} hidden={part !== key}>{children}</div>
    </section>
  );
  const sheet = out ? <Sheet page={page} out={out} active={active} onPick={pick} /> : <div className="page page-wait" />;

  return (
    <div className="editor file">
      <header className="bar">
        <a className="tool" href="#/" aria-label="All resumes"><Icon name="back" /></a>
        <p className="bar-name">{file.name}</p>
        <SaveMessage status={saveStatus} />
        <button type="button" className="btn see" onClick={() => dialog.current?.showModal()}><Icon name="page" /><span className="see-small">See page</span><span className="see-wide">Enlarge page</span></button>
        <button type="button" className="btn primary" disabled={!out || !current} onClick={() => make(false)}><Icon name="download" /><span>Download<span className="bar-pdf"> PDF</span></span></button>
      </header>
      {(saveStatus === 'full' || saveStatus === 'blocked') && <StorageWarning failure={saveStatus} retry={() => void flush()} />}
      {lost > 0 && <p className="banner" role="alert">{lost} earlier {lost > 1 ? 'changes' : 'change'} could not be matched to this page. Check your text before you download.</p>}
      <main className="work" data-scroll-place="work">
        <p className="sr" role="status">{!out ? 'Getting the PDF ready to download' : over ? 'Your PDF is too long for one page.' : tight ? 'Some text is too long for its place.' : ''}</p>
        <div className="turn">
          <h1 ref={heading} tabIndex={-1}>Edit your PDF</h1>
          <p className="lead">Edit this PDF and keep its design.</p>
          <div className="actions pdf-site"><a className="btn" tabIndex={0} href={websiteRoom('pdf', id)} onClick={() => void flush()}>Make a website</a>{out && current && <UseWords bytes={out.bytes} />}</div>
          {rows.map((g, i) => fold('original-' + i, g.head ? edits.text[g.head.id] || plain(g.head) : i ? 'Section ' + (i + 1) : 'Contact details',
            <section className="pdf-lines" key={g.head?.id ?? `t${i}`}>
              {g.head && <div className="pdf-head">{edits.gone.includes(g.head.id) ? null : one(g.head)}</div>}
              {(g.entries.some(whole) ? g.entries : [{ id: -1, rows: g.rows, last: g.rows.at(-1)?.[0] as Block }]).map(entry => {
                const real = entry.id >= 0, own = real ? edits.entries.find(n => n.instead === entry.id) : undefined, title = real ? plain(entryTitle(entry.rows[0])).slice(0, 50) : '';
                if (own) return <div key={entry.id}>{fresh(own)}</div>;
                const gone = entry.rows.every(r => r.every(b => edits.gone.includes(b.id)));
                return <div className={real && whole(entry) ? 'entry' : 'line-set'} key={entry.id}>{entry.rows.map((r, k) => (
                <div key={r[0].id} hidden={r.every(b => edits.gone.includes(b.id) && !after(b).length)}>
                  <div className={r.length > 1 ? `line-row n${Math.min(r.length, 3)}` : undefined}>{r.map(block)}</div>
                  {r.length === 1 && bullet(r[0]) && !bullet(entry.rows[k + 1]?.[0]) && <button type="button" className="link add-line" onClick={() => add(r[0])}><Icon name="plus" />Add a line here</button>}
                </div>
                ))}
                  {real && whole(entry) && !gone && <div className="entry-tools"><button type="button" className="link" onClick={() => swap(g, entry)} aria-label={`Replace ${title}`}>Replace this {nameOf(g.kind)}</button><button type="button" className="link" onClick={() => dropEntry(entry)} aria-label={`Delete all of ${title}`}>Delete it</button></div>}
                </div>;
              })}
              {edits.entries.filter(n => n.instead === undefined && !n.head && !n.within && g.rows.some(r => r.some(b => b.id === n.after))).map(fresh)}
              {g.entries.some(whole) && <button type="button" className="btn add-entry" onClick={() => start({ after: g.entries.at(-1)!.last.id, like: like(g)!.id })}><Icon name="plus" />Add {/^[aeiou]/.test(nameOf(g.kind)) ? 'an' : 'a'} {nameOf(g.kind)}</button>}
            </section>
          ))}
          {edits.entries.filter(n => n.head).map(n => fold(n.id, n.head!.text, <section className="pdf-lines" key={n.id}>{fresh(n)}{edits.entries.filter(x => x.within === n.id).map(fresh)}{!LISTS.includes(n.head!.text) && <button type="button" className="btn add-entry" onClick={() => start({ after: n.after, like: n.like, within: n.id })}><Icon name="plus" />Add another</button>}</section>))}
          {newSections.length > 0 && fold('new', 'Add a new section', <section className="pdf-lines"><div className="chips">{newSections.map(s => <button type="button" className="chip" key={s.name} onClick={() => start({ after: place(s.kind), like: (modelFor(rows, s.kind) ?? sample)!.id, head: { like: flow[0].head!.id, text: s.name } })}><Icon name="plus" />{s.name}</button>)}</div></section>)}
        </div>
        <section className="finish">
          {fold('score', 'Resume Strength and job match', <>
            <p className="hint" role="status" hidden={!scoreStatus}>{scoreStatus}</p>
            <FileScorePanel onFix={fix} page={scored?.page ?? page} overflowLines={scored?.overflow} />
          </>)}
          {/* Font and fit notices arrive after typing. Keep them below the section buttons. */}
          <div className="fit-inline">{status}</div>
          {canShare && <div className="actions"><button type="button" className="btn big" disabled={!out || !current} onClick={() => make(true)}><Icon name="share" />Share</button></div>}
          {message && <p className={message.bad ? 'error' : 'ok'} role="status">{message.text}{message.bad && <> <button type="button" className="link" onClick={() => setTick(tick + 1)}>Try again</button></>}</p>}
          <p className="hint">Your PDF stays on this device. The file you uploaded is not changed.</p>
        </section>
      </main>
      <div className="undo-area">{undo && <p className="undo"><span role="status">Deleted {undo.name}</span><button type="button" onClick={() => change(undo.before)}>Undo</button></p>}</div>
      <aside className="desk" aria-label="Your page">{status}<div className="sheet">{sheet}</div></aside>
      <dialog ref={dialog} className="overlay" aria-label="Your page" onClick={e => e.target === dialog.current && dialog.current.close()}>
        <div className="overlay-head"><button type="button" className="btn" onClick={() => dialog.current?.close()}><Icon name="close" />Close</button></div>
        {status}<div className="sheet">{sheet}</div>
      </dialog>
    </div>
  );
}
