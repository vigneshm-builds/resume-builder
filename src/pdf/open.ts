import type { Resume } from '../data/model';
import { uid } from '../data/model';
import { store } from '../data/store';
import { readResumeData } from '../engine/pdf-data';
import { loadDocument, readPage, type Page } from './read';

export const loadPdfJs = async () => {
  const [js, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  js.GlobalWorkerOptions.workerSrc = worker.default;
  return js;
};
export type Opened = { kind: 'ours'; resume: Resume } | { kind: 'other'; page: Page };

/** The resume stored in a PDF made by this app, as a new resume so it can never replace a saved one */
function newCopy(doc: Awaited<ReturnType<typeof loadDocument>>): Resume | null {
  let data: Resume | null;
  try { data = readResumeData(doc); } catch { return null; }
  const r = data && store.parse(JSON.stringify(data));
  return r ? { ...r, id: uid(), updatedAt: Date.now() } : null;
}
export async function ourResume(bytes: Uint8Array): Promise<Resume | null> {
  const doc = await loadDocument(bytes).catch(() => null);
  return doc && newCopy(doc);
}
export async function openPdf(bytes: Uint8Array): Promise<Opened> {
  const doc = await loadDocument(bytes), resume = newCopy(doc);
  if (resume) return { kind: 'ours', resume };
  return { kind: 'other', page: await readPage(bytes, await loadPdfJs(), doc) };
}

// The editor can reuse the page the upload just checked. Direct opens still read the saved bytes.
let openedPage: { id: string; page: Page } | undefined;
export function passOpenedPage(id: string, page: Page) { openedPage = { id, page }; }
export function takeOpenedPage(id: string): Page | undefined {
  if (openedPage?.id !== id) return;
  const { page } = openedPage;
  openedPage = undefined;
  return page;
}
