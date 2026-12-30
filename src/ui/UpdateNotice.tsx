import { useEffect, useRef, useState } from 'react';
import { files } from '../data/files';
import { activate, heldBack, quietScreen, replacesController, saveEverything, wasCutShort } from '../data/fresh';
import { SAVE_FORM } from '../data/storage';
import { store } from '../data/store';

export function UpdateNotice() {
  const registration = useRef<ServiceWorkerRegistration | null>(null), dialog = useRef<HTMLDialogElement>(null);
  const [available, setAvailable] = useState(false), [problem, setProblem] = useState('');

  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      dispatchEvent(new Event(SAVE_FORM));
      const saved = store.flush();
      if (!saved || files.unsaved()) { event.preventDefault(); event.returnValue = ''; }
    };
    addEventListener('beforeunload', protect);
    return () => removeEventListener('beforeunload', protect);
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const container = navigator.serviceWorker;
    let mounted = true, previous = container.controller;
    const onControl = () => {
      if (replacesController(container.controller, previous)) setAvailable(true);
      if (!previous && container.controller) {
        // A direct first visit can finish loading a room before the worker controls it.
        const urls = performance.getEntriesByType('resource').map(item => item.name).filter(url => url.startsWith(location.origin + '/'));
        container.controller.postMessage({ type: 'VISITED', urls });
      }
      previous = container.controller;
    };
    const watch = () => {
      const worker = registration.current?.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (mounted && worker.state === 'installed' && replacesController(worker, container.controller)) setAvailable(true);
      });
    };
    container.addEventListener('controllerchange', onControl);
    void container.register(`${import.meta.env.BASE_URL}sw.js`).then(reg => {
      if (!mounted) return;
      registration.current = reg;
      if (replacesController(reg.waiting, container.controller)) setAvailable(true);
      reg.addEventListener('updatefound', watch);
      watch();
    }).catch(() => undefined);
    return () => {
      mounted = false;
      registration.current?.removeEventListener('updatefound', watch);
      container.removeEventListener('controllerchange', onControl);
    };
  }, []);

  const restart = async (asked = true) => {
    const overlay = dialog.current;
    if (!overlay || overlay.open) return;
    const stop = (reason: string) => { if (asked) setProblem(reason); overlay.close(); };
    const held = heldBack();
    if (held) { stop(held); return; }
    overlay.showModal();
    setProblem('');
    try {
      const unsaved = await saveEverything();
      if (unsaved) { stop(unsaved); return; }
      const waiting = registration.current?.waiting;
      if (waiting && !await activate(waiting, navigator.serviceWorker)) { stop('The update did not start. You can keep working and try again later.'); return; }
      location.reload();
    } catch { stop('The update did not start. You can keep working and try again later.'); }
  };

  // On the home page and in the rooms nothing is half done, so the update goes in as the screen changes.
  // The new worker takes over first, while nothing is loading. A busy browser would make people wait for it.
  useEffect(() => {
    if (!available) return;
    let ready = false, ended = false, timer = 0;
    const free = () => quietScreen(location.hash) && !document.querySelector('dialog[open]');
    const now = () => { if (ready && free()) void restart(false); };
    const prepare = async () => {
      if (ended || ready || !free()) return;
      const waiting = registration.current?.waiting;
      ready = !waiting || await activate(waiting, navigator.serviceWorker);
      if (!ended && performance.now() < 20_000 && !navigator.userActivation?.hasBeenActive && !scrollY) now();
    };
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(() => void prepare(), 1200); };
    const moved = () => { now(); soon(); }, hidden = () => { if (document.hidden) now(); };
    soon();
    addEventListener('hashchange', moved); document.addEventListener('visibilitychange', hidden);
    return () => { ended = true; clearTimeout(timer); removeEventListener('hashchange', moved); document.removeEventListener('visibilitychange', hidden); };
  }, [available]);
  // A tab can stay open for days, so look for a new version when it is used again
  useEffect(() => {
    let last = Date.now();
    const look = () => { if (document.hidden || Date.now() - last < 600_000) return; last = Date.now(); void registration.current?.update().catch(() => undefined); };
    addEventListener('hashchange', look); document.addEventListener('visibilitychange', look);
    return () => { removeEventListener('hashchange', look); document.removeEventListener('visibilitychange', look); };
  }, []);

  const [cut, setCut] = useState(false);
  useEffect(() => { if (wasCutShort()) setCut(true); }, []);
  return (
    <>
      {!available && cut && <aside className="update-notice" aria-label="App update"><p role="status">The app has just been updated and your work is saved. Please do that last step again.</p><button type="button" className="btn" onClick={() => setCut(false)}>OK</button></aside>}
      {available && <aside className="update-notice" aria-label="App update">
        <p role="status">An update is ready. You can install it when you’re ready.</p>
        <button type="button" className="btn" aria-haspopup="dialog" onClick={() => void restart()}>Save and update</button>
        {problem && <p role="alert" className="error">{problem}</p>}
      </aside>}
      <dialog className="update-dialog" ref={dialog} aria-label="Saving before updating" onCancel={e => e.preventDefault()}>
        <p role="status">Saving your work and opening the update…</p>
      </dialog>
    </>
  );
}
