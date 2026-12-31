import type { Plugin } from 'vite';
import { familyFiles, hasLatinSubset } from '../src/engine/fonts';
import { templateById } from '../src/engine/templates';
import { newResume } from '../src/data/model';

// Follow the built dependency graph, including the PDF writer's static imports.
// The uploaded-PDF reader has the same chunk prefix, but is not part of the shell.
export function offlineShell() {
  const paths = new Set<string>();
  const plugin: Plugin = {
    name: 'offline-shell',
    generateBundle(_, bundle) {
      paths.clear();
      function add(name: string) {
        if (paths.has(name)) return;
        paths.add(name);
        const item = bundle[name];
        if (item?.type === 'chunk') {
          item.imports.forEach(add);
          item.viteMetadata?.importedCss.forEach(add);
        }
      }
      let writer = false;
      for (const [key, item] of Object.entries(bundle)) {
        if (item.type !== 'chunk') continue;
        // The questions load separately from Home but must work on the first offline visit.
        if (item.isEntry || item.facadeModuleId?.replaceAll('\\', '/').endsWith('/src/ui/Editor.tsx')) add(key);
        if (Object.keys(item.modules).some(id => id.replaceAll('\\', '/').endsWith('/src/engine/pdf.ts'))) {
          writer = true;
          add(key);
        }
      }
      if (!writer) this.error('The offline PDF writer is missing.');
      for (const file of familyFiles(templateById(newResume().template).family)) {
        add(`fonts/${file}.woff2`);
        add(`fonts/${file}.widths.json`);
        if (hasLatinSubset(file)) add(`fonts/${file}-latin.woff2`);
      }
    },
  };
  const shell = (url: string) => paths.has(url) ||
    /^(?:index\.html|manifest\.webmanifest|icon[^/]*|assets\/(?:index-.*\.css|onest-latin-wght-.*\.woff2))$/.test(url);
  return { plugin, shell };
}
