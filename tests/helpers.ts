import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { FontSet, type ReadFont } from '../src/engine/fonts';
import type { Style } from '../src/engine/templates';

export const readFont: ReadFont = async f => new Uint8Array(await readFile(`public/fonts/${f}.woff2`));
export const fontsFor = (s: Style) => FontSet.load(s.family, readFont);

/** What resume software sees: the text of the PDF in reading order */
export async function extract(bytes: Uint8Array, exactCharacters = false) {
  const doc = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  let text = ''; const links: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    for (const it of (await page.getTextContent({ disableNormalization: exactCharacters })).items) if ('str' in it) text += it.str + (it.hasEOL ? '\n' : '');
    links.push(...(await page.getAnnotations()).map(a => a.url).filter(Boolean));
  }
  return { pages: doc.numPages, text, links };
}
