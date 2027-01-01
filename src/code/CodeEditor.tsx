import { focusHeading } from '../ui/fields';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arrange, type Group, type PagePart, type Row } from './arrange';
import { useUpdateHold } from '../ui/fields';
import { Icon } from '../ui/icons';
import { buildPreview, pageAt, pagesOf } from './preview';
import { change, changed, findWords, pack, type CodeFile, type Place, type Source } from './project';
import { CannotChange, type Spot } from './scan';

const key = (p: Place) => `${p.path}\n${p.index}`;
const about: Partial<Record<Spot['role'], string>> = { picture: 'Picture description', address: 'Link goes to', label: 'Label for screen readers', heading: 'Heading', text: 'Text', link: 'Link words', button: 'Button' };

/** Some words you can type over */
const Words = memo(function Words({ path, index, spot, was, chosen, twins, onChoose, onTogether, onChange, onDraft }: { twins?: Place[]; onTogether: (p: Place, all: Place[]) => void; path: string; index: number; spot: Spot; was: string; /** Goes up each time these words are asked for */ chosen: number; onChoose: (p: Place) => void; onChange: (p: Place, v: string) => string; onDraft: (p: Place, v: string | null) => void }) {
  const [v, setV] = useState(spot.value), [error, setError] = useState(''), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setV(spot.value); setError(''); }, [spot.value]);
  useEffect(() => { if (chosen && box.current && document.activeElement !== box.current) { box.current.focus({ preventScroll: true }); box.current.scrollIntoView({ block: 'center' }); } }, [chosen]);
  // Browsers without field-sizing need the height set
  useEffect(() => { const b = box.current; if (b && !CSS.supports('field-sizing', 'content')) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight}px`; } }, [v]);
  const put = () => { onDraft({ path, index }, null); if (v === spot.value) return; const problem = onChange({ path, index }, v); setError(problem); if (!problem) setV(x => x); };
  const label = !spot.main ? spot.name || 'Text in the code' : spot.name === 'content' ? 'Search result text' : about[spot.role]!;
  return (
    <li className={`words is-${spot.main ? spot.role : 'code'}${was !== spot.value ? ' is-new' : ''}`}>
      <span className="about" aria-hidden="true">{label}</span>
      <textarea ref={box} rows={1} spellCheck={spot.main} aria-label={`${label}, line ${spot.line} of ${path}`} value={v} onFocus={() => onChoose({ path, index })} onChange={e => { setV(e.target.value); onDraft({ path, index }, e.target.value === spot.value ? null : e.target.value); }} onBlur={put}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { setV(spot.value); setError(''); onDraft({ path, index }, null); } }} />
      {was !== spot.value && <del>{was}</del>}
      {!!twins?.length && !!chosen && <p className="twins">Your code has these words in {twins.length + 1} places. <button type="button" className="link" onMouseDown={e => e.preventDefault()} onClick={() => onTogether({ path, index }, [{ path, index }, ...twins])}>Change them together</button></p>}
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  );
});

export function CodeEditor({ source, onClose, live, reload }: { source: Source; onClose: () => void; /** The address of a running project */ live?: string; /** The page does not redraw itself after a change */ reload?: boolean }) {
  const [files, setFiles] = useState(source.files), latest = useRef(files), [chosen, setChosen] = useState<Place | null>(null), [query, setQuery] = useState(''), [all, setAll] = useState(false);
  const [history, setHistory] = useState<{ files: CodeFile[]; words: string }[]>([]), [note, setNote] = useState<{ bad?: boolean; text: string; choices?: Place[] } | null>(null), [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(0), draft = useRef<{ p: Place; v: string } | null>(null), [drafting, setDrafting] = useState(false), group = useRef<Place[]>([]);
  const pages = useMemo(() => pagesOf(files), [files]), [page, setPage] = useState(''), [html, setHtml] = useState(''), frame = useRef<HTMLIFrameElement>(null), [view, setView] = useState<'words' | 'site'>('words');
  const [using, setUsing] = useState(false), [turn, setTurn] = useState(0), saving = useRef(Promise.resolve(''));
  const at = source.build || page || pages[0] || '', dirty = files.filter(changed), site = live || at;
  const still = !!source.build;
  const [outline, setOutline] = useState<{ at: string; parts: PagePart[] } | null>(null), [open, setOpen] = useState<string | null>(null), [others, setOthers] = useState(false), sent = useRef(new Set<string>()), scrolled = useRef(0), quiet = useRef(false);
  const put = (next: CodeFile[]) => { latest.current = next; setFiles(next); };

  useEffect(() => { document.title = `${source.name} | Resume Builder`; }, [source]);
  useEffect(() => {
    if (live || !at || still) return;
    let on = true;
    const t = setTimeout(() => { void buildPreview(source, files, at).then(h => { if (on) setHtml(h); }); }, html ? 250 : 0);
    return () => { on = false; clearTimeout(t); };
  }, [files, at, source, live, still]);
  useEffect(() => {
    if (live || !source.build) return;
    let current = true;
    const path = source.build;
    void import('./snapshot').then(({ buildSnapshot }) => buildSnapshot(source.read, path)).then(
      html => { if (current) setHtml(html); },
      () => { if (current) setNote({ bad: true, text: 'The last build could not be read.' }); },
    );
    return () => { current = false; };
  }, [live, source]);
  const unsaved = dirty.length > 0 || drafting;
  useEffect(() => { if (!unsaved) return; const ask = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', ask); return () => removeEventListener('beforeunload', ask); }, [unsaved]);
  useUpdateHold(unsaved ? 'Save your changes before you update the app.' : undefined);

  const choose = useCallback((p: Place) => { quiet.current = false; if (!group.current.some(g => key(g) === key(p))) group.current = []; setChosen(p); }, []);
  const type = useCallback((p: Place, v: string | null) => { draft.current = v === null ? null : { p, v }; setDrafting(v !== null); if (v === null) sync(); else swap(p, v); }, []);
  /** Show these words in the list, ready to type over */
  const show = (p: Place, together: Place[] = []) => { quiet.current = true; group.current = together; setOpen(groupsNow.current.find(g => g.rows.some(r => key(r) === key(p)))?.id ?? null); if (groupsNow.current.some(g => g.kind !== 'part' && g.rows.some(r => key(r) === key(p)))) setOthers(true); setChosen(p); setAsked(n => n + 1); setView('words'); setNote(together.length ? { text: `Your next change goes to all ${together.length} places.` } : null); };
  const store = async (f: CodeFile) => {
    if (!source.write) return '';
    try { await source.write(f); put(latest.current.map(x => (x.path === f.path ? { ...x, saved: f.text } : x))); if (reload) setTurn(t => t + 1); return ''; }
    catch (e) { return e instanceof CannotChange ? e.message : `${f.path} could not be written. Check that the folder still exists and is not read-only.`; }
  };
  // One save at a time, each checked against the one before it
  const queue = (path: string) => (saving.current = saving.current.then(() => { const f = latest.current.find(x => x.path === path)!; return changed(f) ? store(f) : ''; }));
  const edit = useCallback((p: Place, v: string) => {
    const first = latest.current.find(x => x.path === p.path)!, words = first.spots[p.index].value;
    // From the end of each file, so earlier places keep their number
    const places = (group.current.some(g => key(g) === key(p)) ? group.current : [p]).filter(g => latest.current.find(f => f.path === g.path)?.spots[g.index]?.value === words).sort((a, b) => b.index - a.index);
    try {
      const next = new Map<string, CodeFile>();
      for (const g of places) next.set(g.path, change(next.get(g.path) ?? latest.current.find(f => f.path === g.path)!, g.index, v));
      const before = latest.current.filter(f => next.has(f.path) && next.get(f.path) !== f); if (!before.length) return '';
      put(latest.current.map(f => next.get(f.path) ?? f)); setHistory(h => [...h, { files: before, words }]); setNote(places.length > 1 ? { text: `Changed in ${places.length} places.` } : null); group.current = [];
      if (source.kind === 'studio') for (const f of before) void queue(f.path).then(problem => problem && setNote({ bad: true, text: problem }));
      return '';
    } catch (e) { return e instanceof CannotChange ? e.message : 'These words could not be put in the code.'; }
  }, [source]);
  const undo = () => {
    const last = history.at(-1); if (!last) return;
    put(latest.current.map(f => { const old = last.files.find(o => o.path === f.path); return old ? { ...old, saved: f.saved } : f; })); setHistory(h => h.slice(0, -1)); setNote({ text: `Put back “${last.words.slice(0, 60)}”` });
    if (source.kind === 'studio') for (const f of last.files) void queue(f.path).then(problem => problem && setNote({ bad: true, text: problem }));
  };
  const save = async () => {
    if (draft.current) { const { p, v } = draft.current; type(p, null); if (edit(p, v)) return; }
    setBusy(true);
    try {
      if (source.write) {
        const problems: string[] = []; let n = 0;
        for (const f of latest.current.filter(changed)) { const problem = await store(f); if (problem) problems.push(problem); else n++; }
        setNote(problems.length ? { bad: true, text: `${problems.join(' ')} Your other files are saved. Open the folder again to load the newer version.` } : { text: `Saved ${n} ${n === 1 ? 'file' : 'files'} in ${source.name}.` });
      } else {
        const url = URL.createObjectURL(new Blob([pack(source, latest.current)], { type: 'application/zip' })), a = document.createElement('a');
        a.href = url; a.download = `${source.name}${source.kind === 'copy' ? '-changes' : ''}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
        put(latest.current.map(f => ({ ...f, saved: f.text })));
        setNote({ text: source.kind === 'copy' ? 'Downloaded the changed files. Unzip them over your project folder.' : 'Downloaded your whole project with the new words.' });
      }
    } finally { setBusy(false); }
  };

  const mode = useRef(using); mode.current = using;
  const post = (data: object) => frame.current?.contentWindow?.postMessage(data, '*');
  const tell = () => post({ portfolio: 'mode', edit: !mode.current });
  useEffect(tell, [using]);
  // The page beside the list shows the new words at once. A running project redraws itself.
  const rowOf = (p: Place): Row => groupsNow.current.flatMap(g => g.rows).find(r => key(r) === key(p)) ?? p;
  const swap = (p: Place, to: string) => { if (live) return; const f = latest.current.find(x => x.path === p.path); if (!f || f.other) return; sent.current.add(key(p)); post({ portfolio: 'swap', id: key(p), from: f.was[p.index], to, nth: rowOf(p).nth }); };
  const sync = () => { if (still) for (const f of latest.current) if (!f.other) f.spots.forEach((s, index) => { if (s.value !== f.was[index] || sent.current.has(`${f.path}\n${index}`)) swap({ path: f.path, index }, s.value); }); };
  useEffect(sync, [files]);
  const lookAt = (p: Row) => { const f = latest.current.find(x => x.path === p.path); if (f) post({ portfolio: 'find', id: key(p), from: f.spots[p.index].value, nth: rowOf(p).nth }); };
  useEffect(() => { if (chosen && !quiet.current) lookAt(chosen); }, [chosen]);
  // Words clicked on the page
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      const d = e.data as { portfolio?: string; texts?: unknown; page?: unknown; parts?: unknown; of?: unknown; y?: unknown };
      if (e.source !== frame.current?.contentWindow) return;
      if (d?.portfolio === 'ready') { tell(); return; }
      if (d?.portfolio === 'at') { if (typeof d.y === 'number') scrolled.current = d.y; return; }
      if (d?.portfolio === 'outline') {
        // The page before this one can still be talking while the next is made
        if (typeof d.of === 'string' && d.of !== at) return;
        const parts = (Array.isArray(d.parts) ? d.parts as PagePart[] : []).filter(x => typeof x?.title === 'string' && Array.isArray(x.words)).map(x => ({ title: x.title.slice(0, 120), words: x.words.filter(w => typeof w === 'string') }));
        // Once somebody is typing, the list keeps its order
        setOutline(o => (o?.at === at && (editedRef.current || o.parts.flatMap(x => x.words).length >= parts.flatMap(x => x.words).length) ? o : { at, parts }));
        sync(); return;
      }
      if (d?.portfolio !== 'words' || !Array.isArray(d.texts)) return;
      const found = findWords(latest.current, d.texts.filter((t): t is string => typeof t === 'string').slice(0, 6), !!live || still);
      const go = !still && !live && typeof d.page === 'string' && d.page ? pageAt(at, d.page, pages) : undefined;
      if (go && go !== at) { scrolled.current = 0; setPage(go); return; }
      setQuery('');
      if (found.length === 1) show(found[0]);
      else {
        group.current = [];
        setChosen(null);
        if (!found.length) setNote({ text: 'We could not find a sure match for those words in the source code.' });
        else setNote({ text: 'These words are in more than one place. Which one do you want to change?', choices: found });
      }
    };
    addEventListener('message', hear); return () => removeEventListener('message', hear);
  }, [at, pages, live, still]);

  const editedRef = useRef(false); editedRef.current = history.length > 0 || drafting;
  const spots = files.map(f => f.spots.length).join();
  const groups = useMemo(() => arrange(latest.current, outline?.parts ?? [], still || live ? '' : at), [outline, spots, source]), groupsNow = useRef(groups); groupsNow.current = groups;
  const q = query.trim().toLowerCase(), pick = chosen && key(chosen);
  const byPath = useMemo(() => new Map(files.map(f => [f.path, f])), [files]);
  const shown = useMemo(() => groups.map(g => ({ ...g, rows: g.rows.filter(({ path, index }) => { const f = byPath.get(path)!, s = f.spots[index]; return s && (all || s.main || f.was[index] !== s.value) && s.value.trim() && (!q || s.value.toLowerCase().includes(q)); }) })).filter(g => g.rows.length), [groups, byPath, all, q]);
  const count = shown.reduce((n, x) => n + x.rows.length, 0), file = chosen && byPath.get(chosen.path), spot = file?.spots[chosen!.index];
  const lines = file && spot ? file.text.split('\n').slice(Math.max(0, spot.line - 3), spot.line + 2) : [], first = spot ? Math.max(1, spot.line - 2) : 1;
  const from = file && spot ? spot.start - (file.text.lastIndexOf('\n', spot.start - 1) + 1) : 0, cut = from > 48 ? from - 24 : 0, long = spot ? Math.min(from + spot.end - spot.start, lines[spot.line - first]?.length ?? 0) : 0;
  const parts = shown.filter(g => g.kind === 'part'), unseen = shown.filter(g => g.kind === 'unseen'), other = shown.filter(g => g.kind === 'file');
  const opened = open ?? (parts.find(g => g.rows.some(r => byPath.get(r.path)!.spots[r.index].role === 'heading')) ?? parts[0])?.id ?? '';
  const together = (p: Place, list: Place[]) => show(p, list);
  const showGroup = (g: Group) => {
    const isOpen = !!q || g.id === opened, news = g.rows.filter(r => { const f = byPath.get(r.path)!; return f.was[r.index] !== f.spots[r.index].value; }).length;
    return (
      <section key={g.id} className="part"><h2><button type="button" aria-expanded={isOpen} onClick={e => { const part = e.currentTarget.closest('section'); setOpen(isOpen ? '' : g.id); if (!isOpen) requestAnimationFrame(() => part?.scrollIntoView({ block: 'start' })); if (!isOpen && g.kind === 'part') lookAt(g.rows[0]); }}><span>{g.title}</span>{news > 0 && <small className="news">{news} changed</small>}<small>{g.rows.length}</small><Icon name={isOpen ? 'up' : 'down'} /></button></h2>
        {isOpen && <ul>{g.rows.map(r => { const f = byPath.get(r.path)!; return <Words key={key(r)} path={r.path} index={r.index} spot={f.spots[r.index]} was={f.was[r.index]} twins={r.twins} chosen={pick === key(r) ? asked + 1 : 0} onChoose={choose} onTogether={together} onChange={edit} onDraft={type} />; })}</ul>}</section>
    );
  };

  return (
    <div className={`codes view-${view}${site ? '' : ' no-site'}`}>
      <header className="bar">
        <button type="button" className="tool" aria-label="Close this project" onClick={() => { if (!unsaved || confirm('Leave without saving? Your new words will be lost.')) onClose(); }}><Icon name="back" /></button>
        <h1 className="bar-name" tabIndex={-1} ref={focusHeading}>{source.name}</h1>
        <p className="bar-saved" role="status">{dirty.length ? `${dirty.length} ${dirty.length === 1 ? 'file' : 'files'} not saved` : history.length ? 'Saved' : ''}</p>
        <button type="button" className="btn" disabled={!history.length} onClick={undo}>Undo</button>
        {source.kind !== 'studio' && <button type="button" className="btn primary" disabled={!unsaved || busy} onClick={() => void save()}>{source.write ? 'Save to my folder' : 'Download my code'}</button>}
      </header>
      {site && <div className="views" role="group" aria-label="Show"><button type="button" aria-pressed={view === 'words'} onClick={() => setView('words')}>Words</button><button type="button" aria-pressed={view === 'site'} onClick={() => setView('site')}>Website</button></div>}
      <main className="script" data-scroll-place="script">
        <div className="seek"><input type="search" aria-label="Search your words" placeholder="Find any words" value={query} onChange={e => setQuery(e.target.value)} /></div>
        {!q && parts.length > 0 && <p className="hint">{outline?.parts.length ? 'These follow your page from top to bottom. You can also click any words on the page.' : 'Open a file to see its words.'}</p>}
        {!count && <div className="none"><p>{q ? `Nothing in the code says “${query.trim()}”.` : 'We found no words for visitors in these files.'}</p>{!all && <button type="button" className="btn" onClick={() => setAll(true)}>Look in all text</button>}</div>}
        {parts.map(showGroup)}
        {(unseen.length > 0 || other.length > 0) && <div className="further"><button type="button" className="link" aria-expanded={others || !!q} onClick={() => setOthers(!others)}>{others ? 'Hide words not on this page' : 'Words not on this page'}</button>
          {(others || q) && <>
            {unseen.length > 0 && <p className="hint">Menu labels, search result text and words that appear only sometimes.</p>}{unseen.map(showGroup)}
            {other.length > 0 && <><h2 className="further-h">Other files in your folder</h2><p className="hint">Notes and files your website does not use.</p>{other.map(showGroup)}</>}
            <label className="tick"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />Show text used by the code too</label></>}</div>}
        {source.unread.length > 0 && <details className="unread"><summary>{source.unread.length} {source.unread.length === 1 ? 'file' : 'files'} could not be read</summary><p>These use a format we cannot read yet, are very large, or have a mistake in the code.</p><ul>{source.unread.map(u => <li key={u}>{u}</li>)}</ul></details>}
      </main>
      <aside className="side" aria-label="Your website and code">
        {site ? <div className="site">
          <div className="site-bar">{!still && <div className="modes" role="group" aria-label="Clicking the website"><button type="button" aria-pressed={!using} onClick={() => setUsing(false)}>Change words</button><button type="button" aria-pressed={using} onClick={() => setUsing(true)}>Use the website</button></div>}
          {!still && !live && pages.length > 1 && <label className="pages">Page<select value={at} onChange={e => { scrolled.current = 0; setOpen(null); setPage(e.target.value); }}>{pages.map(p => <option key={p}>{p}</option>)}</select></label>}
          {still && <p className="hint">Your new words show here as you type. Save them, then rebuild your website to publish them.{source.stillReason && ` ${source.stillReason}`}</p>}</div>
          {/* An empty srcDoc can finish navigating after the real document on a fast ZIP open. */}
          {(live || html) && <iframe key={turn} ref={frame} onLoad={() => { if (scrolled.current) post({ portfolio: 'to', y: scrolled.current }); }} title={still ? 'Still preview of your last build' : 'Your website. Click any words to change them.'} sandbox={live && !still ? undefined : 'allow-scripts'} src={live} srcDoc={live ? undefined : html} />}
        </div> : <div className="needs"><h2>Want to click the words on the page itself?</h2><p>This project has to run before it can be seen. If you have this app’s code on your computer, open a terminal in its folder and run this with the path of your project:</p><code>npm run studio -- "C:\path\to\{source.name}"</code></div>}
        {spot && file && <details className="code-location"><summary>Show these words in the code</summary><p>{file.path}, line {spot.line}</p><pre tabIndex={0} aria-label="The code around these words">{lines.map((l, i) => <span key={i} className={first + i === spot.line ? 'on' : undefined}><i>{first + i}</i>{first + i === spot.line ? <>{cut > 0 && '…'}{l.slice(cut, from)}<mark>{l.slice(from, Math.min(long, from + 300))}</mark>{l.slice(long, long + 200)}</> : l.slice(0, 300)}{'\n'}</span>)}</pre></details>}
      </aside>
      {note && <div className="studio-note" role="status"><div><p className={note.bad ? 'error' : undefined}>{note.text}</p>
        {note.choices && <ul className="choose">{note.choices.map(c => { const f = files.find(x => x.path === c.path)!; return <li key={key(c)}><button type="button" onClick={() => show(c)}><b>{f.spots[c.index].value.slice(0, 80)}</b><span>{c.path}, line {f.spots[c.index].line}</span></button></li>; })}</ul>}
        {note.choices && new Set(note.choices.map(c => files.find(f => f.path === c.path)?.spots[c.index]?.value)).size === 1 && <button type="button" className="btn" onClick={() => show(note.choices![0], note.choices)}>Change all {note.choices.length} together</button>}</div>
        <button type="button" className="tool" aria-label="Close this message" onClick={() => setNote(null)}><Icon name="close" /></button></div>}
    </div>
  );
}
