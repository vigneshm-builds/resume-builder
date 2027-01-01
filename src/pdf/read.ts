import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFString, decodePDFRawStream, type PDFPage } from 'pdf-lib';
import { at, mul, parse, walk, type M, type Op, type Path, type Placed, type Show, type State } from './content';
import { boldFont, headingKind } from './headings';

export type { Path } from './content';
export type Problem = 'notpdf' | 'locked' | 'pages' | 'scan' | 'columns' | 'unusual';
export class CannotEdit extends Error {
  constructor(public why: Problem, public pages = 0, public detail?: 'type3-text' | 'damaged') { super(why); }
}

export interface FontInfo { name: string; base: string; wide: boolean; csc: boolean; symbol: boolean; icon: boolean; type3Scale?: number }
export interface Glyph { code: number; u: string; w: number; x: number; x1: number; y: number; em: number; show: number; k: number; st: State; tm: M; font: string; line?: Path; link: number }
/** Letters written without a gap. `soft` marks a word that the old page split with a hyphen */
export interface Word { text: string; gl: Glyph[]; row: number; soft?: number; linkBreak?: boolean }
export interface Row { y: number; em: number; words: Word[]; gl: Glyph[] }
export interface Block {
  id: number; text: string; priorText?: string; words: Word[]; rows: Row[]; bullet: Glyph[]; dot: Path | null;
  align: 'left' | 'center' | 'right'; x0: number; x1: number; left: number; right: number; lead: number; justify: boolean; heading: boolean; fixed: boolean; links: number[];
}
export interface Link { ref: PDFRef; dict: PDFDict; url: string; rect: [number, number, number, number]; words: string }
export interface Page {
  bytes: Uint8Array; src: string; ops: Op[]; shows: Show[]; glyphs: Glyph[][]; paths: Path[]; images: Placed[]; open: number;
  fonts: Map<string, FontInfo>; blocks: Block[]; links: Link[]; view: [number, number, number, number]; lowest: number; floor: number;
}

export const latin = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
/** Icons and other signs that cannot be typed */
export const LOCK = 0xe000, isLock = (c: string) => c >= '\ue000' && c <= '\uf8ff';
const DOT = /^[•·∙●◦○▪■□◆❖➢➤►▸‣✓✔*–—-]$/;
export const SIGN = /[\ue000-\uf8ff\u{1f000}-\u{1faff}\u2190-\u21ff\u2600-\u27bf\ufffd]/u;
const isHeading = (text: string) => !!headingKind(text);
const month = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const year = '(?:19|20)\\d{2}';
const dateLabel = new RegExp('^' + month + '?' + year + '(?:(?:[–—-]|to)(?:' + month + '?' + year + '|present|current|ongoing))?$', 'i');
export const isDateLabel = (text: string) => dateLabel.test(text.replace(/[\s.]/g, ''));
const PREFIX = /^(real|full|end|to|multi|non|open|cross|high|low|self|user|data|object|third|state|problem|decision|back|front|e|co|pre|post|well|long|short|hands|part|time|in|on|one|two|three|first|semi|sub|test|machine|deep|cost|low|web|client|server|key|event|team|role|based|large|small|mid|go)$/i;

export function contents(doc: PDFDocument, page: PDFPage) {
  const c = page.node.get(PDFName.of('Contents')), found = doc.context.lookup(c), refs: PDFRef[] = c instanceof PDFRef ? [c] : [];
  const list = found instanceof PDFArray ? found.asArray() : [found];
  let src = '';
  for (const x of list) { if (x instanceof PDFRef) refs.push(x); const s = x instanceof PDFRef ? doc.context.lookup(x) : x; if (s instanceof PDFRawStream) src += latin(decodePDFRawStream(s).decode()) + '\n'; }
  return { src, refs };
}

const median = (a: number[], or = 0) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : or;
export const TIGHT = 0.15;

// The letter codes and widths come from pdf.js, which understands every kind of PDF font
type Api = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
interface JsGlyph { originalCharCode: number; unicode: string; width: number; operatorListId?: string | number }
interface JsFont {
  name?: string; composite?: boolean; type?: string; isType3Font?: boolean; vertical?: boolean;
  fontMatrix?: M; bbox?: number[];
  charProcOperatorList?: Map<string | number, { fnArray: number[]; argsArray: number[][] }>;
}

function type3Mark(g: JsGlyph, font: JsFont, boundsOp: number) {
  const u = g.unicode ?? '';
  if (/[\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{N}]/u.test(u)) throw new CannotEdit('unusual', 0, 'type3-text');
  const proc = font.charProcOperatorList?.get(g.operatorListId!);
  const bounds = proc?.fnArray[0] === boundsOp ? proc.argsArray[0].slice(2) : font.bbox;
  if (!proc?.fnArray.length || !bounds || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new CannotEdit('unusual');
  // A private encoding can identify a dot by its drawing and position on the page.
  const m = font.fontMatrix!, w = Math.abs((bounds[2] - bounds[0]) * m[0]), h = Math.abs((bounds[3] - bounds[1]) * m[3]);
  if (!w || !h || w > 1.1 || h > 1.1) throw new CannotEdit('unusual');
  if (DOT.test(u) || /^(?:bullet|periodcentered|middot|blackcircle|opendot|openbullet)$/i.test(String(g.operatorListId))) return 'bullet';
  if (/^[\p{S}\p{P}]$/u.test(u)) return 'symbol';
  if (w > 0.55 || h > 0.55 || w < h * 0.45 || h < w * 0.45) throw new CannotEdit('unusual');
  return 'unknown';
}

export async function loadDocument(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    // A truncated file can have a valid header but no usable page tree.
    doc.getPageCount();
    return doc;
  }
  catch (e) {
    if (!hasPdfHeader(bytes)) throw new CannotEdit('notpdf');
    if (/encrypt/i.test(String(e))) throw new CannotEdit('locked');
    throw new CannotEdit('notpdf', 0, 'damaged');
  }
}
const hasPdfHeader = (bytes: Uint8Array) => latin(bytes.subarray(0, 1024)).includes('%PDF-');
export async function readPage(bytes: Uint8Array, js: Api, loaded?: PDFDocument, worker?: InstanceType<Api['PDFWorker']>): Promise<Page> {
  if (!hasPdfHeader(bytes)) throw new CannotEdit('notpdf');
  try { return await read(bytes, js, loaded ?? await loadDocument(bytes), worker); } catch (e) { if (e instanceof CannotEdit) throw e; console.warn('This PDF could not be read', e); throw new CannotEdit('unusual'); }
}
async function read(bytes: Uint8Array, js: Api, doc: PDFDocument, worker?: InstanceType<Api['PDFWorker']>): Promise<Page> {
  try { doc.getPageCount(); }
  catch (e) { throw new CannotEdit(/encrypt/i.test(String(e)) ? 'locked' : 'notpdf'); }
  if (doc.getPageCount() !== 1) throw new CannotEdit('pages', doc.getPageCount());
  const page = doc.getPage(0);
  if (page.getRotation().angle % 360) throw new CannotEdit('unusual');
  const { src } = contents(doc, page), ops = parse(src);

  const task = js.getDocument({ data: bytes.slice(), verbosity: 0, fontExtraProperties: true, worker });
  const fonts = new Map<string, FontInfo>(), drawn = new Map<string, JsFont>(), shown: (JsGlyph | number)[][] = [], fontAt: string[] = [];
  const marks = new Map<JsGlyph, ReturnType<typeof type3Mark>>();
  try {
    const p = await (await task.promise).getPage(1), list = await p.getOperatorList(), O = js.OPS;
    let depth = 0, font = ''; const kept: string[] = [];
    for (const [i, fn] of list.fnArray.entries()) {
      const a = list.argsArray[i];
      if (fn === O.paintFormXObjectBegin) depth++; if (fn === O.paintFormXObjectEnd) depth--;
      if (depth) continue;
      if (fn === O.save) kept.push(font); if (fn === O.restore) font = kept.pop() ?? font;
      if (fn === O.setFont) {
        font = a[0];
        if (!fonts.has(font)) {
          // In Firefox the drawing instructions can arrive before the font itself.
          const f = await new Promise<JsFont | null>((resolve, reject) => p.commonObjs.get(font, resolve, reject));
          const name = String(f?.name ?? ''), type3 = !!(f?.isType3Font || f?.type === 'Type3');
          if (f?.vertical) throw new CannotEdit('unusual');
          if (type3) {
            const m = f!.fontMatrix;
            if (!m || !m.every(Number.isFinite) || m[0] <= 0 || m[3] <= 0 || m[1] || m[2]) throw new CannotEdit('unusual');
            drawn.set(font, f!);
          }
          fonts.set(font, { name, base: name.replace(/^[A-Z]{6}\+/, ''), wide: !!f?.composite, csc: /csc|smallcaps/i.test(name), icon: type3 || /awesome|icon/i.test(name), symbol: type3 || /awesome|symbol|wingding|dingbat|icon|cmsy|cmmi|msam|marvosym/i.test(name), type3Scale: type3 ? f!.fontMatrix![0] : undefined });
        }
      }
      if (fn === O.showText) {
        const glyphs = (a[0] as (JsGlyph | number | null)[]).filter(x => x !== null);
        const type3 = drawn.get(font);
        if (type3) for (const g of glyphs) if (typeof g !== 'number') marks.set(g, type3Mark(g, type3, O.setCharWidthAndBounds));
        shown.push(glyphs); fontAt.push(font);
      }
    }
  } finally { void task.destroy(); }
  if (!shown.some(s => s.length)) throw new CannotEdit('scan');

  const glyphWidth = (g: JsGlyph, font: FontInfo) => font.type3Scale ? g.width * font.type3Scale : g.width / 1000;
  const adv = (g: JsGlyph, st: State, font: FontInfo) => (glyphWidth(g, font) * st.size + st.tc + (!font.wide && g.originalCharCode === 32 ? st.tw : 0)) * st.tz;
  const { shows, paths, images, open } = walk(ops, src, (n, st) => {
    if (!shown[n]) throw new CannotEdit('unusual');
    const font = fonts.get(fontAt[n])!;
    return shown[n].reduce((s: number, g) => s + (typeof g === 'number' ? -g / 1000 * st.size * st.tz : adv(g, st, font)), 0);
  });
  if (shows.length !== shown.length) throw new CannotEdit('unusual');

  // Links on the page
  const links: Link[] = [], annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
  for (let i = 0; annots && i < annots.size(); i++) {
    const ref = annots.get(i), dict = annots.lookup(i);
    if (!(dict instanceof PDFDict) || !(ref instanceof PDFRef)) continue;
    const uri = dict.lookupMaybe(PDFName.of('A'), PDFDict)?.lookup(PDFName.of('URI')), r = dict.lookupMaybe(PDFName.of('Rect'), PDFArray)?.asRectangle();
    if (r && (uri instanceof PDFString || uri instanceof PDFHexString)) links.push({ ref, dict, url: uri.decodeText(), rect: [r.x, r.y, r.x + r.width, r.y + r.height], words: '' });
  }

  // Every letter with its place on the page
  const drawnDots = new Map<Glyph, 'bullet' | 'unknown'>();
  const glyphs = shows.map((s, n) => {
    const info = fonts.get(fontAt[n])!, m = mul(s.tm, s.st.ctm); let x = 0, k = 0; const out: Glyph[] = [];
    for (const g of shown[n]) {
      if (typeof g === 'number') { x -= g / 1000 * s.st.size * s.st.tz; k++; continue; }
      const a = adv(g, s.st, info), [gx, gy] = at(m, x, s.st.rise), [ex] = at(m, x + glyphWidth(g, info) * s.st.size * s.st.tz, s.st.rise);
      let u = (g.unicode ?? '').normalize('NFKC').replace(/\u00ad/g, '-').replace(/[\0-\x1f]/g, '').replace(/[\u00a0\u2000-\u200a]/g, ' ');
      if (g.unicode === '\u00b7' || g.unicode === '\u2022') u = g.unicode;
      const mark = marks.get(g);
      const glyph = { code: g.originalCharCode, u: mark === 'bullet' ? '•' : u, w: g.width, x: gx, x1: ex, y: gy, em: Math.abs(s.st.size * m[3]), show: n, k: k++, st: s.st, tm: s.tm, font: fontAt[n], link: -1 };
      if (mark === 'bullet' || mark === 'unknown') drawnDots.set(glyph, mark);
      out.push(glyph);
      x += a;
    }
    return out;
  });
  const flat = glyphs.flat().filter(g => { const m = mul(g.tm, g.st.ctm); return Math.abs(m[1]) < 1e-3 && Math.abs(m[2]) < 1e-3 && m[0] > 0 && m[3] > 0 && (g.em > 3 || drawnDots.has(g)) && g.st.tr !== 3; });
  const ink = flat.filter(g => g.u.trim() && !drawnDots.has(g));
  if (ink.length < 40) throw new CannotEdit('scan');
  if (ink.filter(g => g.u === '\ufffd' || (isLock(g.u) && !fonts.get(g.font)!.symbol)).length > ink.length * 0.1) throw new CannotEdit('unusual');
  for (const g of ink) g.link = links.findIndex(l => g.x + g.x1 > 2 * l.rect[0] && g.x + g.x1 < 2 * l.rect[2] && g.y + g.em * 0.25 > l.rect[1] && g.y + g.em * 0.25 < l.rect[3]);

  // Lines of text, then pieces of a line that sit apart (a title on the left, a date on the right)
  const lines: Glyph[][] = [];
  for (const g of [...ink].sort((a, b) => b.y - a.y || a.x - b.x)) { const l = lines.at(-1); if (l && l[0].y - g.y < Math.max(l[0].em, g.em) * 0.2) l.push(g); else lines.push([g]); }
  const attached = new Set<Glyph>(), dottedRows = new Set<Glyph[]>();
  for (const [dot, mark] of drawnDots) {
    if (!flat.includes(dot)) continue;
    let row: Glyph[] | undefined, distance = Infinity;
    for (const line of lines) {
      if (dottedRows.has(line)) continue;
      const left = line.reduce((a, b) => a.x < b.x ? a : b), dy = Math.abs(left.y - dot.y), gap = left.x - dot.x1;
      if (fonts.get(left.font)!.type3Scale || dy > 0.6 * left.em || dy >= distance || dot.x >= left.x || gap < -0.1 * left.em || gap >= 3.5 * left.em) continue;
      row = line; distance = dy;
    }
    if (row) { dot.u = '•'; row.push(dot); ink.push(dot); attached.add(dot); dottedRows.add(row); }
    else if (mark === 'unknown') throw new CannotEdit('unusual');
    else if (dot.u) {
      const sameLine = lines.find(l => Math.abs(l[0].y - dot.y) < 0.2 * l[0].em);
      if (sameLine) sameLine.push(dot); else lines.push([dot]);
      ink.push(dot);
    }
  }
  if (drawnDots.size) lines.sort((a, b) => b[0].y - a[0].y);
  const x = ink.map(g => g.x), x1 = ink.map(g => g.x1).sort((a, b) => b - a), L = Math.min(...x), R = x1[0];
  interface Piece extends Row { x0: number; x1: number; bullet: Glyph[]; dot: Path | null; line: number; n: number; of: number }
  const spaces = new Set(flat.filter(g => !g.u.trim()).map(g => `${g.y.toFixed(1)}`)), pieces: Piece[] = [];
  const hasSpace = (a: Glyph, b: Glyph) => spaces.has(a.y.toFixed(1)) && flat.some(g => !g.u.trim() && Math.abs(g.y - a.y) < 1 && g.x >= a.x1 - a.em * 0.1 && g.x1 <= b.x + a.em * 0.1 && g.x1 - g.x > a.em * 0.05);
  const wordBreak = (a: Glyph, b: Glyph) => b.x - a.x1 - a.st.tc * a.st.tz > TIGHT * Math.min(a.em, b.em) || hasSpace(a, b);
  const linkBreak = (a: Glyph, b: Glyph) => a.link >= 0 && b.link >= 0 && a.link !== b.link && a.show !== b.show;
  const phrase = (gl: Glyph[]) => gl.map((g, i) => (i > 0 && wordBreak(gl[i - 1], g) ? ' ' : '') + g.u).join('');
  const dots = paths.filter(p => p.painted && p.x1 - p.x0 < 7 && p.y1 - p.y0 < 7 && p.x1 - p.x0 > 1 && Math.abs((p.x1 - p.x0) - (p.y1 - p.y0)) < 1);
  lines.forEach((l, line) => {
    l.sort((a, b) => a.x - b.x);
    const groups: Glyph[][] = [[]];
    const combined = l.length < 85 && /[\/&|]|and/i.test(l.map(g => g.u).join('')) && isHeading(phrase(l));
    l.forEach((g, i) => {
      const p = l[i - 1], group = groups.at(-1)!;
      if (p) {
        const gap = g.x - p.x1, em = Math.max(p.em, g.em);
        // A date or section label in its own text command can sit close to the body.
        const label = p.show !== g.show && gap > 0.65 * em && group.length < 85
          && (isDateLabel(group.map(letter => letter.u).join('')) || isHeading(phrase(group)) && !/^[\/&|]$/.test(g.u));
        if (!combined && (gap > 1.7 * em || label)) groups.push([]);
      }
      groups.at(-1)!.push(g);
    });
    // A bullet belongs to the text after it, however wide the gap
    for (let i = 0; i + 1 < groups.length; i++) if (groups[i].length === 1 && DOT.test(groups[i][0].u) && groups[i + 1][0].x - groups[i][0].x1 < 3.5 * groups[i + 1][0].em) { groups[i + 1].unshift(...groups[i]); groups.splice(i, 1); }
    groups.forEach((gl, n) => {
      let bullet: Glyph[] = [];
      const first = gl[0], after = gl[1];
      if (after && (attached.has(first) || after.x - first.x1 > 0.2 * after.em && (DOT.test(first.u) || (n === 0 && fonts.get(first.font)!.symbol && !/[a-z0-9]/i.test(first.u) && gl.length > 6 && !gl.slice(1).some(g => fonts.get(g.font)!.symbol && SIGN.test(g.u)))))) { bullet = [first]; gl = gl.slice(1); }
      const words: Word[] = [];
      gl.forEach((g, i) => {
        const p = gl[i - 1];
        if (!p || wordBreak(p, g)) words.push({ text: '', gl: [], row: 0 });
        else if (linkBreak(p, g)) words.push({ text: '', gl: [], row: 0, linkBreak: true });
        words.at(-1)!.gl.push(g);
      });
      const em = median(gl.map(g => g.em)), y = median(gl.map(g => g.y));
      pieces.push({ y, em, words, gl, x0: gl[0].x, x1: Math.max(...gl.map(g => g.x1)), bullet, dot: bullet.length ? null : dots.find(d => d.x1 < gl[0].x && gl[0].x - d.x1 < 2.5 * em && (d.y0 + d.y1) / 2 > y && (d.y0 + d.y1) / 2 < y + em * 0.7) ?? null, line, n, of: groups.length });
    });
  });

  // Underlines belong to the letters above them
  for (const p of paths) if (p.painted && p.count === 1 && p.y1 - p.y0 < 1.6) {
    const row = pieces.find(q => p.y1 < q.y + 0.5 && p.y0 > q.y - q.em * 0.32 && p.x0 > q.x0 - 1.5 && p.x1 < q.x1 + 3 && p.x1 - p.x0 > 2);
    if (row && !(row.of === 1 && p.x1 - p.x0 > (R - L) * 0.6)) for (const g of row.gl) if ((g.x + g.x1) / 2 > p.x0 && (g.x + g.x1) / 2 < p.x1) g.line = p;
  }

  const pieceText = (p: Piece) => p.words.map(w => w.gl.map(g => g.u).join('')).join(' ');
  const textAt = new Map(pieces.map(p => [p, pieceText(p)]));
  const width = R - L;
  const bodySize = median(pieces.filter(p => !isHeading(textAt.get(p)!)).flatMap(p => p.gl.map(g => g.em)));
  const lineY = lines.map(row => median(row.map(g => g.y)));
  const lineStep = median(lineY.slice(1).map((y, i) => lineY[i] - y));
  const markedHeading = (p: Piece) => {
    const text = textAt.get(p)!;
    if (!isHeading(text) || p.of !== 1 || p.bullet.length || p.dot || p.gl.some(g => g.link >= 0)) return false;
    const caps = /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);
    const bold = p.gl.filter(g => {
      const name = fonts.get(g.font)!.name;
      return boldFont.test(name) || /[-_][6-9]00(?:[-_]|$)/.test(name);
    }).length > p.gl.length / 2;
    const rule = paths.some(q => q.painted && q.y1 - q.y0 < 2 && q.y1 <= p.y + .5 && q.y0 >= p.y - .6 * p.em
      && q.x0 <= p.x0 + 2 && q.x1 >= p.x1 - 2 && q.x1 - q.x0 >= p.em);
    const spaced = p.line > 0 && lineY[p.line - 1] - p.y > 1.15 * lineStep;
    const aligned = p.x0 < L + .45 * p.em || Math.abs((p.x0 + p.x1 - L - R) / 2) < 6;
    const fill = p.gl[0].st.fill;
    const color = p.line > 0 && p.line + 1 < lines.length && p.gl.every(g => g.st.fill === fill)
      && ![lines[p.line - 1], lines[p.line + 1]].some(row => row.some(g => g.st.fill === fill));
    const below = pieces.find(q => q.line === p.line + 1);
    const margin = below && below.x0 > p.x1 + 2 && p.x1 < L + width * .35 && p.y - below.y < 2.25 * p.em;
    return rule || caps || bold || color || margin || p.em > bodySize + .45
      || aligned && (spaced || /^(?:education|experience|projects|skills|summary):?$/i.test(text));
  };
  const heads = new Set(pieces.filter(markedHeading));
  const lineCount = (rows: Piece[]) => new Set(rows.map(row => row.line)).size;
  // Right-aligned dates and places can be long. A title or subtitle followed by text at its own margin is one entry.
  const hasEntryBelow = (p: Piece) => {
    const left = pieces.find(q => q.line === p.line && q.n === 0);
    return !!left && !left.bullet.length && !left.dot && pieces.some(q => q.line > p.line && q.line <= p.line + 2
      && q.of === 1 && q.x0 < left.x0 + 3 * p.em && q.x1 - q.x0 > 65 && !isHeading(textAt.get(q)!));
  };
  const content = pieces.filter(p => {
    const text = textAt.get(p)!;
    const marginLabel = p.n > 0 && p.n === p.of - 1 && R - p.x1 < 0.65 * p.em
      && (p.x1 - p.x0 < width * 0.25 || (p.x0 > L + width * 0.6 && hasEntryBelow(p)));
    return !marginLabel && /\p{L}/u.test(text) && !isDateLabel(text) && !/@|(?:www\.|https?:\/\/)/i.test(text);
  });
  const body = content.filter(p => p.x1 - p.x0 > 65 && p.words.length > 1 && !isHeading(textAt.get(p)!));
  // Two named sections can start level with each other, even if neither has six lines at the same indent.
  const sectionPairs = pieces.filter(p => p.n > 0 && isHeading(textAt.get(p)!) && p.x0 > L + width * .24);
  if (sectionPairs.some(right => {
    // “Technical skills” beside “Soft skills” is one section split in two, not two columns.
    const left = pieces.find(p => p.line === right.line && p.x1 + 4 * p.em < right.x0 && isHeading(textAt.get(p)!) && headingKind(textAt.get(p)!) !== headingKind(textAt.get(right)!));
    if (!left) return false;
    const under = body.filter(p => p.y < right.y && p.y > right.y - 15 * right.em);
    return lineCount(under.filter(p => p.x1 + 3 < right.x0)) >= 2 && lineCount(under.filter(p => p.x0 >= right.x0 - 2)) >= 2;
  })) throw new CannotEdit('columns');
  const hasColumns = (start: number, right: Piece[], sidebar = false) => {
    if (lineCount(right) < 6) return false;
    const top = Math.max(...right.map(q => q.y)), bottom = Math.min(...right.map(q => q.y));
    const within = body.filter(q => q.x0 < start - 6 && q.y <= top + q.em && q.y >= bottom - q.em);
    const left = within.filter(q => q.x1 < start - 6);
    return lineCount(left) >= 3 && (!sidebar || within.length - left.length <= 1);
  };
  // Both columns need their own text over the same vertical area.
  if (body.some(p => p.x0 >= L + width * 0.28 && hasColumns(p.x0, body.filter(q => Math.abs(q.x0 - p.x0) < 1.5)))) throw new CannotEdit('columns');
  // A sidebar can consist of single words with changing starts, separated by a clear gutter.
  const aside = content.filter(p => p.x0 >= L + width * 0.55);
  if (aside.some(p => hasColumns(p.x0, aside.filter(q => q.x0 >= p.x0 - 1.5), true))) throw new CannotEdit('columns');

  // Side labels begin at the left edge and the body begins to their right.
  const sideHeads = new Set<Piece>(), headForTail = new Map<Piece, Piece>();
  for (const p of pieces) {
    if (p.n !== 0 || p.of === 1 || p.x0 > L + 2 || p.bullet.length || p.dot) continue;
    const next = pieces.find(q => q.line === p.line && q.n === 1);
    if (!next || next.x0 - p.x0 < 4 * p.em) continue;
    if (/^(?:institution|school|college|university|board|year|score)$/i.test(textAt.get(next)!)) continue;
    const text = textAt.get(p)!;
    if (isHeading(text)) sideHeads.add(p);
    else {
      const tail = pieces.find(q => q.line === p.line + 1 && q.n === 0 && Math.abs(q.x0 - p.x0) < 2
        && p.y - q.y < 1.8 * p.em && q.x1 < next.x0 - 0.5 * p.em);
      if (tail && isHeading(text + ' ' + textAt.get(tail)!)) {
        sideHeads.add(p);
        headForTail.set(tail, p);
      }
    }
  }

  // A narrow left sidebar has its own rows or heading and a body across a clear gutter.
  // Dates and the section labels (including a label's second line) do not count as sidebar content.
  const leftRail = content.filter(p => p.x1 <= L + width * 0.45 && !isHeading(textAt.get(p)!)
    && !sideHeads.has(p) && !headForTail.has(p));
  if (leftRail.some(p => {
    const left = leftRail.filter(q => q.x1 <= p.x1 + 1.5);
    if (lineCount(left) < 5) return false;
    const top = Math.max(...left.map(q => q.y)), bottom = Math.min(...left.map(q => q.y));
    const gutter = p.x1 + 6;
    const across = body.filter(q => q.x1 > gutter && q.y <= top + q.em && q.y >= bottom - q.em);
    const right = across.filter(q => q.x0 > gutter);
    if (lineCount(right) < 3 || across.length - right.length > 1) return false;
    const ownLines = left.filter(q => !right.some(r => q.line === r.line));
    const ownHead = pieces.some(q => q.x1 <= gutter && q.y >= bottom && q.y <= top + 3 * q.em
      && isHeading(textAt.get(q)!) && pieces.some(r => r.line === q.line && r.x0 > gutter && isHeading(textAt.get(r)!)));
    return lineCount(ownLines) >= 2 || ownHead;
  })) throw new CannotEdit('columns');

  // Join the lines of one paragraph
  const blocks: Block[] = [], live: Piece[][] = [];
  for (const p of pieces) {
    const head = headForTail.get(p);
    if (head) { live.find(b => b[0] === head)!.push(p); continue; }
    const prev = live.filter(b => b.at(-1)!.line === p.line - 1).find(b => {
      const a = b.at(-1)!, gap = a.y - p.y, first = p.words[0], used = b.length > 1 ? Math.max(...b.map(q => q.x1)) : a.x1;
      return p.of === 1 && a.n === a.of - 1 && !p.bullet.length && !p.dot && Math.abs(p.x0 - a.x0) < 1.5 && Math.abs(p.em - a.em) < 0.6 && gap < 1.75 * p.em
        && (b.length < 2 || Math.abs(gap - (b.at(-2)!.y - a.y)) < 1.2) && a.x1 + (first.gl.at(-1)!.x1 - first.gl[0].x) + 0.2 * p.em > Math.min(R, Math.max(used, R - 30)) - 2 && !heads.has(p) && !heads.has(a);
    });
    if (prev) prev.push(p); else live.push([p]);
  }
  const mid = (L + R) / 2;
  live.forEach((b, id) => {
    const a = b[0], end = b.at(-1)!, words: Word[] = []; let locks = 0;
    b.forEach((p, row) => p.words.forEach((w, i) => {
      w.row = row; w.text = w.gl.map(g => fonts.get(g.font)!.icon || fonts.get(g.font)!.symbol && !/^[\w@.,:;()/|&+%#'’~-]+$/.test(g.u) || SIGN.test(g.u) || !g.u ? String.fromCharCode(LOCK + locks++) : g.u).join('');
      const last = words.at(-1);
      if (!i && row && last && /[a-z]-$/i.test(last.text) && /^[a-z]/.test(w.text)) {
        const head = /([a-z]*)-$/i.exec(last.text)![1];
        last.soft = PREFIX.test(head) ? -1 : last.gl.length; last.text = last.soft > 0 ? last.text.slice(0, -1) + w.text : last.text + w.text; last.gl = [...last.gl, ...w.gl];
      } else words.push(w);
    }));
    const centred = a.of === 1 && !a.bullet.length && !a.dot && a.x0 > L + 12 && Math.abs((a.x0 + a.x1) / 2 - mid) < 6;
    const right = a.of > 1 && ((a.n === a.of - 1 && a.x1 > R - 12) || (a.n === 0 && isDateLabel(words.map(w => w.text).join(' '))));
    const rowOf = (n: number) => pieces.find(q => q.line === a.line && q.n === n);
    const next = rowOf(a.n + 1), before = rowOf(a.n - 1);
    const text = words.map(w => w.text).join(' '), full = b.slice(0, -1).map(p => p.x1);
    const priorText = words.some(w => w.linkBreak) ? words.map((w, i) => (i && !w.linkBreak ? ' ' : '') + w.text).join('') : undefined;
    blocks.push({
      id, text, priorText, words, rows: b, bullet: a.bullet, dot: a.dot, align: right ? 'right' : centred ? 'center' : 'left', x0: a.x0, x1: Math.max(...b.map(p => p.x1)),
      left: before ? before.x1 + a.em * 0.6 : L, right: next ? next.x0 - a.em * 0.8 : Math.max(b.length > 1 ? Math.max(...full) : 0, b.length > 1 && full.length > 1 ? 0 : R),
      lead: b.length > 1 ? (a.y - end.y) / (b.length - 1) : 0, justify: full.length > 0 && full.every(v => Math.abs(v - (full.length > 1 ? Math.max(...full) : R)) < 1.2), heading: heads.has(a) || sideHeads.has(a), fixed: false,
      links: [...new Set(b.flatMap(p => p.gl.map(g => g.link)))].filter(l => l >= 0),
    });
  });
  const multi = blocks.filter(b => b.rows.length > 1 && b.lead), many = multi.filter(b => b.justify && Math.abs(b.right - R) < 2).length > multi.length / 2 && multi.length > 0;
  const ys = lineY;
  for (const b of blocks) {
    if (!b.lead) { const em = b.rows[0].em, below = b.rows[0].y - (ys[pieces.find(p => p === b.rows[0])!.line + 1] ?? -1e9); b.lead = median(multi.filter(m => Math.abs(m.rows[0].em - em) < 0.6).map(m => m.lead)) || (below < 1.6 * em ? below : 1.2 * em); }
    b.justify = b.align === 'left' && (b.rows.length > 1 ? b.justify : many);
  }
  // A page number or date at the very bottom stays where it is
  const v = page.getCropBox(), view: Page['view'] = [v.x, v.y, v.x + v.width, v.y + v.height];
  let cut = ys.length; while (cut > 1 && ys[cut - 1] < view[1] + 45 && ys[cut - 2] - ys[cut - 1] > 26) cut--;
  for (const b of blocks) b.fixed = (b.rows[0] as Piece).line >= cut;
  const lowest = ys[cut - 1], floor = cut < ys.length ? ys[cut] + 14 : Math.min(lowest, view[1] + Math.max(24, Math.min(40, view[3] - ys[0])));
  for (const l of links) l.words = ink.filter(g => links[g.link] === l && !fonts.get(g.font)!.icon && !SIGN.test(g.u)).map(g => g.u).join('');
  return { bytes, src, ops, shows, glyphs, paths, images, open, fonts, blocks, links, view, lowest, floor: Math.min(floor, lowest) };
}
