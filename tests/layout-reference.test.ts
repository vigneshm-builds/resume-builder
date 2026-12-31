import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { layout } from '../src/engine/layout';
import { TEMPLATES } from '../src/engine/templates';
import { messy, overloaded, sparse, typical } from './fixtures';
import { fontsFor } from './helpers';

const fixtures = {
  sparse, typical, overloaded, messy,
  multilingual: { ...typical, basics: { ...typical.basics, name: 'Aswin André Ωλένα Ирина' }, achievements: ['Budget ₹4,000; café, Ωμέγα, Москва'] },
};

it('keeps the original text, fonts, positions and sizes across all templates', async () => {
  const output = Object.fromEntries(await Promise.all(TEMPLATES.map(async style => {
    const fonts = await fontsFor(style);
    return [style.id, Object.fromEntries(Object.entries(fixtures).map(([name, resume]) => [name, layout(resume, style, fonts)]))] as const;
  })));
  const hashes = Object.fromEntries(Object.entries(output).map(([id, samples]) => [id, Object.fromEntries(
    Object.entries(samples).map(([name, result]) => [name, createHash('sha256').update(JSON.stringify(result)).digest('hex')]),
  )]));
  expect(hashes).toEqual(JSON.parse(await readFile('tests/files/layout-reference.json', 'utf8')));
}, 35_000);
