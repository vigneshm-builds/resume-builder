import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';
import type { Rings } from './rings';

const SCENES = [
  { q: 'What are you studying?', a: 'Computer Science, 8.6 CGPA' },
  { q: 'What can you use?', a: 'Java, Python, React, Git' },
  { q: 'What did you build?', a: 'An attendance app for 200 students' },
  { q: 'Anything else to show?', a: 'Hackathon winner, club lead' },
];

// Connection estimates can still say 4G on a throttled connection.
export function slowTransfer(entries: PerformanceResourceTiming[]) {
  return entries.some(e => e.initiatorType === 'script' && e.encodedBodySize > 80_000 &&
    e.responseEnd - e.responseStart > e.encodedBodySize / 250);
}

export function wantsStill() {
  if (typeof document !== 'undefined' && 'ringsStill' in document.documentElement.dataset) return true;
  const { connection, deviceMemory } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string; downlink?: number }; deviceMemory?: number };
  return !navigator.onLine || matchMedia('(prefers-reduced-motion: reduce)').matches || (deviceMemory ?? 8) <= 2 ||
    (matchMedia('(max-width: 600px)').matches && (navigator.hardwareConcurrency <= 4 || (connection?.downlink ?? 10) <= 2)) ||
    !!connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
}

/** The opening: rings swing free, and each answer locks one around the page. A still picture stands in where 3D cannot run. */
export function Hero({ children }: { children: ReactNode }) {
  const [still, setStill] = useState(wantsStill), [ready, setReady] = useState(false), [n, setN] = useState(0), [moving, setMoving] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), rings = useRef<Rings | null>(null);
  const stillSlot = useRef<HTMLSpanElement>(null), [earlyPicture] = useState(() => document.getElementById('intro-rings'));
  const picture = useMemo(() => Object.assign(document.createElement('canvas'), { width: 720, height: 1018 }), []);
  const done = n >= SCENES.length;
  useLayoutEffect(() => {
    if (earlyPicture && stillSlot.current) stillSlot.current.append(earlyPicture);
  }, [earlyPicture]);

  useEffect(() => {
    if (still) return;
    let live = true, next = 0, idle = 0;
    const frame = requestAnimationFrame(() => {
      next = requestAnimationFrame(() => {
        const start = () => {
          if (!live || !canvas.current) return;
          // Software rendering can spend seconds compiling shaders on the UI thread.
          if (slowTransfer(performance.getEntriesByType('resource') as PerformanceResourceTiming[])) {
            setStill(true);
            return;
          }
          const gl = canvas.current.getContext('webgl2', { failIfMajorPerformanceCaveat: true, antialias: true, alpha: true, powerPreference: 'low-power' });
          const info = gl?.getExtension('WEBGL_debug_renderer_info');
          if (!gl || (info && /swiftshader|llvmpipe|software renderer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) {
            setStill(true);
            return;
          }
          void import('./rings').then(({ createRings }) => {
            if (!live || !canvas.current || !stage.current) return;
            const context = picture.getContext('2d')!;
            context.fillStyle = 'white'; context.fillRect(0, 0, picture.width, picture.height);
            rings.current = createRings({ canvas: canvas.current, stage: stage.current, page: picture, onLost: () => setStill(true) });
            setReady(true);
          }).catch(() => live && setStill(true));
        };
        if (window.requestIdleCallback) idle = window.requestIdleCallback(start);
        else start();
      });
    });
    return () => { live = false; if (idle) window.cancelIdleCallback(idle); cancelAnimationFrame(frame); cancelAnimationFrame(next); rings.current?.destroy(); rings.current = null; };
  }, [still, picture]);

  useEffect(() => {
    if (!ready || still || !moving) return;
    let live = true;
    const image = new Image();
    image.src = './pages/' + (done ? 'complete' : 'answer-' + n) + '.webp';
    const timer = setTimeout(() => {
      void image.decode().then(() => {
        if (!live) return;
        picture.getContext('2d')!.drawImage(image, 0, 0);
        rings.current?.redraw();
        if (!done) { rings.current?.lock(n + 1); setN(n + 1); }
      }).catch(() => live && setStill(true));
    }, done ? 2200 : n ? 1350 : 700);
    return () => { live = false; clearTimeout(timer); };
  }, [ready, still, picture, n, done, moving]);
  useEffect(() => rings.current?.drift(moving), [moving, ready]);

  const card = n > 0 && !still ? SCENES[n - 1] : null;
  return (
    <div className="opening">
      {!still && <canvas ref={canvas} className={ready ? 'rings on' : 'rings'} aria-hidden="true" />}
      {children}
      <div className="stage" ref={stage} role="img" aria-label="A sample one-page resume held in the middle of steel and orange rings">
        {still && (earlyPicture ? <span ref={stillSlot} /> : <img src="./rings.webp" srcSet="./rings-540.webp 540w, ./rings-768.webp 768w, ./rings.webp 1200w"
          sizes="(max-width: 22rem) 45vw, (max-width: 40rem) 60vw, (max-width: 56rem) 21rem, min(66vw, 106vh, 64rem)"
          width="1200" height="1200" alt="" />)}
        {card && <div className={done ? 'answer gone' : 'answer'} key={n} aria-hidden="true"><p>{card.q}</p><p><b>{card.a}</b></p></div>}
      </div>
      {!still && ready && <button type="button" className="tool hold" onClick={() => setMoving(!moving)} aria-label={moving ? 'Pause the animation' : 'Play the animation'} title={moving ? 'Pause' : 'Play'}><Icon name={moving ? 'pause' : 'play'} /></button>}
    </div>
  );
}
