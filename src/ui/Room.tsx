import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Icon } from './icons';
import { Top } from './Top';
import { focusHeading } from './fields';

/** Store the gallery controls alongside App's scroll key on this history entry. */
export function useRackState<T>(name: string, initial: T, remember = true) {
  const [value, setValue] = useState<T>(() => remember ? history.state?.rack?.[name] ?? initial : initial);
  useLayoutEffect(() => {
    if (remember && history.state?.rack?.[name] !== value) {
      history.replaceState({ ...history.state, rack: { ...history.state?.rack, [name]: value } }, '');
    }
  });
  return [value, setValue] as const;
}

const wide = matchMedia('(min-width: 64rem)');
export const useWide = () => useSyncExternalStore(on => { wide.addEventListener('change', on); return () => wide.removeEventListener('change', on); }, () => wide.matches);

/**
 * A rack of things to choose from, with the chosen one standing beside it.
 * On a small screen the chosen one opens over the rack, and Back closes it.
 */
export function useLook(base: string) {
  const pushed = useRef(false);
  return {
    look: (id: string, step = false) => { const to = `${base}/${id}${location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : ''}`; if (wide.matches || step) location.replace(to); else { pushed.current = true; location.hash = to; } },
    close: () => { if (pushed.current) { pushed.current = false; history.back(); } else location.replace(base.replace(/\/look$/, '') + (location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : '')); },
  };
}

export function Room({ here, kind, rack, stand, open, name, onClose }: { here: 'templates' | 'portfolio'; kind: string; rack: ReactNode; stand: ReactNode; open: boolean; /** what is on the stand */ name: string; onClose: () => void }) {
  const isWide = useWide(), dialog = useRef<HTMLDialogElement>(null), standBox = useRef<HTMLElement>(null);
  useEffect(() => {
    const title = document.querySelector<HTMLElement>('.rack h1');
    if (title && document.activeElement === document.body) {
      title.tabIndex = -1;
      focusHeading(title);
    }
  }, []);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const d = dialog.current;
    if (d && open && !d.open) {
      opener.current = document.querySelector<HTMLElement>('.rack :focus');
      d.showModal();
      const heading = d.querySelector<HTMLElement>('.stand-name h2');
      if (heading) { heading.tabIndex = -1; focusHeading(heading); }
    } else if (isWide && open) {
      const heading = standBox.current?.querySelector<HTMLElement>('.stand-name h2');
      if (heading) { heading.tabIndex = -1; focusHeading(heading); }
    } else if (!open && opener.current) {
      opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [open, isWide]);
  return (
    <div className={`room-page room-${kind}`}>
      <Top here={here} />
      <main className="room">
        <div className="rack" data-scroll-place="rack">{rack}<p className="rack-end"><a href="#/licences">Licences and credits</a></p></div>
        {isWide ? <section ref={standBox} className="stand" aria-label={name}>{stand}</section>
          : open && <dialog ref={dialog} className="stand" aria-label={name} onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose(); }}>
            <button type="button" className="tool stand-close" aria-label="Close the preview" onClick={onClose}><Icon name="close" /></button>{stand}</dialog>}
      </main>
    </div>
  );
}

/** Moves to the one before or after */
export const Steps = ({ ids, at, onStep, what }: { ids: string[]; at: string; onStep: (id: string) => void; what: string }) => {
  const i = ids.indexOf(at), go = (by: number) => onStep(ids[(i + by + ids.length) % ids.length]);
  return <div className="steps-by"><button type="button" className="tool" aria-label={`Previous ${what}`} onClick={() => go(-1)}><Icon name="back" /></button><button type="button" className="tool" aria-label={`Next ${what}`} onClick={() => go(1)}><Icon name="next" /></button></div>;
};
