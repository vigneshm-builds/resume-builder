import { useEffect, useRef, useState } from 'react';
import { CodeEditor } from './CodeEditor';
import { canOpenFolder, openCopy, openStudio, openFolder, openZip, type Source } from './project';
import { CannotChange, replace, scan } from './scan';
import { Foot, Top } from '../ui/Top';
import './code.css';

const CODE = `<section className="hero">\n  <h1>Hi, I&apos;m Asha</h1>\n  <p>I build maps that\n    farmers can read.</p>\n</section>`;
/** The real finder and the real replacer, on five lines of code */
function Demo() {
  const [code, setCode] = useState(CODE), all = scan('Hero.jsx', code), [draft, setDraft] = useState<string[]>([]), spots = all.filter(s => s.main), was = scan('Hero.jsx', CODE).filter(s => s.main);
  const type = (i: number, v: string) => { setDraft(d => { const n = [...d]; n[i] = v; return n; }); if (v.trim()) try { setCode(c => replace('Hero.jsx', c, scan('Hero.jsx', c).filter(s => s.main)[i], v)); } catch { /* keep the last good code */ } };
  let at = 0; const parts: React.ReactNode[] = [];
  spots.forEach((s, i) => { parts.push(code.slice(at, s.start), s.value === was[i].value ? <b key={i}>{code.slice(s.start, s.end)}</b> : <mark key={i}>{code.slice(s.start, s.end)}</mark>); at = s.end; }); parts.push(code.slice(at));
  return (
    <div className="demo" role="group" aria-label="Try it">
      <ul>{spots.map((s, i) => <li key={i} className={`words is-${s.role}${s.value !== was[i].value ? ' is-new' : ''}`}><textarea rows={1} aria-label={i ? 'Text' : 'Heading'} value={draft[i] ?? s.value} onChange={e => type(i, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} /></li>)}</ul>
      <pre aria-label="The code changes as you type">{parts}</pre>
    </div>
  );
}

export function CodeHome() {
  const [source, setSource] = useState<Source | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), folder = useRef<HTMLInputElement>(null), zip = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!source) document.title = 'Edit your portfolio code | Resume Builder'; }, [source]);
  const opener = useRef<'zip' | 'folder' | null>(null);
  useEffect(() => {
    if (source) document.querySelector<HTMLInputElement>('.codes .seek input')?.focus({ preventScroll: true });
    else if (opener.current) document.querySelector<HTMLButtonElement>('[data-open="' + opener.current + '"]')?.focus({ preventScroll: true });
  }, [source]);
  const direct = canOpenFolder(), copy = 'webkitdirectory' in document.createElement('input');
  const key = /^#\/code\/studio\/(\w+)/.exec(location.hash)?.[1] ?? '';
  useEffect(() => { if (key) void open(() => openStudio(key)); }, []);
  const open = async (get: () => Promise<Source>) => {
    setBusy(true); setError('');
    try { const s = await get(); if (s.files.length) setSource(s); else setError(`We found no HTML, JavaScript, TypeScript, JSON or Markdown with words in ${s.name}. Choose your project folder or a ZIP of it.`); }
    catch (e) { if ((e as Error).name !== 'AbortError') setError(e instanceof CannotChange ? e.message : 'This could not be opened. Choose the project folder itself, or a zip of it.'); }
    finally { setBusy(false); }
  };
  if (source) { const run = source as Partial<{ site: string; reload: boolean }>; return <CodeEditor source={source} live={run.site} reload={run.reload} onClose={() => { if (key) history.replaceState(null, '', '#/code'); setSource(null); }} />; }
  if (key && !error) return <p role="status" className="wait">Reading your code…</p>;
  return (
    <div className="code-home">
      <Top here="code" />
      <main className="wrap">
        <div className="code-open">
          <h1>Edit a website</h1>
          <p className="sub">Type over the words in your website. Only those words change in the code. Your files stay on this device.</p>
          <div className="actions">
            {direct && <button type="button" className="btn primary big" disabled={busy} data-open="folder" onClick={() => { opener.current = 'folder'; void open(openFolder); }}>{busy ? 'Reading your code…' : 'Open my project folder'}</button>}
            <button type="button" className={direct ? 'btn big' : 'btn primary big'} disabled={busy} data-open="zip" onClick={() => { opener.current = 'zip'; zip.current?.click(); }}>{!direct && busy ? 'Reading your code…' : 'Open a zip'}</button>
            {!direct && copy && <button type="button" className="btn big" disabled={busy} data-open="folder" onClick={() => { opener.current = 'folder'; folder.current?.click(); }}>Open a folder copy</button>}
          </div>
          {!direct && <p className="hint">This browser can’t save to a folder directly. Download your edits as a ZIP.</p>}
          <p className="error" role="alert">{error}</p>
          <p className="hint">Works with HTML, JavaScript, TypeScript, React and Next.js.</p>
        </div>
        <Demo />
      </main>
      <Foot />
      <input ref={folder} type="file" hidden {...{ webkitdirectory: '' }} onChange={e => { const l = e.target.files; if (l?.length) void open(() => openCopy(l)).finally(() => { if (folder.current) folder.current.value = ''; }); }} />
      <input ref={zip} type="file" accept=".zip,application/zip" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void open(async () => openZip(f.name, new Uint8Array(await f.arrayBuffer()))).finally(() => { if (zip.current) zip.current.value = ''; }); }} />
    </div>
  );
}
