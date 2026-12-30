import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { FontSet } from '../src/engine/fonts';
import { TEMPLATES } from '../src/engine/templates';

it('registers each real preview font from the same bytes used for measurement and PDF export', async () => {
  const requests = new Map<string, number>(), faces = new Map<string, ArrayBuffer>();
  vi.stubGlobal('fetch', async (path: string) => {
    const file = path.split('/').pop()!;
    requests.set(file, (requests.get(file) ?? 0) + 1);
    return new Response(await readFile('public/fonts/' + file));
  });
  vi.stubGlobal('FontFace', class {
    constructor(readonly family: string, readonly bytes: ArrayBuffer) {}
    async load() { return this; }
  });
  vi.stubGlobal('document', { fonts: { add: (face: { family: string; bytes: ArrayBuffer }) => faces.set(face.family, face.bytes) } });
  try {
    const loaded = await Promise.all(TEMPLATES.map(style => FontSet.load(style.family)));
    for (const [file, count] of requests) {
      expect(count, file).toBe(1);
      const name = file.replace('.woff2', '');
      const font = loaded.map(set => set.get(name)).find(Boolean);
      expect(faces.get('rb-' + name)).toBe(font?.bytes.buffer);
    }
    expect(requests.has('cmu-400.woff2')).toBe(true);
    expect(requests.has('sans3-400.woff2')).toBe(true);
    expect(faces.size).toBe(requests.size);
  } finally { vi.unstubAllGlobals(); }
});
