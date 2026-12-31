import { readFile } from 'node:fs/promises';
import { brotliCompressSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { familyFiles, FontSet, hasLatinSubset, previewFonts } from '../src/engine/fonts';
import { layout } from '../src/engine/layout';
import { newResume } from '../src/data/model';
import { templateById } from '../src/engine/templates';
import { fontFiles, fontTables, parseFont, readFont, readTable } from '../tools/font-tables';

it('checks the generated tables against every bundled font', async () => {
  await fontTables(false);
}, 20_000);

it('keeps the subset advances and outlines, including accents', async () => {
  for (const name of await fontFiles()) {
    if (!name.endsWith('-latin.woff2')) continue;
    const file = name.slice(0, -6), full = file.slice(0, -6);
    const [subset, original] = (await Promise.all([readFont(file), readFont(full)])).map(parseFont);
    const [units, widths] = await readTable(file), [originalUnits, originalWidths] = await readTable(full);
    expect(units).toBe(originalUnits);
    for (const [code, advance] of Object.entries(widths)) {
      expect(advance, `${file} U+${Number(code).toString(16)}`).toBe(originalWidths[Number(code)]);
      expect(subset.glyphForCodePoint(Number(code)).path.toSVG()).toBe(original.glyphForCodePoint(Number(code)).path.toSVG());
    }
  }
}, 20_000);

it('keeps the default face tables and all three Latin fonts below 180 KB on the wire', async () => {
  const resume = newResume(), style = templateById(resume.template), family = style.family;
  const primary = familyFiles(family).filter(file => file.startsWith('cmu-') && hasLatinSubset(file));
  expect(primary.length).toBe(3);
  const size = (files: Uint8Array[]) => files.reduce((bytes, data) => bytes + data.byteLength, 0);
  const tables = await Promise.all(primary.map(async file => brotliCompressSync(await readFile(`public/fonts/${file}.widths.json`))));
  const allFaces = await Promise.all(primary.map(file => readFont(file + '-latin')));
  expect(size(tables) + size(allFaces)).toBeLessThan(180_000);
  const fonts = await FontSet.load(family, readTable, readFont);
  const first = await Promise.all(previewFonts(layout(resume, style, fonts)).map(readFont));
  expect(size(tables) + size(first)).toBeLessThan(74_000);
});
