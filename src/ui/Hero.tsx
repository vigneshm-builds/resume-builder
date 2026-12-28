import { ICONS } from '../engine/icons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Resume } from '../data/model';
import { arjun } from '../data/samples';
import { layout, PAGE, type Page } from '../engine/layout';
import { templateById } from '../engine/templates';
import { Icon } from './icons';
import { useFonts } from './PagePreview';
import type { Rings } from './rings';

/** Four answers, each landing on a real page made by the app */
const style = templateById('modern');
const EMPTY: Resume = { ...arjun, id: 'demo', template: 'modern', education: [], skills: [], projects: [], experience: [], achievements: [], certifications: [], positions: [] };
const SCENES: { q: string; a: string; r: Resume }[] = [
  { q: 'What are you studying?', a: 'Computer Science, 8.6 CGPA', r: { ...EMPTY, education: arjun.education } },
  { q: 'What can you use?', a: 'Java, Python, React, Git', r: { ...EMPTY, education: arjun.education, skills: arjun.skills } },
  { q: 'What did you build?', a: 'An attendance app for 200 students', r: { ...EMPTY, education: arjun.education, skills: arjun.skills, projects: arjun.projects } },
  { q: 'Anything else to show?', a: 'Hackathon winner, club lead', r: { ...arjun, id: 'demo', template: 'modern' } },
];

const SCALE = 2.1;
/** Draws a laid-out page as a picture, with new lines marked */
async function paint(canvas: HTMLCanvasElement, page: Page, before?: Page) {
  await Promise.all([...new Set(page.ops.flatMap(o => (o.t === 'text' ? [o.file] : [])))].map(f => document.fonts.load(`10px "rb-${f}"`)));
  const c = canvas.getContext('2d')!, old = new Set(before?.ops.flatMap(o => (o.t === 'text' ? [o.text] : [])));
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  c.fillStyle = '#fff'; c.fillRect(0, 0, PAGE.w, PAGE.h);
  c.fontKerning = 'none'; c.textRendering = 'geometricPrecision';
  if (before) { c.fillStyle = '#ffe3d9'; for (const o of page.ops) if (o.t === 'text' && o.text !== '•' && !old.has(o.text)) c.fillRect(o.x - 2, o.y - o.size * 0.86, o.w + 4, o.size * 1.16); }
  for (const o of page.ops) {
    if (o.t === 'text') { c.fillStyle = o.color; c.font = `${o.size}px "rb-${o.file}"`; c.fillText(o.text, o.x, o.y); }
    else if (o.t === 'rect') { c.fillStyle = o.color; c.fillRect(o.x, o.y, o.w, o.h); }
    else if (o.t === 'icon') { const k = o.h / ICONS[o.name].h; c.save(); c.translate(o.x, o.y); c.scale(k, k); c.fillStyle = o.color; c.fill(new Path2D(ICONS[o.name].d)); c.restore(); }
  }
}

const wantsStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 1;

/** The opening: rings swing free, and each answer locks one around the page. A still picture stands in where 3D cannot run. */
export function Hero({ children }: { children: ReactNode }) {
  const [still, setStill] = useState(wantsStill), [ready, setReady] = useState(false), [n, setN] = useState(0), [moving, setMoving] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), rings = useRef<Rings | null>(null);
  const { fonts, failed } = useFonts(style.family, !still);
  const pages = useMemo(() => fonts && SCENES.map(s => layout(s.r, style, fonts).pages[0]), [fonts]);
  const picture = useMemo(() => Object.assign(document.createElement('canvas'), { width: Math.round(PAGE.w * SCALE), height: Math.round(PAGE.h * SCALE) }), []);
  const done = n >= SCENES.length;

  useEffect(() => { if (failed) setStill(true); }, [failed]);
  useEffect(() => {
    if (still || !pages) return;
    let live = true;
    (async () => {
      const [{ createRings }] = await Promise.all([import('./rings'), paint(picture, { ops: pages[0].ops.slice(0, 0) })]);
      if (!live || !canvas.current || !stage.current) return;
      rings.current = createRings({ canvas: canvas.current, stage: stage.current, page: picture, onLost: () => setStill(true) });
      setReady(true);
    })().catch(() => live && setStill(true));
    return () => { live = false; rings.current?.destroy(); rings.current = null; };
  }, [still, pages, picture]);

  // One answer at a time: the page gains its lines as the ring locks
  useEffect(() => {
    if (!ready || still || !pages || !moving) return;
    const t = setTimeout(async () => {
      if (done) { await paint(picture, pages[SCENES.length - 1]); rings.current?.redraw(); return; }
      await paint(picture, pages[n], n ? pages[n - 1] : { ops: [] });
      rings.current?.redraw(); rings.current?.lock(n + 1);
      setN(n + 1);
    }, done ? 2200 : n ? 1350 : 700);
    return () => clearTimeout(t);
  }, [ready, still, pages, picture, n, done, moving]);
  useEffect(() => rings.current?.drift(moving), [moving, ready]);

  const card = n > 0 && !still ? SCENES[n - 1] : null;
  return (
    <div className="opening">
      {!still && <canvas ref={canvas} className={ready ? 'rings on' : 'rings'} aria-hidden="true" />}
      {children}
      <div className="stage" ref={stage} role="img" aria-label="A sample one-page resume held in the middle of steel and orange rings">
        {still && <img src="./rings.webp" width="1200" height="1200" alt="" />}
        {card && <div className={done ? 'answer gone' : 'answer'} key={n} aria-hidden="true"><p>{card.q}</p><p><b>{card.a}</b></p></div>}
      </div>
      {!still && ready && <button type="button" className="tool hold" onClick={() => setMoving(!moving)} aria-label={moving ? 'Pause the animation' : 'Play the animation'} title={moving ? 'Pause' : 'Play'}><Icon name={moving ? 'pause' : 'play'} /></button>}
    </div>
  );
}
