import { useEffect, useRef, useState } from 'react';
import { keepInside } from './edit';
import type { Portfolio } from './model';
import { useSite } from './page';

const SIZES = { computer: [1280, 800], phone: [390, 780] } as const;
export type Size = keyof typeof SIZES;

/** The real website, working, made small enough to fit. Only one is ever on screen. */
export function LivePreview({ p, size, name }: { p: Portfolio; size: Size; name: string }) {
  const { html, failed, retry } = useSite(p, false), box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null), [room, setRoom] = useState([0, 0]), [drawn, setDrawn] = useState('');
  useEffect(() => { const o = new ResizeObserver(([e]) => setRoom([e.contentRect.width, e.contentRect.height])); o.observe(box.current!); return () => o.disconnect(); }, []);
  const [w, h] = SIZES[size], scale = size === 'phone' ? Math.min(1, room[0] / w, room[1] / h) : Math.min(1, room[0] / w), tall = size === 'phone' ? h : room[1] / (scale || 1);
  const ready = () => {
    const doc = frame.current?.contentDocument; if (!doc?.getElementById('main')) return;
    // A made-up student has no real pages to open
    doc.addEventListener('click', e => { const a = (e.target as Element).closest('a'); if (a && !a.getAttribute('href')?.startsWith('#')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    keepInside(doc); setDrawn(html);
  };
  return (
    <div className={`live is-${size}`} ref={box}>
      {html && room[0] > 0 && <div className="live-page" style={{ width: Math.floor(w * scale), height: Math.floor(tall * scale) }}>
        <iframe key={`${p.design}/${size}`} ref={frame} title={`${name}, a working preview`} srcDoc={html} onLoad={ready} style={{ width: w, height: tall, transform: `scale(${scale})` }} /></div>}
      {failed ? <div className="live-wait" role="alert"><p>This design did not load. Check your internet connection.</p><button type="button" className="btn" onClick={retry}>Try again</button></div>
        : (!html || drawn !== html) && <p className="live-wait" role="status">Opening {name}…</p>}
    </div>
  );
}
