import { lazy, Suspense, useEffect, useState } from 'react';
import type { Resume } from './data/model';
import { store } from './data/store';
import { Editor } from './ui/Editor';
import { Home } from './ui/Home';
import { STEPS } from './ui/steps';

const PortfolioHome = lazy(() => import('./portfolio/PortfolioHome').then(module => ({ default: module.PortfolioHome })));
const PortfolioPage = lazy(() => import('./portfolio/PortfolioEditor').then(module => ({ default: module.PortfolioPage })));
const CodeHome = lazy(() => import('./code/CodeHome').then(module => ({ default: module.CodeHome })));
const FileEditor = lazy(() => import('./ui/FileEditor').then(module => ({ default: module.FileEditor })));

export function App() {
  const [hash, setHash] = useState(location.hash);
  const [open, setOpen] = useState<Resume | null>(null);
  useEffect(() => { const on = () => setHash(location.hash); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  const file = /^#\/file\/(\w+)/.exec(hash)?.[1];
  const m = /^#\/edit\/(\w+)(?:\/(\d+)(?:\/([\w-]+))?)?/.exec(hash), id = m?.[1] ?? '';
  if (id && open?.id !== id) {
    const r = store.get(id);
    if (r) { setOpen(r); return null; }
    return <main className="lost"><h1>This resume is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/">See my resumes</a></main>;
  }
  if (!id && open) { setOpen(null); return null; }
  const folio = /^#\/portfolio(?:\/(\w+))?/.exec(hash);
  if (folio) return <Suspense fallback={<p role="status">Opening…</p>}>{folio[1] ? <PortfolioPage key={folio[1]} id={folio[1]} /> : <PortfolioHome />}</Suspense>;
  if (/^#\/code\b/.test(hash)) return <Suspense fallback={<p role="status">Opening…</p>}><CodeHome /></Suspense>;
  if (file) return <Suspense fallback={<p role="status">Opening your PDF…</p>}><FileEditor key={file} id={file} /></Suspense>;
  return open ? <Editor key={open.id} initial={open} step={Math.min(Math.max(Number(m?.[2] ?? 1), 1), STEPS.length) - 1} ask={m?.[3] ?? ''} /> : <Home />;
}
