import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { uid, type Resume } from './data/model';
import { store } from './data/store';
import { Home } from './ui/Home';
import { Screen, screen } from './ui/Screen';

const Editor = screen(() => import('./ui/Editor').then(module => module.Editor));

const PortfolioHome = screen(() => import('./portfolio/PortfolioHome').then(module => module.PortfolioHome));
const TemplateRoom = screen(() => import('./ui/TemplateRoom').then(module => module.TemplateRoom));
const Licences = screen(() => import('./ui/Licences').then(module => module.Licences));
const PortfolioPage = screen(() => import('./portfolio/PortfolioEditor').then(module => module.PortfolioPage));
const CodeHome = screen(() => import('./code/CodeHome').then(module => module.CodeHome));
const FileEditor = screen(() => import('./ui/FileEditor').then(module => module.FileEditor));

/** Record scrolling per history entry, including the panels that scroll on computers. */
const scrollPlaces = new Map<string, { window: number; inner: Record<string, number> }>();
const track = () => {
  const state = history.state as { resumeVisit?: string } | null;
  const key = state?.resumeVisit ?? uid();
  if (!state?.resumeVisit) history.replaceState({ ...state, resumeVisit: key }, '');
  return { hash: location.hash, key };
};
const innerPlaces = () => [...document.querySelectorAll<HTMLElement>('[data-scroll-place]')];
const roomOf = (hash: string) => /^#\/(?:edit|file|portfolio(?!\/look))\/\w+/.exec(hash)?.[0] ?? hash.split(/[/?]/)[1] ?? '';

export function App() {
  useLayoutEffect(() => { document.getElementById('intro')?.remove(); }, []);
  const [visit, setVisit] = useState(track);
  const { hash, key } = visit;
  const [open, setOpen] = useState<Resume | null>(null);
  const previous = useRef(visit);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = visit;
    if (from === visit) return;
    const saved = scrollPlaces.get(key);
    if (!saved && roomOf(from.hash) === roomOf(hash) && !hash.startsWith('#/edit/')) return;
    const restore = () => {
      const top = saved?.window ?? 0;
      window.scrollTo({ top, behavior: 'instant' });
      const panels = innerPlaces();
      let reached = Math.abs(scrollY - top) < 1;
      for (const panel of panels) {
        const y = saved?.inner[panel.dataset.scrollPlace!] ?? 0;
        panel.scrollTop = y;
        if (Math.abs(panel.scrollTop - y) >= 1) reached = false;
      }
      return reached && !document.querySelector('.opening-screen') &&
        Object.keys(saved?.inner ?? {}).every(place => panels.some(p => p.dataset.scrollPlace === place));
    };
    // Saved work can arrive after the gallery. While the page is too short the
    // browser clamps scrollTop, so retry on content changes until it fits.
    if (restore() || !saved) return;
    const observer = new MutationObserver(() => { if (restore()) stop(); });
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, stop, true);
    };
    const timer = setTimeout(stop, 3000);
    for (const event of events) window.addEventListener(event, stop, { capture: true, passive: true });
    observer.observe(document.getElementById('root')!, { childList: true, subtree: true });
    return stop;
  }, [visit, hash, key]);

  const current = useRef(visit);
  useEffect(() => {
    history.scrollRestoration = 'manual';
    const on = () => {
      scrollPlaces.set(current.current.key, { window: scrollY, inner: Object.fromEntries(innerPlaces().map(el => [el.dataset.scrollPlace!, el.scrollTop])) });
      current.current = track();
      setVisit(current.current);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query);
  const file = /^#\/file\/(\w+)/.exec(path)?.[1];
  const m = /^#\/edit\/(\w+)(?:\/(\d+)(?:\/([\w-]+))?)?/.exec(hash), id = m?.[1] ?? '';
  if (id && open?.id !== id) {
    const r = store.get(id);
    if (r) { setOpen(r); return null; }
    return <main className="lost"><h1>This resume is not on this device</h1><p>It may have been deleted, or made in another browser.</p><a className="btn primary" href="#/">See my resumes</a></main>;
  }
  if (!id && open) { setOpen(null); return null; }
  const folio = /^#\/portfolio\/(\w+)$/.exec(path)?.[1];
  if (folio) return <Screen key={folio} opening="Opening your portfolio…"><PortfolioPage id={folio} /></Screen>;
  if (/^#\/portfolio\b/.test(hash)) return <Screen key="portfolios"><PortfolioHome look={/^#\/portfolio\/look\/([\w-]+)/.exec(path)?.[1]} resumeId={params.get('resume') ?? undefined} pdfId={params.get('pdf') ?? undefined} sourceMode={params.get('source') ?? undefined} /></Screen>;
  if (/^#\/templates\b/.test(hash)) return <Screen key="templates"><TemplateRoom look={/^#\/templates\/([\w-]+)/.exec(hash)?.[1]} /></Screen>;
  if (/^#\/licences\b/.test(hash)) return <Screen key="licences"><Licences /></Screen>;
  if (/^#\/code\b/.test(hash)) return <Screen key="code"><CodeHome /></Screen>;
  if (file) return <Screen key={file} opening="Opening your PDF…"><FileEditor id={file} /></Screen>;
  return open ? <Screen key={open.id} opening="Opening your resume…"><Editor initial={open} step={Number(m?.[2] ?? 1) - 1} ask={m?.[3] ?? ''} /></Screen> : <Screen key="home"><Home /></Screen>;
}
