import { ICONS } from '../engine/icons';
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Resume } from '../data/model';
import { FontSet, FontTableNeeded, loadPreviewFonts, previewFonts, type Family } from '../engine/fonts';
import { layout, PAGE, type Layout, type Page } from '../engine/layout';
import { templateById } from '../engine/templates';

/** The fonts for a template, or null while they load */
function useFonts(family: Family, tries: number) {
  const [got, setGot] = useState<{ family: Family; fonts: FontSet } | null>(null);
  const [failed, setFailed] = useState<{ family: Family; tries: number } | null>(null);
  useEffect(() => {
    let live = true;
    FontSet.load(family).then(fonts => live && setGot({ family, fonts }), () => live && setFailed({ family, tries }));
    return () => { live = false; };
  }, [family, tries]);
  return { fonts: got?.family === family ? got.fonts : null, failed: failed?.family === family && failed.tries === tries };
}

export function useLayout(resume: Resume) {
  const shown = useDeferredValue(resume), style = templateById(shown.template);
  const [tries, setTries] = useState(0), [loaded, setLoaded] = useState(0);
  const { fonts, failed } = useFonts(style.family, tries);
  const [error, setError] = useState<{ fonts: FontSet; need: string; tries: number }>();
  const lastGood = useRef<{ layout: Layout; resume: Resume } | null>(null);
  const attempt = useMemo(() => {
    if (!fonts) return;
    try {
      const drawing = layout(shown, style, fonts), waiting = previewFonts(drawing);
      if (waiting.length) return { need: `faces:${waiting.join(',')}` };
      return { preview: { layout: drawing, resume: shown } };
    } catch (e) {
      if (e instanceof FontTableNeeded) return { need: `table:${e.file}` };
      throw e;
    }
  }, [shown, style, fonts, loaded]);
  const need = attempt?.need, current = attempt?.preview;
  useEffect(() => {
    if (!fonts || !need) return;
    let live = true;
    const [kind, files] = need.split(':');
    const pending = kind === 'table' ? fonts.loadTable(files) : loadPreviewFonts(files.split(','));
    void pending.then(() => live && setLoaded(n => n + 1), () => live && setError({ fonts, need, tries }));
    return () => { live = false; };
  }, [fonts, need, tries]);
  useLayoutEffect(() => { if (current) lastGood.current = current; }, [current]);
  const unavailable = failed || !!(need && error?.fonts === fonts && error?.need === need && error?.tries === tries);
  return {
    layout: current?.layout ?? null, preview: current ?? lastGood.current,
    fonts, failed: unavailable, retry: () => setTries(n => n + 1), updating: shown !== resume,
    loading: !current && !unavailable,
  };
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
  if (!result) return <div className="page page-wait" aria-hidden="true" />;
  return <>{result.pages.map((p, i) => <PageSvg key={i} page={p} template={templateById(resume.template).id} fresh={fresh} label={result.pages.length > 1 ? `${label}, page ${i + 1}` : label} />)}</>;
}

/** The full-size preview stays live. */

export function TemplateThumb({ resume, template }: { resume: Resume; template: string }) {
  const r = useMemo(() => ({ ...resume, template }), [resume, template]);
  const { preview, failed, retry, loading } = useLayout(r);
  const l = preview?.layout;
  return <>
    <span className="sr" role="status">{loading ? 'Loading the preview' : ''}</span>
    {failed && <div className="page page-wait" role="alert">Connect to load these fonts.<button type="button" className="btn" onClick={retry}>Try again</button></div>}
    {(l || !failed) && <Pages result={l ? { ...l, pages: l.pages.slice(0, 1) } : null} resume={preview?.resume ?? r} label={`${templateById((preview?.resume ?? r).template).name} template`} />}
  </>;
}
