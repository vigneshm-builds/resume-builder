import { useEffect, useRef, useState } from 'react';
import type { Design } from './designs';

export function DesignPreview({ design }: { design: Design }) {
  const picture = useRef<HTMLImageElement>(null), [visible, setVisible] = useState(!design.upstream);
  useEffect(() => {
    if (visible || !picture.current) return;
    if (!('IntersectionObserver' in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    });
    observer.observe(picture.current);
    return () => observer.disconnect();
  }, [visible]);
  return <img ref={picture} src={visible ? `portfolio/previews/${design.id}.webp` : undefined} alt="" width="720" height="450" />;
}
