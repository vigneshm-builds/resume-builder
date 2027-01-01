import type { Resume } from '../data/model';
import { uid } from '../data/model';
import { store } from '../data/store';
import { readResumeData } from '../engine/pdf-data';
import { loadDocument, readPage, type Page } from './read';
import { loadPdfJs, type startPdfReader } from './pdfjs';

export { loadPdfJs } from './pdfjs';
export type Opened = { kind: 'ours'; resume: Resume; sourceId: string } | { kind: 'other'; page: Page };

/** The resume stored in a PDF made by this app. */
function savedResume(doc: Awaited<ReturnType<typeof loadDocument>>): Resume | null {
  let data: Resume | null;
  try { data = readResumeData(doc); } catch { return null; }
  return data && store.parse(JSON.stringify(data));
}
export async function ourResume(bytes: Uint8Array): Promise<Resume | null> {
  const doc = await loadDocument(bytes).catch(() => null);
  const resume = doc && savedResume(doc);
  return resume && { ...resume, id: uid(), updatedAt: Date.now() };
}
export async function openPdf(bytes: Uint8Array, reader?: ReturnType<typeof startPdfReader>['ready']): Promise<Opened> {
  const doc = await loadDocument(bytes), resume = savedResume(doc);
  if (resume) return { kind: 'ours', resume: { ...resume, id: uid(), updatedAt: Date.now() }, sourceId: resume.id };
  if (!reader) return { kind: 'other', page: await readPage(bytes, await loadPdfJs(), doc) };
  const { js, worker, failure } = await reader;
  if (worker) {
    const page = await Promise.race([readPage(bytes, js, doc, worker), failure]);
    if (page !== 'worker failed') return { kind: 'other', page };
    worker.destroy();
  }
  return { kind: 'other', page: await readPage(bytes, js, doc) };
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
