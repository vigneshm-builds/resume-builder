import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Waits until it is about to be seen, so the opening is not slowed by the shelf. */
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
