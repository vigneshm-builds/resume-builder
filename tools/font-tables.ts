import { readFile, readdir, writeFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import type { FontTable } from '../src/engine/fonts';

interface Font {
  unitsPerEm: number;
  characterSet: number[];
  hasGlyphForCodePoint(code: number): boolean;
  glyphForCodePoint(code: number): { advanceWidth: number; path: { toSVG(): string } };
}

export const fontFiles = async () => (await readdir('public/fonts')).filter(file => file.endsWith('.woff2'));
export const readFont = (file: string) => readFile(`public/fonts/${file}.woff2`);
export const readTable = async (file: string): Promise<FontTable> => JSON.parse(await readFile(`public/fonts/${file}.widths.json`, 'utf8'));
export const parseFont = (bytes: Uint8Array) => fontkit.create(bytes) as unknown as Font;

export function fontTable(font: Font): FontTable {
  const advance = (code: number) => font.glyphForCodePoint(code).advanceWidth;
  const widths = Object.fromEntries(font.characterSet.filter(code => font.hasGlyphForCodePoint(code)).map(code => [code, advance(code)]));
  return [font.unitsPerEm, widths, advance(-1)];
}

// A build checks the committed data against the actual fonts. To refresh it, run npm run fonts.
export async function fontTables(write: boolean) {
  for (const file of await fontFiles()) {
    const name = `public/fonts/${file.replace('.woff2', '.widths.json')}`;
    const table = JSON.stringify(fontTable(parseFont(await readFile('public/fonts/' + file)))) + '\n';
    if (write) await writeFile(name, table);
    else if ((await readFile(name, 'utf8').catch(() => '')).trimEnd() !== table.trimEnd()) throw Error(`${name} does not match ${file}. Run npm run fonts.`);
  }
}
