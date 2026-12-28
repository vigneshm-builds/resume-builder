import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUpdateHold } from '../ui/fields';
import { Icon } from '../ui/icons';
import { buildPreview, pageAt, pagesOf } from './preview';
import { change, changed, findWords, pack, type CodeFile, type Place, type Source } from './project';
import { CannotChange, type Spot } from './scan';

const key = (p: Place) => `${p.path}\n${p.index}`;
const about: Partial<Record<Spot['role'], string>> = { picture: 'Picture description', address: 'Link goes to', label: 'Label' };

/** One piece of the manuscript, set in the style it has on the page */
const Words = memo(function Words({ path, index, spot, was, chosen, onChoose, onChange, onDraft }: { path: string; index: number; spot: Spot; was: string; /** Goes up each time these words are asked for */ chosen: number; onChoose: (p: Place) => void; onChange: (p: Place, v: string) => string; onDraft: (p: Place, v: string | null) => void }) {
  const [v, setV] = useState(spot.value), [error, setError] = useState(''), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setV(spot.value); setError(''); }, [spot.value]);
  useEffect(() => { if (chosen && box.current && document.activeElement !== box.current) { box.current.focus({ preventScroll: true }); box.current.scrollIntoView({ block: 'center' }); } }, [chosen]);
  // Browsers without field-sizing need the height set
  useEffect(() => { const b = box.current; if (b && !CSS.supports('field-sizing', 'content')) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight}px`; } }, [v]);
  const put = () => { onDraft({ path, index }, null); if (v === spot.value) return; const problem = onChange({ path, index }, v); setError(problem); if (!problem) setV(x => x); };
  const label = spot.name === 'content' ? 'Search result text' : about[spot.role] ?? (spot.role === 'text' ? 'Text' : spot.role === 'heading' ? 'Heading' : spot.role === 'link' ? 'Link' : 'Button');
  return (
    <li className={`words is-${spot.main ? spot.role : 'code'}${was !== spot.value ? ' is-new' : ''}`}>
      {spot.main ? about[spot.role] && <span className="about" aria-hidden="true">{label}</span> : <span className="about" aria-hidden="true">{spot.name || 'text'}</span>}
      <textarea ref={box} rows={1} spellCheck={spot.main} aria-label={`${label}, line ${spot.line} of ${path}`} value={v} onFocus={() => onChoose({ path, index })} onChange={e => { setV(e.target.value); onDraft({ path, index }, e.target.value === spot.value ? null : e.target.value); }} onBlur={put}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { setV(spot.value); setError(''); onDraft({ path, index }, null); } }} />
      {was !== spot.value && <del>{was}</del>}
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

  const choose = useCallback((p: Place) => { if (!group.current.some(g => key(g) === key(p))) group.current = []; setChosen(p); }, []);
  const type = useCallback((p: Place, v: string | null) => { draft.current = v === null ? null : { p, v }; setDrafting(v !== null); }, []);
  /** Show these words in the list, ready to type over */
  const show = (p: Place, together: Place[] = []) => { group.current = together; setChosen(p); setAsked(n => n + 1); setView('words'); setNote(together.length ? { text: `Your next change goes to all ${together.length} places.` } : null); };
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
  const tell = () => frame.current?.contentWindow?.postMessage({ portfolio: 'mode', edit: !mode.current }, '*');
  useEffect(tell, [using]);
  // Words clicked on the page
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      const d = e.data as { portfolio?: string; texts?: unknown; page?: unknown };
      if (e.source !== frame.current?.contentWindow) return;
      if (d?.portfolio === 'ready') { tell(); return; }
      if (d?.portfolio !== 'words' || !Array.isArray(d.texts)) return;
      const found = findWords(latest.current, d.texts.filter((t): t is string => typeof t === 'string').slice(0, 6), !!live || still);
      const go = !still && !live && typeof d.page === 'string' && d.page ? pageAt(at, d.page, pages) : undefined;
      if (go && go !== at) { setPage(go); return; }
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

  const q = query.trim().toLowerCase(), pick = chosen && key(chosen);
  const shown = useMemo(() => files.map(f => ({ f, rows: f.spots.map((s, i) => ({ s, i })).filter(({ s, i }) => (all || s.main || f.was[i] !== s.value) && s.value.trim() && (!q || s.value.toLowerCase().includes(q))) })).filter(x => x.rows.length), [files, all, q]);
  const count = shown.reduce((n, x) => n + x.rows.length, 0), file = chosen && files.find(f => f.path === chosen.path), spot = file?.spots[chosen!.index];
  const lines = file && spot ? file.text.split('\n').slice(Math.max(0, spot.line - 3), spot.line + 2) : [], first = spot ? Math.max(1, spot.line - 2) : 1;
  const from = file && spot ? spot.start - (file.text.lastIndexOf('\n', spot.start - 1) + 1) : 0, cut = from > 48 ? from - 24 : 0, long = spot ? Math.min(from + spot.end - spot.start, lines[spot.line - first]?.length ?? 0) : 0;
  const other = shown.filter(x => x.f.other);
  const showFile = ({ f, rows }: typeof shown[number]) => (
    <section key={f.path} aria-label={f.path}><h2>{f.path}{changed(f) && <small>changed</small>}</h2>
      <ul>{rows.map(({ s, i }) => <Words key={i} path={f.path} index={i} spot={s} was={f.was[i]} chosen={pick === `${f.path}\n${i}` ? asked + 1 : 0} onChoose={choose} onChange={edit} onDraft={type} />)}</ul></section>
  );

  return (
    <div className={`codes view-${view}${site ? '' : ' no-site'}`}>
      <header className="bar">
        <button type="button" className="tool" aria-label="Close this project" onClick={() => { if (!unsaved || confirm('Leave without saving? Your new words will be lost.')) onClose(); }}><Icon name="back" /></button>
        <p className="bar-name">{source.name}</p>
        <p className="bar-saved" role="status">{dirty.length ? `${dirty.length} ${dirty.length === 1 ? 'file' : 'files'} not saved` : history.length ? 'Saved' : ''}</p>
        <button type="button" className="btn" disabled={!history.length} onClick={undo}>Undo</button>
        {source.kind !== 'studio' && <button type="button" className="btn primary" disabled={!unsaved || busy} onClick={() => void save()}>{source.write ? 'Save to my folder' : 'Download my code'}</button>}
      </header>
      {site && <div className="views" role="group" aria-label="Show"><button type="button" aria-pressed={view === 'words'} onClick={() => setView('words')}>Words</button><button type="button" aria-pressed={view === 'site'} onClick={() => setView('site')}>Website</button></div>}
      <main className="script">
        <h1 className="sr">The words in {source.name}</h1>
        <div className="seek">
          <input type="search" aria-label="Search your words" placeholder={`Search ${source.name}`} value={query} onChange={e => setQuery(e.target.value)} />
          <label className="tick"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />Show text used by the code too</label>
        </div>
        {!count && <div className="none"><p>{q ? `Nothing in the code says “${query.trim()}”.` : 'We found no words for visitors in these files.'}</p>{!all && <button type="button" className="btn" onClick={() => setAll(true)}>Look in all text</button>}</div>}
        {shown.filter(x => !x.f.other).map(showFile)}
        {other.length > 0 && <details className="other-files" open={!!q || undefined}><summary>Other files</summary>{other.map(showFile)}</details>}
        {source.unread.length > 0 && <details className="unread"><summary>{source.unread.length} {source.unread.length === 1 ? 'file' : 'files'} could not be read</summary><p>These use a format we cannot read yet, are very large, or have a mistake in the code.</p><ul>{source.unread.map(u => <li key={u}>{u}</li>)}</ul></details>}
      </main>
      <aside className="side" aria-label="Your website and code">
        {site ? <div className="site">
          <div className="site-bar">{!still && <div className="modes" role="group" aria-label="Clicking the website"><button type="button" aria-pressed={!using} onClick={() => setUsing(false)}>Change words</button><button type="button" aria-pressed={using} onClick={() => setUsing(true)}>Use the website</button></div>}
          {!still && !live && pages.length > 1 && <label className="pages">Page<select value={at} onChange={e => setPage(e.target.value)}>{pages.map(p => <option key={p}>{p}</option>)}</select></label>}
          {still && <p className="hint">{source.stillReason && `${source.stillReason} `}This is a still preview of your last build. Your edits change the source code. Rebuild and reopen the project to see them here.</p>}</div>
          <iframe key={turn} ref={frame} title={still ? 'Still preview of your last build' : 'Your website. Click any words to change them.'} sandbox={live && !still ? undefined : 'allow-scripts'} src={live} srcDoc={live ? undefined : html} />
        </div> : <div className="needs"><h2>Want to click the words on the page itself?</h2><p>This project has to run before it can be seen. If you have this app’s code on your computer, open a terminal in its folder and run this with the path of your project:</p><code>npm run studio -- "C:\path\to\{source.name}"</code></div>}
        <div className="where">{spot && file
          ? <><p>{file.path}, line {spot.line}</p><pre tabIndex={0} aria-label="The code around these words">{lines.map((l, i) => <span key={i} className={first + i === spot.line ? 'on' : undefined}><i>{first + i}</i>{first + i === spot.line ? <>{cut > 0 && '…'}{l.slice(cut, from)}<mark>{l.slice(from, Math.min(long, from + 300))}</mark>{l.slice(long, long + 200)}</> : l.slice(0, 300)}{'\n'}</span>)}</pre></>
          : <p>{site ? 'Click any words on the website or in the list.' : 'Click any words to see where they are in the code.'}</p>}</div>
      </aside>
      {note && <div className="note" role="status"><div><p className={note.bad ? 'error' : undefined}>{note.text}</p>
        {note.choices && <ul className="choose">{note.choices.map(c => { const f = files.find(x => x.path === c.path)!; return <li key={key(c)}><button type="button" onClick={() => show(c)}><b>{f.spots[c.index].value.slice(0, 80)}</b><span>{c.path}, line {f.spots[c.index].line}</span></button></li>; })}</ul>}
        {note.choices && new Set(note.choices.map(c => files.find(f => f.path === c.path)?.spots[c.index]?.value)).size === 1 && <button type="button" className="btn" onClick={() => show(note.choices![0], note.choices)}>Change all {note.choices.length} together</button>}</div>
        <button type="button" className="tool" aria-label="Close this message" onClick={() => setNote(null)}><Icon name="close" /></button></div>}
    </div>
  );
}
