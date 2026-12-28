import { lazy, Suspense, useEffect, useState } from 'react';
import type { Resume } from './data/model';
import { store } from './data/store';
import { Editor } from './ui/Editor';
import { Home } from './ui/Home';
import { STEPS } from './ui/steps';

const FileEditor = lazy(() => import('./ui/FileEditor').then(module => ({ default: module.FileEditor })));

function find(id: string): Resume | null {
  const saved = store.get(id);
  if (saved) return saved;
  const draft = store.parse(sessionStorage.getItem('draft'));
  return draft?.id === id ? draft : null;
}
export function App() {
  const [hash, setHash] = useState(location.hash);
  const [open, setOpen] = useState<Resume | null>(null);
  useEffect(() => { const on = () => setHash(location.hash); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  const file = /^#\/file\/(\w+)/.exec(hash)?.[1];
  const m = /^#\/edit\/(\w+)(?:\/(\d+)(?:\/([\w-]+))?)?/.exec(hash), id = m?.[1] ?? '';
  if (id && open?.id !== id) { const r = find(id); if (r) { setOpen(r); return null; } }
  if (!id && open) { setOpen(null); return null; }
  if (file) return <Suspense fallback={<p role="status">Opening your PDF…</p>}><FileEditor key={file} id={file} /></Suspense>;
  if (id && !open) return <div className="lost"><h1>This resume is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/">See my resumes</a></div>;
  return open ? <Editor key={open.id} initial={open} step={Math.min(Math.max(Number(m?.[2] ?? 1), 1), STEPS.length) - 1} ask={m?.[3] ?? ''} /> : <Home />;
}
