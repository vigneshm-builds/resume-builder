import sharp from 'sharp';
import type { Plugin } from 'vite';
import { familyFiles, FontSet, type Family } from '../src/engine/fonts';
import { layout, PAGE, type Page } from '../src/engine/layout';
import { ICONS } from '../src/engine/icons';
import { TEMPLATES, templateById } from '../src/engine/templates';
import { sampleOf } from '../src/ui/samplePage';
import { scenes } from './scenes';
import { parseFont, readFont, readTable } from './font-tables';

export const previewIds = [...TEMPLATES.map(t => t.id), ...scenes.map((_, i) => 'answer-' + i), 'complete'];

// Use the engine's glyphs and advances, independent of which fonts the build machine has.
const kits = new Map<string, Promise<ReturnType<typeof parseFont>>>();
function glyphs(file: string) {
  let kit = kits.get(file);
  if (!kit) kits.set(file, kit = readFont(file).then(parseFont));
  return kit;
}

const families = new Map<Family, Promise<FontSet>>();
function previewFontSet(family: Family) {
  let promise = families.get(family);
  if (!promise) {
    promise = FontSet.load(family, readTable, readFont).then(async fonts => {
      await Promise.all(familyFiles(family).map(file => fonts.loadTable(file)));
      return fonts;
    });
    families.set(family, promise);
  }
  return promise;
}

async function picture(page: Page, width: number, before?: Page) {
  const files = new Set(page.ops.flatMap(op => op.t === 'text' ? [op.file] : []));
  const fonts = new Map(await Promise.all([...files].map(async file => [file, await glyphs(file)] as const)));
  const previous = new Set(before?.ops.flatMap(op => op.t === 'text' ? [op.text] : []));
  const defs = new Map<string, string>(), shapes: string[] = [];
  for (const op of page.ops) {
    if (op.t === 'link') continue;
    if (op.t === 'rect') shapes.push(`<rect x="${op.x}" y="${op.y}" width="${op.w}" height="${op.h}" fill="${op.color}"/>`);
    if (op.t === 'icon') shapes.push(`<path d="${ICONS[op.name].d}" transform="translate(${op.x} ${op.y}) scale(${op.h / ICONS[op.name].h})" fill="${op.color}"/>`);
    if (op.t !== 'text') continue;
    if (before && op.text !== '•' && !previous.has(op.text))
      shapes.push(`<rect x="${op.x - 2}" y="${op.y - op.size * .86}" width="${op.w + 4}" height="${op.size * 1.16}" fill="#ffe3d9"/>`);
    const kit = fonts.get(op.file)!, scale = op.size / kit.unitsPerEm;
    let advance = 0;
    shapes.push(`<g transform="translate(${op.x} ${op.y}) scale(${scale} ${-scale})" fill="${op.color}">`);
    for (const char of op.text) {
      const code = char.codePointAt(0)!, id = 'g-' + op.file + '-' + code;
      const glyph = kit.glyphForCodePoint(code);
      if (!defs.has(id)) defs.set(id, `<path id="${id}" d="${glyph.path.toSVG()}"/>`);
      shapes.push(`<use x="${advance}" xlink:href="#${id}"/>`);
      advance += glyph.advanceWidth;
    }
    shapes.push('</g>');
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${Math.round(width * PAGE.h / PAGE.w)}" viewBox="0 0 ${PAGE.w} ${PAGE.h}"><defs>${[...defs.values()].join('')}</defs><rect width="100%" height="100%" fill="white"/>${shapes.join('')}</svg>`);
}

export async function preview(id: string) {
  const scene = id === 'complete' ? scenes.length - 1 : scenes.findIndex((_, i) => id === 'answer-' + i);
  const style = templateById(scene < 0 ? id : 'modern');
  const fonts = await previewFontSet(style.family);
  const render = (i: number) => layout(i < 0 ? sampleOf(id) : scenes[i].r, style, fonts).pages[0];
  const before = id.startsWith('answer-') ? scene ? render(scene - 1) : { ops: [] } : undefined;
  const svg = await picture(render(scene), scene < 0 ? 336 : 720, before);
  return sharp(svg).flatten({ background: 'white' }).webp({ quality: 68 }).toBuffer();
}

export function previews(): Plugin {
  return {
    name: 'resume-pictures',
    configureServer(server) {
      server.middlewares.use('/pages', async (req, res, next) => {
        const id = req.url?.slice(1).split('.')[0];
        if (!id || !previewIds.includes(id)) return next();
        try { res.setHeader('Content-Type', 'image/webp'); res.end(await preview(id)); }
        catch (error) { next(error); }
      });
    },
    async generateBundle() {
      for (const id of previewIds) this.emitFile({ type: 'asset', fileName: 'pages/' + id + '.webp', source: await preview(id) });
    },
  };
}
