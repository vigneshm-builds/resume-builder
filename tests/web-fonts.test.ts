import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { newResume } from '../src/data/model';
import { familyFiles, FontSet, FontTableNeeded, loadPreviewFonts, previewFonts } from '../src/engine/fonts';
import { layout } from '../src/engine/layout';
import { templateById, TEMPLATES } from '../src/engine/templates';

vi.mock('@pdf-lib/fontkit', () => { throw Error('Live previews must not load fontkit'); });

it('loads only the used outlines, and keeps fallback failures separate from missing characters', async () => {
  const requests = new Map<string, number>(), faces = new Map<string, Uint8Array>();
  let tinosAvailable = false;
  vi.stubGlobal('fetch', async (path: string) => {
    const file = path.split('/').pop()!;
    requests.set(file, (requests.get(file) ?? 0) + 1);
    if (!tinosAvailable && file.startsWith('tinos-') && file.endsWith('.woff2')) return new Response('', { status: 503 });
    return new Response(await readFile('public/fonts/' + file));
  });
  vi.stubGlobal('FontFace', class {
    constructor(readonly family: string, readonly bytes: Uint8Array) {}
    async load() { return this; }
  });
  vi.stubGlobal('document', { fonts: { add: (face: { family: string; bytes: Uint8Array }) => faces.set(face.family, face.bytes) } });
  try {
    const resume = newResume(), style = templateById(resume.template), fonts = await FontSet.load(style.family);
    const plain = layout(resume, style, fonts), files = previewFonts(plain);
    expect(files.length).toBeGreaterThan(0);
    expect(files.every(file => /^cmu-.*-latin$/.test(file))).toBe(true);
    await loadPreviewFonts(files);
    expect(previewFonts(plain)).toEqual([]);
    expect([...requests.keys()].every(file => file.startsWith('cmu-') && /(?:-latin\.woff2|\.widths\.json)$/.test(file))).toBe(true);
    expect(faces.size).toBe(files.length);
    for (const file of files) expect(faces.get(`rb-${file.slice(0, -6)}`)).toBe(await fonts.bytes(file));

    const rupee = { ...resume, basics: { ...resume.basics, name: 'Aswin ₹' } };
    let drawing;
    for (;;) {
      try { drawing = layout(rupee, style, fonts); break; }
      catch (error) {
        if (!(error instanceof FontTableNeeded)) throw error;
        expect(error.file).toMatch(/^tinos-/);
        expect(fonts.missing.has('₹')).toBe(false);
        await fonts.loadTable(error.file);
      }
    }
    expect(drawing.missing).toEqual([]);
    const fallback = drawing.pages[0].ops.find(op => op.t === 'text' && op.text.includes('₹'));
    expect(fallback).toMatchObject({ file: expect.stringMatching(/^tinos-/), text: '₹' });
    const waiting = previewFonts(drawing);
    expect(waiting.filter(file => file.startsWith('tinos-'))).toHaveLength(1);
    await expect(loadPreviewFonts(waiting)).rejects.toThrow('could not be loaded');
    expect(previewFonts(drawing)).not.toHaveLength(0);
    tinosAvailable = true;
    await loadPreviewFonts(previewFonts(drawing));
    expect(previewFonts(drawing)).toEqual([]);

    // Every full face can still be registered from the exact bytes used for PDF export.
    const full = [...new Set(TEMPLATES.flatMap(style => familyFiles(style.family)))];
    await Promise.all([loadPreviewFonts(full), loadPreviewFonts(full)]);
    for (const file of full) {
      expect(faces.get('rb-' + file)).toBe(await fonts.bytes(file));
      expect(requests.get(file + '.woff2')).toBe(waiting.includes(file) ? 2 : 1);
    }
  } finally { vi.unstubAllGlobals(); }
});

it('gets every font a template can need, so Download and unusual letters still work offline', async () => {
  const wanted: string[] = [], family = templateById('compact').family;
  const fonts = await FontSet.load(family, async () => [1000, {}, 0], async file => { wanted.push(file); return new Uint8Array(); });
  expect(wanted).toEqual([]);
  await fonts.prepare(['carlito-700'], () => false);
  expect(wanted[0]).toBe('carlito-700');
  expect([...wanted].sort()).toEqual([...familyFiles(family)].sort());
  wanted.length = 0;
  await fonts.prepare([], () => true);
  expect(wanted).toEqual([]);
});
