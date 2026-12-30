import { files } from './files';
import { BEFORE_UPDATE, SAVE_FORM, type UpdateRequest } from './storage';
import { store } from './store';

/** WebKit can expose the first worker as the controller while it is still installing. */
export const replacesController = (worker: ServiceWorker | null, controller: ServiceWorker | null) =>
  !!worker && !!controller && worker !== controller;

/** Wait for the new worker to control this page before requesting a refresh. */
export function activate(worker: ServiceWorker, container: ServiceWorkerContainer) {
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

/** Asks each open screen whether it can close now. Returns the reason if one cannot. */
export function heldBack(): string {
  const request: UpdateRequest = new CustomEvent(BEFORE_UPDATE, { cancelable: true, detail: {} });
  return dispatchEvent(request) ? '' : request.detail.reason ?? 'Finish or clear your draft, then try the update again.';
}

/** Saves every open form. Returns the reason if something could not be saved. */
export async function saveEverything(): Promise<string> {
  // Commit unanswered Add forms too
  dispatchEvent(new Event(SAVE_FORM));
  const savedResume = store.flush(), savedPdf = await files.flush();
  return savedResume && savedPdf && !store.unsaved() && !files.unsaved() ? ''
    : 'The update is on hold because some work could not be saved. Free up space or allow browser storage, then try again. You can still download your PDF.';
}

/** The name of the main script changes with every version of the app */
export const mainScript = (html: string) => /<script[^>]+src="[^"]*?([^"/]+\.js)"/.exec(html)?.[1];
async function newerVersion() {
  const running = [...document.querySelectorAll('script[src]')].map(e => mainScript(e.outerHTML)).find(Boolean);
  try {
    // The question mark makes the saved copy of the app step aside, so this is the version online
    const r = await fetch(`${location.pathname}?fresh=${Date.now()}`, { cache: 'no-store' });
    const online = r.ok ? mainScript(await r.text()) : undefined;
    return !!online && online !== running;
  } catch { return false; }
}

async function takeNewestCopy() {
  const container = navigator.serviceWorker, reg = await container?.getRegistration();
  if (!reg || !container.controller) return;
  if (!reg.waiting) await reg.update().catch(() => undefined);
  const next = reg.waiting ?? reg.installing;
  if (!next) return;
  if (next.state === 'installing') await new Promise<void>(done => {
    const t = setTimeout(done, 30_000);
    next.addEventListener('statechange', () => { clearTimeout(t); done(); });
  });
  if (reg.waiting) await activate(reg.waiting, container);
}

const LAST = 'reopened', CUT = 'cut-short';
/** True once, if opening the app again stopped something the person had asked for */
export function wasCutShort() { const cut = !!sessionStorage.getItem(CUT); sessionStorage.removeItem(CUT); return cut; }
let going: Promise<boolean> | undefined, screenOnly = false;
/**
 * Each new version replaces the app's files, so a tab opened before it can ask for one that is gone.
 * This saves the work and opens the same screen in the new version. False means it could not help.
 */
export const recover = (forScreen = false) => { if (forScreen) screenOnly = true; return going ??= tryAgain(); };
const tryAgain = () => (async () => {
  if (Date.now() - Number(sessionStorage.getItem(LAST) ?? 0) < 60_000) return false;
  if (!await newerVersion()) return false;
  // The part may be missing in the middle of a task, such as reading a PDF, which then ends by itself
  for (let i = 0; heldBack(); i++) { if (i > 20) return false; await new Promise(done => setTimeout(done, 250)); }
  if (await saveEverything()) return false;
  await takeNewestCopy();
  sessionStorage.setItem(LAST, String(Date.now()));
  if (!screenOnly) sessionStorage.setItem(CUT, '1');
  location.reload();
  return true;
})().catch(() => false).finally(() => { going = undefined; screenOnly = false; });

/** Screens where a refresh cannot interrupt anybody */
export const quietScreen = (hash: string) => /^(?:#\/?)?$|^#\/(?:(?:templates|licences)\b|portfolio(?:$|\?|\/look\/))/.test(hash)
  && new URLSearchParams(hash.split('?')[1]).get('source') !== 'upload';
