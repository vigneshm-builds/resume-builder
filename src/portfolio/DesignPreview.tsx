import { useEffect, useRef, useState } from 'react';
import { previewPath, type Design } from './designs';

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
