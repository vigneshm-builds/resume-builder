import { ICONS } from '../engine/icons';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Resume } from '../data/model';
import { FontSet, type Family } from '../engine/fonts';
import { layout, PAGE, type Layout, type Page } from '../engine/layout';
import { templateById } from '../engine/templates';

/** The fonts for a template, or null while they load */
export function useFonts(family: Family, enabled = true): { fonts: FontSet | null; failed: boolean; retry: () => void } {
  const [got, setGot] = useState<{ family: Family; fonts: FontSet } | null>(null);
  const [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setFailed(false);
    FontSet.load(family).then(fonts => live && setGot({ family, fonts }), () => live && setFailed(true));
    return () => { live = false; };
  }, [family, tries, enabled]);
  return { fonts: got?.family === family ? got.fonts : null, failed, retry: () => setTries(t => t + 1) };
}

export function useLayout(resume: Resume) {
  const shown = useDeferredValue(resume), style = templateById(shown.template), { fonts, failed, retry } = useFonts(style.family);
  const result = useMemo<Layout | null>(() => (fonts ? layout(shown, style, fonts) : null), [shown, style, fonts]);
  // The preview can lag behind an edit. Only export when it describes the current answers.
  return { layout: result, fonts, failed, retry, updating: shown !== resume };
}

/** Marks lines that just changed, so the student sees where an answer landed */
function useFresh(l: Layout | null, key: string, on: boolean) {
  const prev = useRef<{ key: string; lines: Set<string> } | null>(null);
  const [fresh, setFresh] = useState<{ n: number; lines: Set<string> }>({ n: 0, lines: new Set() });
  useEffect(() => {
    if (!l) return;
    const lines = new Set(l.pages.flatMap(p => p.ops).flatMap(o => (o.t === 'text' ? [o.text] : [])));
    const before = prev.current;
    prev.current = { key, lines };
    if (!on || !before || before.key !== key) { setFresh(f => (f.lines.size ? { n: f.n, lines: new Set() } : f)); return; }
    const added = new Set([...lines].filter(t => t !== '•' && !before.lines.has(t)));
    if (added.size) setFresh(f => ({ n: f.n + 1, lines: added }));
  }, [l, key, on]);
  return fresh;
}

const PageSvg = ({ page, label, template, fresh }: { page: Page; label: string; template: string; fresh?: { n: number; lines: Set<string> } }) => (
  <svg className="page" data-template={template} viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} role="img" aria-label={label}>
    {fresh && fresh.lines.size > 0 && (
      <g key={fresh.n} className="marks">
        {page.ops.map((o, i) => o.t === 'text' && fresh.lines.has(o.text) && <rect key={i} x={o.x - 2} y={o.y - o.size * 0.86} width={o.w + 4} height={o.size * 1.16} style={{ transformOrigin: `${o.x}px 0` }} />)}
      </g>
    )}
    {page.ops.map((o, i) =>
      o.t === 'text' ? <text key={i} x={o.x} y={o.y} fontSize={o.size} fill={o.color} fontFamily={`rb-${o.file}`}>{o.text}</text>
        : o.t === 'rect' ? <rect key={i} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.color} />
          : o.t === 'icon' ? <path key={i} d={ICONS[o.name].d} transform={`translate(${o.x} ${o.y}) scale(${o.h / ICONS[o.name].h})`} fill={o.color} /> : null)}
  </svg>
);

export function Pages({ result, resume, mark = false, label = 'Your resume' }: { result: Layout | null; resume: Resume; mark?: boolean; label?: string }) {
  const fresh = useFresh(result, `${resume.id}/${resume.template}`, mark);
  if (!result) return <div className="page page-wait" role="status"><span className="sr">Loading the page</span></div>;
  return <>{result.pages.map((p, i) => <PageSvg key={i} page={p} template={templateById(resume.template).id} fresh={fresh} label={result.pages.length > 1 ? `${label}, page ${i + 1}` : label} />)}</>;
}

/** Waits until it is about to be seen, so the opening is not slowed by six more fonts */
export function Later({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null), [near, setNear] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); o.disconnect(); } }, { rootMargin: '0px 0px 240px' });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  return near ? <>{children}</> : <span className="page waiting-picture" ref={box} />;
}

export function SamplePicture({ template }: { template: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="page page-wait">Connect to see this preview</span>;
  return <img className="page" alt="" src={'./pages/' + template + '.webp'} onError={() => setFailed(true)} />;
}

/** The full-size preview stays live. */

export function TemplateThumb({ resume, template }: { resume: Resume; template: string }) {
  const r = useMemo(() => ({ ...resume, template }), [resume, template]);
  const { layout: l, failed, retry } = useLayout(r);
  if (failed) return <div className="page page-wait">Connect to load these fonts.<button type="button" className="btn" onClick={retry}>Try again</button></div>;
  return <Pages result={l && { ...l, pages: l.pages.slice(0, 1) }} resume={r} label={`${templateById(template).name} template`} />;
}
