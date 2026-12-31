import { expect, it } from 'vitest';
import { offlineShell } from '../tools/offline';

it('caches the question editor and styles used by its dependencies on the first visit', () => {
  const { plugin, shell } = offlineShell();
  const chunk = (file: string, imports: string[] = [], css: string[] = []) => ({
    type: 'chunk', facadeModuleId: file, modules: { [file]: {} }, imports,
    viteMetadata: { importedCss: new Set(css) },
  });
  const build = plugin.generateBundle;
  if (typeof build !== 'function') throw Error('No offline build hook');
  Reflect.apply(build, plugin, [{}, {
    'questions.js': chunk('/src/ui/Editor.tsx', ['warning.js']),
    'warning.js': chunk('/src/ui/StorageWarning.tsx', [], ['warning.css']),
    'writer.js': chunk('/src/engine/pdf.ts'),
    'rings.js': chunk('/src/ui/rings.ts'),
  }]);
  expect(['questions.js','warning.js','warning.css','writer.js'].every(shell)).toBe(true);
  for (const family of ['cmu', 'tinos']) for (const weight of ['400', '700', '400i']) {
    expect(shell(`fonts/${family}-${weight}.woff2`)).toBe(true);
    expect(shell(`fonts/${family}-${weight}-latin.woff2`)).toBe(true);
    expect(shell(`fonts/${family}-${weight}.widths.json`)).toBe(true);
  }
  expect(shell('rings.js')).toBe(false);
});
