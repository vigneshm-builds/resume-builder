import { useEffect, useMemo, useRef, useState } from 'react';
import { previewPath, type Design } from './designs';
import { changeDesign, type Portfolio } from './model';
import { useSite } from './page';

const visibleImages = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

export function DesignPreview({ design }: { design: Design }) {
  const picture = useRef<HTMLImageElement>(null), [visible, setVisible] = useState(false);
  useEffect(() => {
    const image = picture.current;
    if (visible || !image) return;
    if (!('IntersectionObserver' in window)) { setVisible(true); return; }
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        visibleImages.get(entry.target)?.();
        observer?.unobserve(entry.target);
      }
    });
    visibleImages.set(image, () => setVisible(true));
    observer.observe(image);
    return () => { observer?.unobserve(image); visibleImages.delete(image); };
  }, [visible]);
  return <img ref={picture} src={visible ? `portfolio/${previewPath(design)}` : undefined} alt="" width="720" height="450" />;
}

/** Personalised thumbnails stay still and only render near the visible part of the rack. */
export function PersonalDesignPreview({ design, words }: { design: Design; words: Portfolio }) {
  const box = useRef<HTMLSpanElement>(null), [width, setWidth] = useState(0);
  useEffect(() => {
    const slot = box.current!;
    const sizing = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    const watching = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { sizing.observe(slot); watching.disconnect(); }
    });
    watching.observe(slot);
    return () => { watching.disconnect(); sizing.disconnect(); };
  }, []);
  return <span className="personal-preview" ref={box} aria-hidden="true">
    {width > 0 && <PersonalFrame design={design} words={words} width={width} />}
  </span>;
}

function PersonalFrame({ design, words, width }: { design: Design; words: Portfolio; width: number }) {
  const p = useMemo(() => changeDesign(words, design.id, design.colours[0].id), [words, design]);
  const { html } = useSite(p, false, true);
  return html ? <iframe srcDoc={html} sandbox="allow-same-origin" tabIndex={-1} title="" style={{ transform: `scale(${width / 1200})` }} /> : <DesignPreview design={design} />;
}
