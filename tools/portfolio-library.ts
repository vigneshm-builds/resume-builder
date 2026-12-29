import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { SectionKey } from '../src/portfolio/model';
import type { Colours, Design, LocalFont } from '../src/portfolio/designs';

const moduleName = 'virtual:portfolio-designs';
const moduleId = '\0' + moduleName;
const licencePage = 'portfolio/licences.html';
const key = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fontExtension = /\.(?:woff2?|ttf|otf|eot)$/i;
const sectionKeys: readonly SectionKey[] = ['projects', 'experience', 'skills', 'education', 'awards'];
const kinds = ['dark', 'light', 'simple'] as const;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function readDesignLibrary(publicDir: string): { design: Design; licence: string; fontNotices: { file: string; licence: string }[] }[] {
  const directory = join(publicDir, 'portfolio/imported');
  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(({ name: id }) => {
      const fail = (message: string): never => { throw new Error(`Portfolio design "${id}": ${message}`); };
      if (!key.test(id)) fail('use a lowercase folder name with letters, numbers and hyphens.');
      if (statSync(join(publicDir, 'portfolio/designs', `${id}.css`), { throwIfNoEntry: false })) fail('the id belongs to a built-in design.');
      const read = (name: string) => {
        let value: Buffer;
        try { value = readFileSync(join(directory, id, name)); } catch { return fail(`missing ${name}.`); }
        if (!value.length) fail(`${name} is empty.`);
        return value;
      };
      const text = (file: string) => read(file).toString('utf8').trim();
      const licence = text('LICENSE.txt');
      if (!licence) fail('LICENSE.txt is empty.');
      read('preview.webp');
      for (const file of ['template.html', 'style.css']) if (!text(file)) fail(`${file} is empty.`);
      let parsed: unknown;
      try { parsed = JSON.parse(text('design.json')); } catch { return fail('design.json is missing or invalid JSON.'); }
      if (!isObject(parsed)) return fail('design.json must contain an object.');
      const field = (name: string) => {
        const value = parsed[name];
        return typeof value === 'string' && value.trim() ? value.trim() : fail(`design.json needs a nonempty ${name}.`);
      };
      const name = field('name'), about = field('description'), author = field('author'), repo = field('repo'), revision = field('revision');
      if (!URL.canParse(repo) || new URL(repo).protocol !== 'https:') fail('repo must be an HTTPS URL.');
      const kind = kinds.find(value => value === parsed.kind) ?? fail('kind must be dark, light or simple.');
      if (!Array.isArray(parsed.fonts)) return fail('fonts must be a list of local font names.');
      const fonts: string[] = parsed.fonts.map((font: unknown) => {
        if (typeof font !== 'string' || !key.test(font)) return fail('fonts must use local font names without extensions.');
        if (!statSync(join(publicDir, 'portfolio/fonts', `${font}.woff2`), { throwIfNoEntry: false })?.isFile()) fail(`missing local font "${font}".`);
        return font;
      });
      const folder = join(directory, id);
      const localFonts: LocalFont[] = [], fontNotices: { file: string; licence: string }[] = [];
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        if (entry.name === 'fonts' && entry.isDirectory()) continue;
        if (entry.isDirectory() || entry.isSymbolicLink() || fontExtension.test(entry.name)) fail('put design fonts and their licences in its fonts folder.');
      }
      if (statSync(join(folder, 'fonts'), { throwIfNoEntry: false })?.isDirectory()) {
        for (const entry of readdirSync(join(folder, 'fonts'), { withFileTypes: true })) {
          if (!entry.isFile() || !/^[a-z0-9-]+\.(?:woff2|LICENSE\.txt)$/.test(entry.name)) fail('use fonts/<name>.woff2 and fonts/<name>.LICENSE.txt.');
          if (!entry.name.endsWith('.woff2')) continue;
          const name = entry.name.slice(0, -6);
          if (fonts.includes(name)) fail(`"${name}" is both a shared and a design font.`);
          const file = `fonts/${entry.name}`, licence = `fonts/${name}.LICENSE.txt`;
          read(file);
          const notice = text(licence);
          if (!notice) fail(`${licence} is empty.`);
          localFonts.push({ file, licence });
          fontNotices.push({ file, licence: notice });
        }
      }
      if (!Array.isArray(parsed.colours) || !parsed.colours.length) return fail('provide at least one colour set.');
      const colours: Colours[] = parsed.colours.map((colour: unknown) => {
        if (!isObject(colour) || typeof colour.id !== 'string' || !key.test(colour.id) || typeof colour.name !== 'string' || !colour.name.trim() || !isObject(colour.set)) {
          return fail('each colour set needs an id, name and set of CSS colours.');
        }
        const set: Record<string, string> = {};
        for (const [prop, value] of Object.entries(colour.set)) {
          if (!key.test(prop) || typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return fail(`invalid colour "${prop}". Use six-digit hex colours.`);
          set[prop] = value;
        }
        if (['ink', 'card', 'key', 'onkey', 'sky'].some(prop => !set[prop])) fail('each colour set needs ink, card, key, onkey and sky.');
        return { id: colour.id, name: colour.name, set };
      });
      if (new Set(colours.map(colour => colour.id)).size !== colours.length) fail('colour ids must be unique.');
      const order = parsed.order;
      if (order !== undefined && (!Array.isArray(order) || order.length !== sectionKeys.length || new Set(order).size !== order.length || order.some(part => !sectionKeys.includes(part)))) fail('order must list each portfolio section once.');
      return { design: { id, name, about, kind, fonts, localFonts, colours, order: order as SectionKey[] | undefined, upstream: { author, repo, revision } }, licence, fontNotices };
    })
    .sort((a, b) => a.design.name.localeCompare(b.design.name, 'en'));
}

const escape = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function licenceHtml(library: ReturnType<typeof readDesignLibrary>, three: string) {
  const notices = library.map(({ design, licence, fontNotices }) => {
    const { author, repo, revision } = design.upstream!;
    const fonts = fontNotices.map(font => `<h3>${escape(font.file)}</h3><pre>${escape(font.licence)}</pre>`).join('');
    return `<section id="${design.id}"><h2>${escape(design.name)}</h2><p>${escape(author)} · <a href="${escape(repo)}">Source repository</a> · Revision <code>${escape(revision)}</code></p><pre>${escape(licence)}</pre>${fonts}</section>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Portfolio design licences</title>
<style>body{max-width:54rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 system-ui;color:#172137;background:#fff}pre{white-space:pre-wrap}section{border-top:1px solid #bbc3ce;margin-top:2rem}code,pre{overflow-wrap:anywhere}</style>
<main><h1>Portfolio design licences</h1>${notices}<section><h2>Three.js used by the 3D designs</h2><pre>${escape(three)}</pre></section></main></html>`;
}

/** Keep metadata in the app bundle and each design's assets in its own public folder. */
export function portfolioLibrary(): Plugin {
  let root: string, publicDir: string;
  let library: ReturnType<typeof readDesignLibrary> | undefined;
  let three: string;
  const getLibrary = () => library ??= readDesignLibrary(publicDir);
  const threeLicence = () => three ??= readFileSync(join(root, 'node_modules/three/LICENSE'), 'utf8');
  const page = () => licenceHtml(getLibrary(), threeLicence());
  return {
    name: 'portfolio-library',
    configResolved(config) { ({ root, publicDir } = config); },
    buildStart() { getLibrary(); },
    resolveId(id) { if (id === moduleName) return moduleId; },
    load(id) {
      if (id === moduleId) return `export const importedDesigns = ${JSON.stringify(getLibrary().map(({ design }) => design))}; export const threeLicence = ${JSON.stringify(threeLicence())};`;
    },
    configureServer(server) {
      server.middlewares.use('/' + licencePage, (_req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(page());
      });
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: licencePage, source: page() }); },
  };
}
