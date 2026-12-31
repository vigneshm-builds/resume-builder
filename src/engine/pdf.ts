import { ICONS } from './icons';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFName, PDFString, rgb, type PDFFont } from 'pdf-lib';
import { clean, printable, type Resume } from '../data/model';
import type { FontSet } from './fonts';
import { PAGE, type Layout } from './layout';
import { DATA_KEY } from './pdf-data';

export { readPdfData } from './pdf-data';

/**
 * fontkit's subsetter writes glyphs with odd lengths, but the short glyph index can only point to even
 * positions. Later letters then draw as blanks (seen in Source Sans, Carlito and Tinos). Pad each glyph to fix it.
 */
interface Subset { glyf: Uint8Array[]; offset: number; _addGlyph?(gid: number): number }
export const paddedFontkit = {
  create(bytes: Uint8Array) {
    const font = fontkit.create(bytes) as unknown as { createSubset(): Subset };
    const original = font.createSubset.bind(font);
    font.createSubset = () => {
      const subset = original(), add = subset._addGlyph;
      if (add) subset._addGlyph = function (gid) {
        const i = add.call(this, gid), last = this.glyf.length - 1, g = this.glyf[last], pad = (4 - (g.length % 4)) % 4;
        // Buffers keep their own type, which the font writer relies on
        if (pad) { const G = g.constructor as unknown as { concat(a: Uint8Array[]): Uint8Array; alloc(n: number): Uint8Array }; this.glyf[last] = G.concat([g, G.alloc(pad)]); this.offset += pad; }
        return i;
      };
      return subset;
    };
    return font;
  },
} as unknown as typeof fontkit;

const color = (hex: string) => rgb(...([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));

/** Draw the same instructions as the preview into a PDF with real, selectable text */
export async function makePdf(resume: Resume, layout: Layout, fonts: FontSet): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(paddedFontkit);
  const embedded = new Map<string, PDFFont>();
  const files = new Set(layout.pages.flatMap(p => p.ops.flatMap(op => op.t === 'text' ? [op.file] : [])));
  const originals = await Promise.all([...files].map(async file => ({ file, bytes: await fonts.bytes(file) })));
  for (const { file, bytes } of originals) {
    // No ligatures or kerning, so "fi" stays two letters for the software that reads it
    embedded.set(file, await doc.embedFont(bytes, { subset: true, features: { liga: false, clig: false, kern: false, dlig: false } }));
  }
  for (const { ops } of layout.pages) {
    const page = doc.addPage([PAGE.w, PAGE.h]);
    const links = [];
    for (const op of ops) {
      if (op.t === 'text') page.drawText(op.text, { x: op.x, y: PAGE.h - op.y, size: op.size, font: embedded.get(op.file)!, color: color(op.color) });
      if (op.t === 'rect') page.drawRectangle({ x: op.x, y: PAGE.h - op.y - op.h, width: op.w, height: op.h, color: color(op.color) });
      if (op.t === 'icon') page.drawSvgPath(ICONS[op.name].d, { x: op.x, y: PAGE.h - op.y, scale: op.h / ICONS[op.name].h, color: color(op.color), borderWidth: 0 });
      if (op.t === 'link') links.push(doc.context.register(doc.context.obj({
        Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
        Rect: [op.x, PAGE.h - op.y - op.h, op.x + op.w, PAGE.h - op.y],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(op.href).replace(/[()\\]/g, encodeURIComponent)) },
      })));
    }
    if (links.length) page.node.set(PDFName.of('Annots'), doc.context.obj(links));
  }
  const name = clean(resume.basics.name);
  doc.setTitle(name ? `${name} - Resume` : 'Resume', { showInWindowTitleBar: true });
  if (name) doc.setAuthor(name);
  doc.setLanguage('en');
  doc.setCreator('Resume Builder'); doc.setProducer('Resume Builder');
  // The printed content, so this file can be opened and edited again later
  const data = new TextEncoder().encode(JSON.stringify(printable(resume)));
  doc.catalog.set(DATA_KEY, doc.context.register(doc.context.flateStream(data)));
  return doc.save();
}

