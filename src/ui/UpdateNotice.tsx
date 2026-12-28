import { useEffect, useRef, useState } from 'react';
import { files } from '../data/files';
import { BEFORE_UPDATE, SAVE_FORM, type UpdateRequest } from '../data/storage';
import { store } from '../data/store';

/** Wait for the new worker to control this page before requesting a refresh. */
function activate(worker: ServiceWorker, container: ServiceWorkerContainer) {
  return new Promise<boolean>(resolve => {
    const finish = (ready: boolean) => {
      clearTimeout(timer);
      container.removeEventListener('controllerchange', changed);
      resolve(ready);
    };
    const changed = () => { if (container.controller === worker) finish(true); };
    const timer = setTimeout(() => finish(false), 12_000);
    container.addEventListener('controllerchange', changed);
    worker.postMessage({ type: 'SKIP_WAITING' });
    changed();
  });
}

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
    let mounted = true, hadController = !!container.controller;
    const onControl = () => {
      if (hadController) setAvailable(true);
      hadController = !!container.controller;
    };
    const watch = () => {
      const worker = registration.current?.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (mounted && worker.state === 'installed' && container.controller) setAvailable(true);
      });
    };
    container.addEventListener('controllerchange', onControl);
    void container.register(`${import.meta.env.BASE_URL}sw.js`).then(reg => {
      if (!mounted) return;
      registration.current = reg;
      if (reg.waiting && container.controller) setAvailable(true);
      reg.addEventListener('updatefound', watch);
      watch();
    }).catch(() => undefined);
    return () => {
      mounted = false;
      registration.current?.removeEventListener('updatefound', watch);
      container.removeEventListener('controllerchange', onControl);
    };
  }, []);

  const restart = async () => {
    const overlay = dialog.current;
    if (!overlay || overlay.open) return;
    const request: UpdateRequest = new CustomEvent(BEFORE_UPDATE, { cancelable: true, detail: {} });
    if (!dispatchEvent(request)) {
      setProblem(request.detail.reason ?? 'Finish or clear your draft, then try the update again.');
      return;
    }
    overlay.showModal();
    setProblem('');
    try {
      // Commit unanswered Add forms too. The modal keeps the draft still while saving.
      dispatchEvent(new Event(SAVE_FORM));
      const savedResume = store.flush(), savedPdf = await files.flush();
      if (!savedResume || !savedPdf || store.unsaved() || files.unsaved()) {
        setProblem('The update is on hold because some work could not be saved. Free up space or allow browser storage, then try again. You can still download your PDF.');
        overlay.close();
        return;
      }
      const waiting = registration.current?.waiting;
      if (waiting && !await activate(waiting, navigator.serviceWorker)) {
        setProblem('The update did not start. You can keep working and try again later.');
        overlay.close();
        return;
      }
      location.reload();
    } catch {
      setProblem('The update did not start. You can keep working and try again later.');
      overlay.close();
    }
  };

  return (
    <>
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
