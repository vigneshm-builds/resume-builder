import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { FontSet, familyFiles, type Family } from '../src/engine/fonts';
import type { Style } from '../src/engine/templates';
import { readFont as readOriginal, readTable } from '../tools/font-tables';

const originals = new Map<string, ReturnType<typeof readOriginal>>();
export function readFont(file: string) {
  let font = originals.get(file);
  if (!font) originals.set(file, font = readOriginal(file));
  return font;
}

const families = new Map<Family, Promise<FontSet>>();
export function fontsFor({ family }: Style) {
  let set = families.get(family);
  if (!set) {
    set = FontSet.load(family, readTable, readFont).then(async fonts => {
      await Promise.all(familyFiles(family).map(file => fonts.loadTable(file)));
      return fonts;
    });
    families.set(family, set);
  }
  return set;
}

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
