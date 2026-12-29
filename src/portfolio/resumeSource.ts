import { files } from '../data/files';
import { clean, type Resume } from '../data/model';
import { changeDesign, fromResume, newPortfolio, type Portfolio } from './model';

export const websiteRoom = (kind: 'resume' | 'pdf', id: string) => `#/portfolio?${kind}=${encodeURIComponent(id)}`;

export const fromSavedResume = (resume: Resume) => fromResume(resume);

export const nameNeeded = 'Add your name to the resume before making a website.';
export const canUseWebsiteWords = (portfolio: Portfolio) => !!clean(portfolio.name);

export function existingWebsite(source: Portfolio, saved: Portfolio[]): Portfolio | undefined {
  return saved.find(p => source.pdfSource ? p.pdfSource === source.pdfSource : !!source.resume && p.resume === source.resume);
}

async function pdfWords(bytes: Uint8Array, contents = bytes): Promise<Portfolio> {
  const [{ openPdf }, { fromPdf }] = await Promise.all([import('../pdf/open'), import('./fromPage')]);
  const got = await openPdf(contents);
  if (got.kind === 'ours') return fromResume({ ...got.resume, id: got.sourceId });
  return pdfWithSource(bytes, fromPdf(got.page));
}

function pdfWithSource(bytes: Uint8Array, words: Portfolio) {
  // A local duplicate check. Fingerprint the original bytes the same way on HTTP and HTTPS.
  let forward = 2166136261, backward = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    forward = Math.imul(forward ^ bytes[i], 16777619);
    backward = Math.imul(backward ^ bytes[bytes.length - 1 - i], 16777619);
  }
  const pdfSource = [bytes.length, forward >>> 0, backward >>> 0].map(value => value.toString(36)).join('-');
  return { ...words, pdfSource };
}

export function fromUploadedResume(buffer: ArrayBuffer) {
  return pdfWords(new Uint8Array(buffer));
}

export async function fromSavedPdf(id: string) {
  const file = await files.get(id);
  if (!file) throw new Error('This PDF is no longer saved on this device.');
  const [{ openPdf }, { matchEdits }, { writePage }, { spare }] = await Promise.all([
    import('../pdf/open'), import('../pdf/match'), import('../pdf/write'), import('../pdf/spare'),
  ]);
  const got = await openPdf(file.bytes);
  if (got.kind === 'ours') return fromResume({ ...got.resume, id: got.sourceId });
  const { edits } = matchEdits(got.page, file.edits, file.was ?? {});
  const result = await writePage(got.page, edits, spare);
  if (result.bytes !== got.page.bytes) return pdfWords(file.bytes, result.bytes);
  const { fromPdf } = await import('./fromPage');
  return pdfWithSource(file.bytes, fromPdf(got.page));
}

export function forDesign(source: Portfolio | null, design: string, colours: string) {
  const empty = newPortfolio();
  return changeDesign({ ...(source ?? empty), id: empty.id, updatedAt: empty.updatedAt }, design, colours);
}
