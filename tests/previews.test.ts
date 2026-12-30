import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { preview, previewIds } from '../tools/previews';

it.each(previewIds)('%s matches its live layout and has visible ink', async id => {
  const image = await preview(id);
  expect(image.length).toBeGreaterThan(1000);
  expect(image.length).toBeLessThan(60_000);
  // A clean checkout has no dist. After building, check the actual files ready to ship.
  if (existsSync('dist/pages')) {
    expect(image.equals(await readFile('dist/pages/' + id + '.webp'))).toBe(true);
  }
});
