import { useEffect, useLayoutEffect, useState } from 'react';
import type { Resume } from './data/model';
import { store } from './data/store';
import { Editor } from './ui/Editor';
import { Home } from './ui/Home';
import { Screen, screen } from './ui/Screen';
import { STEPS } from './ui/steps';

const PortfolioHome = screen(() => import('./portfolio/PortfolioHome').then(module => module.PortfolioHome));
const TemplateRoom = screen(() => import('./ui/TemplateRoom').then(module => module.TemplateRoom));
const Licences = screen(() => import('./ui/Licences').then(module => module.Licences));
const PortfolioPage = screen(() => import('./portfolio/PortfolioEditor').then(module => module.PortfolioPage));
const CodeHome = screen(() => import('./code/CodeHome').then(module => module.CodeHome));
const FileEditor = screen(() => import('./ui/FileEditor').then(module => module.FileEditor));

/** A new screen starts at its top. Going back returns to where you were. */
const places = new Map<string, number>();
let back = false;
(window as { navigation?: EventTarget }).navigation?.addEventListener('navigate', e => { back = (e as Event & { navigationType?: string }).navigationType === 'traverse'; places.set(location.hash, scrollY); });

export function App() {
  const [hash, setHash] = useState(location.hash);
  const [open, setOpen] = useState<Resume | null>(null);
  // Each saved thing is a screen of its own. Looking at another design in a room is not.
  const room = /^#\/(?:edit|file|portfolio(?!\/look))\/\w+/.exec(hash)?.[0] ?? hash.split('/')[1] ?? '';
  useLayoutEffect(() => { scrollTo({ top: back ? places.get(hash) ?? 0 : 0, behavior: 'instant' }); }, [room]);
  useEffect(() => { const on = () => setHash(location.hash); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  const file = /^#\/file\/(\w+)/.exec(hash)?.[1];
  const m = /^#\/edit\/(\w+)(?:\/(\d+)(?:\/([\w-]+))?)?/.exec(hash), id = m?.[1] ?? '';
  if (id && open?.id !== id) {
    const r = store.get(id);
    if (r) { setOpen(r); return null; }
    return <main className="lost"><h1>This resume is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/">See my resumes</a></main>;
  }
  if (!id && open) { setOpen(null); return null; }
  const folio = /^#\/portfolio\/(\w+)$/.exec(hash)?.[1];
  if (folio) return <Screen key={folio} opening="Opening your portfolio…"><PortfolioPage id={folio} /></Screen>;
  if (/^#\/portfolio\b/.test(hash)) return <Screen key="portfolios"><PortfolioHome look={/^#\/portfolio\/look\/([\w-]+)/.exec(hash)?.[1]} /></Screen>;
  if (/^#\/templates\b/.test(hash)) return <Screen key="templates"><TemplateRoom look={/^#\/templates\/([\w-]+)/.exec(hash)?.[1]} /></Screen>;
  if (/^#\/licences\b/.test(hash)) return <Screen key="licences"><Licences /></Screen>;
  if (/^#\/code\b/.test(hash)) return <Screen key="code"><CodeHome /></Screen>;
  if (file) return <Screen key={file} opening="Opening your PDF…"><FileEditor id={file} /></Screen>;
  return open ? <Editor key={open.id} initial={open} step={Math.min(Math.max(Number(m?.[2] ?? 1), 1), STEPS.length) - 1} ask={m?.[3] ?? ''} /> : <Screen key="home"><Home /></Screen>;
}
