import { PDFArray, PDFDocument, PDFName, PDFRef, PDFString, type PDFFont } from 'pdf-lib';
import { at, inv, mul, type Arg, type M, type State } from './content';
import { findEntry, inOrder, plan, sections, type NewEntry } from './entries';
import { contents, isLock, SIGN, type Block, type Glyph, type Page, type Path, type Word } from './read';

/** What the student changed. The original file is never touched: every download is made from it again */
export interface Edits { text: Record<number, string>; gone: number[]; added: { id: string; after: number; text: string }[]; links: Record<number, string>; entries: NewEntry[] }
export const noEdits = (): Edits => ({ text: {}, gone: [], added: [], links: {}, entries: [] });
export interface Box { key: string; x0: number; x1: number; y0: number; y1: number }
export interface Result { bytes: Uint8Array; boxes: Box[]; /** lines past the end of the page */ over: number; /** text wider than its space */ wide: string[]; /** letters taken from a similar font */ borrowed: string[]; missing: string[] }
/** Gives a spare font file for letters the PDF does not have, and adds it to the document */
export type Spare = (doc: PDFDocument, file: string) => Promise<PDFFont>;

interface Look { font: string; size: number; em: number; tm: M; st: State; line?: Path; link: number }
/** One letter ready to draw: x is measured from the start of its word, then of its line */
interface Ink { say: string; hex: string; w: number; x: number; look: Look; res: string; csc?: boolean }
interface Item { text: string; ink: Ink[]; width: number; old: Word | null; oldAt: number }
interface Line { ink: Ink[]; x1: number }

const f = (n: number) => String(+n.toFixed(4)), mat = (m: M) => m.map(n => String(+n.toFixed(5))).join(' ');
const look = (g: Glyph): Look => ({ font: g.font, size: g.st.size, em: g.em, tm: g.tm, st: g.st, line: g.line, link: g.link });

/** The spare font closest to the one in the PDF */
export function spareFor(name: string): string {
  const bold = /bold|black|heavy|semi|demi|medium|cmbx|sfbx|bx\d|-bd|700|600/i.test(name), it = /ital|obli|cmti|sfti|cmsl|-it\b/i.test(name);
  const pick = (r: string, b: string, i = r) => (bold ? b : it ? i : r);
  if (/^(cm|sf(rm|bx|ti|cc)|lm(roman|sans)|ec|rb-academic-serif)/i.test(name)) return pick('cmu-400', 'cmu-700', 'cmu-400i');
  if (/calibri|carlito|^rb-student-sans/i.test(name)) return pick('carlito-400', 'carlito-700');
  if (/source.?sans|open.?sans|lato|noto.?sans|segoe|^rb-study-sans/i.test(name)) return pick('sans3-400', 'sans3-600');
  if (/source.?serif|charter|georgia|merriweather/i.test(name)) return pick('serif4-400', 'serif4-600');
  if (/franklin/i.test(name)) return pick('franklin-400', 'franklin-700');
  if (/times|tinos|serif|roman|garamond|cambria|palat|book|nimbusrom|termes/i.test(name) && !/sans/i.test(name)) return pick('tinos-400', 'tinos-700', 'tinos-400i');
  return pick('arimo-400', 'arimo-700', 'arimo-400i');
}

/** A typed address made safe to store: nothing already encoded is encoded twice */
export function safeLink(typed: string): string {
  const s = typed.trim(), full = /^[a-z][a-z\d+.-]*:/i.test(s) ? s : /^[^\s/]+@[^\s/]+$/.test(s) ? `mailto:${s}` : `https://${s}`;
  return [...new TextEncoder().encode(full)].map(c => (c > 32 && c < 127 && !'()<>"\\'.includes(String.fromCharCode(c)) ? String.fromCharCode(c) : `%${c.toString(16).toUpperCase().padStart(2, '0')}`)).join('');
}

/** Change the address when the words that show it change */
export function followLink(url: string, before: string, after: string): string {
  const bare = (s: string) => s.trim().replace(/^(mailto:|tel:|https?:\/\/)/i, '').replace(/\/$/, ''), a = bare(before), b = bare(after);
  if (!a || !b || a === b) return url;
  const digits = (s: string) => s.replace(/[^\d+]/g, '');
  if (/^tel:/i.test(url)) return digits(a) && digits(b).length > 6 ? `tel:${digits(b)}` : url;
  const i = url.toLowerCase().indexOf(a.toLowerCase().replace(/^www\./, ''));
  return i < 0 || /\s/.test(b) ? url : url.slice(0, i) + b.replace(/^www\./i, '') + url.slice(i + a.replace(/^www\./i, '').length);
}

/** For the tests: rebuild blocks with the same words. `letters` draws every letter again on the old lines, `wrap` also breaks the lines again */
export async function writePage(p: Page, e: Edits, spare: Spare, redraw: number[] = [], how: 'place' | 'letters' | 'wrap' = 'place'): Promise<Result> {
  const idle = !redraw.length && !e.gone.length && !e.added.length && !e.entries.length && !Object.keys(e.links).length && !Object.keys(e.text).length;
  const doc = await PDFDocument.load(p.bytes, { updateMetadata: false }), page = doc.getPage(0);
  const byId = new Map(p.blocks.map(b => [b.id, b])), blank = (t?: string) => t !== undefined && !t.trim(), gone = new Set([...e.gone, ...p.blocks.filter(b => blank(e.text[b.id])).map(b => b.id)]), all = sections(p), wide: string[] = [], borrowed = new Set<string>(), missing = new Set<string>();
  // An entry that is replaced goes as one piece, and the new one starts where it started
  const swaps = new Map<Block, { y: number; ids: Set<number> }>();
  for (const n of e.entries) { const o = n.instead === undefined ? null : findEntry(all, n.instead); if (o) { const ids = new Set(o.rows.flat().map(b => b.id)); ids.forEach(id => gone.add(id)); swaps.set(o.last, { y: o.rows[0][0].rows[0].y, ids }); } }
  const swapped = new Set([...swaps.values()].flatMap(s => [...s.ids]));
  const changed = p.blocks.filter(b => !gone.has(b.id) && (redraw.includes(b.id) || (b.id in e.text && e.text[b.id].replace(/\s+/g, ' ').trim() !== b.text)));

  // ---- Letters: which ones each font in the file can draw, their widths, and the spacing it uses between pairs
  const base = (font: string) => p.fonts.get(font)!, group = (font: string) => base(font).base;
  const chars = new Map<string, Map<string, { g: Glyph }>>(), kerns = new Map<string, number>(), gaps = new Map<string, number[]>();
  for (const row of p.glyphs) row.forEach((g, i) => {
    // Type 3 drawings can only be reused as original marks.
    if (base(g.font).type3Scale) return;
    const m = chars.get(group(g.font)) ?? chars.set(group(g.font), new Map()).get(group(g.font))!;
    if (g.u && !m.has(g.u)) m.set(g.u, { g });
    const n = row[i + 1]; if (n && n.k > g.k) { const k = (n.x - g.x1 - g.st.tc * g.st.tz) / g.em; if (Math.abs(k) < 0.13) kerns.set(`${group(g.font)} ${g.u} ${n.u}`, k); }
  });
  for (const b of p.blocks) b.rows.forEach((r, i) => { if (!b.justify || i === b.rows.length - 1) r.words.forEach((w, k) => { const a = r.words[k - 1]?.gl.at(-1); if (a) { const key = group(a.font), v = (w.gl[0].x - a.x1) / a.em; if (v < 0.6) (gaps.get(key) ?? gaps.set(key, []).get(key)!).push(v); } }); });
  const space = (l: Look) => { const g = chars.get(group(l.font))?.get(' ')?.g, s = gaps.get(group(l.font))?.sort((a, b) => a - b); return (g && g.w > 0 ? g.w / 1000 * l.em * l.st.tz : s?.length ? s[s.length >> 1] * l.em : 0.28 * l.em) + l.st.tc * l.st.tz * (l.em / l.size || 1); };

  const resName = new Map<string, string>(); // our name for a font → its name on the page
  for (const g of p.glyphs.flat()) resName.set(g.font, g.st.font);
  const spares = new Map<string, { font: PDFFont; name: string }>();
  const getSpare = async (file: string) => {
    if (!spares.has(file)) { const font = await spare(doc, file); spares.set(file, { font, name: page.node.newFontDictionary('Spare', font.ref).decodeText() }); }
    return spares.get(file)!;
  };
  const hexOf = (code: number, font: string) => code.toString(16).padStart(base(font).wide ? 4 : 2, '0');
  const same = (g: Glyph, x0: number): Ink => ({ say: base(g.font).icon || SIGN.test(g.u) ? '' : g.u, hex: hexOf(g.code, g.font), w: g.x1 - g.x, x: g.x - x0, look: look(g), res: g.st.font });

  /** Draw a new word with the letters of the file, or all of it in a similar font when one is missing */
  async function draw(text: string, looks: Look[], locks: Map<string, Glyph>): Promise<Ink[]> {
    const plan: { g?: Glyph; look: Look; u: string; lock?: boolean }[] = [];
    let lacking = false;
    for (let i = 0; i < text.length;) {
      const l = looks[i], m = chars.get(group(l.font));
      if (isLock(text[i])) { const g = locks.get(text[i]); if (g) plan.push({ g, look: look(g), u: text[i], lock: true }); i++; continue; }
      const char = String.fromCodePoint(text.codePointAt(i)!);
      const u = [3, 2].map(n => text.slice(i, i + n)).find(s => m?.has(s) && s.length > 1 && [...s].every((_, k) => looks[i + k]?.font === l.font)) ?? char, g = m?.get(u)?.g;
      if (!g) lacking = true;
      plan.push({ g, look: l, u }); i += u.length;
    }
    let x = 0; const out: Ink[] = [];
    for (let i = 0; i < plan.length; i++) {
      const { g, look: l, u, lock } = plan[i], prev = plan[i - 1], scale = l.em / l.size;
      if (g && (!lacking || lock)) {
        if (prev && !lacking && group(prev.look.font) === group(l.font)) x += (kerns.get(`${group(l.font)} ${prev.u} ${u}`) ?? 0) * l.em;
        const type3Scale = base(g.font).type3Scale;
        const w = (type3Scale ? g.w * type3Scale : g.w / 1000) * l.em * l.st.tz;
        // The code belongs to the font copy it was seen in: Word splits one font into several
        out.push({ say: lock ? '' : u, hex: hexOf(g.code, g.font), w, x, look: { ...l, font: g.font }, res: resName.get(g.font)! }); x += w + l.st.tc * l.st.tz * scale;
        continue;
      }
      const name = base(l.font).base, file = spareFor(name), small = base(l.font).csc && u !== u.toUpperCase(), c = base(l.font).csc ? u.toUpperCase() : u;
      let hex = '', s = await getSpare(file);
      // Signs such as ₹ are not in every font, so look further
      for (const f of [file, /cmu|tinos|serif/.test(file) ? 'tinos-400' : 'arimo-400', 'arimo-400', 'carlito-400']) {
        const t = await getSpare(f);
        try { hex = t.font.encodeText(c).asString(); } catch { hex = ''; }
        if (hex && !/^0+$/.test(hex)) { s = t; break; }
        hex = '';
      }
      if (!hex) { missing.add(u); continue; }
      const size = small ? 0.78 : 1, w = s.font.widthOfTextAtSize(c, l.em) * size * l.st.tz;
      out.push({ say: u, hex, w, x, look: small ? { ...l, size: l.size * size } : l, res: s.name }); x += w + l.st.tc * l.st.tz * scale;
    }
    if (lacking) borrowed.add(text.replace(/[\ue000-\uf8ff]/g, ''));
    return out;
  }

  // ---- New lines for a changed or added block
  const layout = new Map<string, { lines: Line[]; block: Block; key: string; extra: boolean; from?: number }>();
  async function build(b: Block, raw: string, key: string, extra: boolean, copy = false) {
    const text = raw.replace(/\s+/g, ' ').trim(), before = extra ? '' : b.text, force = !extra && how !== 'wrap' && redraw.includes(b.id), again = !extra && how === 'wrap' && redraw.includes(b.id);
    const oldLooks: (Look | null)[] = [];
    for (const w of b.words) { if (oldLooks.length) oldLooks.push(null); let n = 0; const total = [...w.gl].map(g => g.u.length || 1); w.gl.forEach((g, i) => { if (w.soft && w.soft > 0 && i === w.soft - 1) return; const len = isLock(w.text[n] ?? '') ? 1 : total[i]; for (let k = 0; k < len; k++) oldLooks.push(look(g)); n += len; }); while (n++ < w.text.length) oldLooks.push(look(w.gl.at(-1)!)); }
    const old = b.text, max = Math.min(old.length, text.length); let a = 0, z = 0;
    if (!extra) { while (a < max && old[a] === text[a]) a++; while (z < max - a && old[old.length - 1 - z] === text[text.length - 1 - z]) z++; }
    // Added lines use the ordinary look of the line they copy, which is the look of its last letter
    const last = b.words.at(-1)!.gl.at(-1)!;
    const plain = look(base(last.font).type3Scale ? b.words.flatMap(w => w.gl).findLast(g => !base(g.font).type3Scale) ?? last : last);
    const near = (i: number) => oldLooks[i] ?? oldLooks[i + 1] ?? oldLooks[i - 1] ?? plain;
    // A changed word takes the look of the word it replaces: first name thin, last name bold
    const counterpart = (i: number) => {
      const nth = text.slice(a, i + 1).split(' ').length - 1, end = old.length - z; let at = a;
      for (let k = 0; k < nth; k++) { const s = old.indexOf(' ', at); if (s < 0 || s + 1 >= end) break; at = s + 1; }
      return Math.min(at, end - 1);
    };
    // A bold label keeps its look up to the colon: "Software:" to "Programming Languages:"
    const mark = (s: string) => { const k = s.indexOf(':'); return k > 0 && k < 60 ? k : -1; }, was = extra ? -1 : mark(old), now = mark(text);
    const label = was > 0 && now > 0 && !!oldLooks[was] && !!near(was + 2) && oldLooks[was]!.font !== near(was + 2).font;
    const middle = (i: number) => { const c = old.length - z > a ? counterpart(i) : Math.max(0, a - 1); return !label ? near(c) : i <= now ? near(Math.min(c, was)) : near(Math.max(c, was + 2)); };
    // A new entry takes each look of the line it copies. "Name | Tools" changes look at the same sign as before
    const copied: Look[] = [];
    if (copy) {
      const clean = (l: Look): Look => ({ ...l, line: undefined, link: -1 }), kind = (l: Look) => l.font + l.st.fill, SIGN_AT = /[|:–—•·(,@-]/;
      const seq = [...old].map((_, i) => (oldLooks[i] && !base(oldLooks[i]!.font).symbol ? oldLooks[i]! : null));
      const cuts: { sign: string; inside: number; look: Look }[] = []; let cur = seq.find(l => l) ?? plain; const firstLook = cur;
      seq.forEach((l, i) => {
        if (!l || kind(l) === kind(cur)) return;
        const near2 = [...old.slice(Math.max(0, i - 2), i + 2)].find(c => SIGN_AT.test(c)) ?? '';
        cuts.push({ sign: near2, inside: !near2 && /\S/.test(old[i - 1]) ? i : -1, look: l }); cur = l;
      });
      // The copied line has a bold label but the new one has none, so all of it is ordinary text
      const bare = cuts[0]?.sign === ':' && !/^[^:]{1,59}:/.test(text);
      let at = 0, now2 = bare ? cuts[0].look : firstLook, k = bare ? cuts.length : 0;
      while (at < text.length) {
        const c = cuts[k];
        if (c && (c.inside === at || (c.sign && text[at] === c.sign))) { const keepSign = c.sign === ':' || c.sign === ','; if (keepSign) copied[at++] = clean(now2); now2 = c.look; k++; if (keepSign) continue; }
        copied[at++] = clean(now2);
      }
    }
    const lookAt = (i: number): Look => { if (copy) return copied[i] ?? copied[0]; const l = extra ? { ...plain, line: undefined, link: -1 } : i < a ? near(i) : i >= text.length - z ? near(old.length - (text.length - i)) : middle(i); return base(l.font).symbol ? { ...plain, line: l.line, link: l.link } : l; };
    const locks = new Map<string, Glyph>();
    for (const w of b.words) { let n = 0; for (const g of w.gl) { if (isLock(w.text[n] ?? '')) { locks.set(w.text[n], g); n++; } else n += g.u.length; } }
    const parts = text ? text.split(' ') : [], olds = extra ? [] : b.words, lim = Math.min(parts.length, olds.length); let head = 0, tail = 0;
    while (head < lim && olds[head].text === parts[head]) head++;
    while (tail < lim - head && olds[olds.length - 1 - tail].text === parts[parts.length - 1 - tail]) tail++;
    const items: Item[] = []; let pos = 0;
    for (let i = 0; i < parts.length; i++) {
      const at0 = i < head ? i : i >= parts.length - tail ? olds.length - (parts.length - i) : -1, w = at0 >= 0 ? olds[at0] : null;
      const keep = w && how === 'place' && !(w.soft && w.soft > 0) && !(w.soft && w.gl.some(g => Math.abs(g.y - w.gl[0].y) > 2));
      const ink = keep ? w.gl.map(g => same(g, w.gl[0].x)) : await draw(parts[i], [...parts[i]].flatMap((c, k) => c.length > 1 ? [lookAt(pos + k), lookAt(pos + k)] : [lookAt(pos + k)]), locks);
      const end = ink.at(-1); items.push({ text: parts[i], ink, width: end ? end.x + end.w : 0, old: w, oldAt: at0 }); pos += parts[i].length + 1;
    }
    const spaced = chars.get(group(plain.font))?.has(' '); // LaTeX files have no space letter and may tighten a line; Word never does
    const lines: Line[] = [], x0 = b.x0, right = b.right, natural = (it: Item, next?: Item) => {
      // Keep the gap the file had, unless that line was stretched to the margin
      const gap = (i: number) => { const u = b.words[i], v = b.words[i + 1]; return !extra && u && v && u.row === v.row && !(b.justify && u.row < b.rows.length - 1) ? v.gl[0].x - u.gl.at(-1)!.x1 : 0; };
      return (it.old ? gap(it.oldAt) : 0) || (next?.old ? gap(next.oldAt - 1) : 0) || space(it.ink.at(-1)?.look ?? plain);
    };
    /** An old line exactly as it was */
    const keepRow = (r: number): Line => ({ ink: b.rows[r].gl.map(g => same(g, 0)), x1: Math.max(...b.rows[r].gl.map(g => g.x1)) });
    const place = (row: Item[], last: boolean): Line => {
      let gap = 0; const need = row.reduce((s, it, i) => s + it.width + (i ? natural(row[i - 1], it) : 0), 0);
      const nat = need - row.reduce((s, it) => s + it.width, 0);
      if (b.justify && (!last || need > right - x0) && row.length > 1 && nat > 0) { const k = (right - x0 - need) / nat; gap = k < 1.6 ? Math.max(k, -0.25) : 0; }
      let x = b.align === 'right' ? b.x1 - need : b.align === 'center' ? (b.rows[0].gl[0].x + Math.max(...b.rows[0].gl.map(g => g.x1))) / 2 - need / 2 : x0;
      const ink: Ink[] = [];
      row.forEach((it, i) => {
        if (i) { const s = natural(row[i - 1], it) * (1 + gap), prev = row[i - 1].ink.at(-1), cs = prev && chars.get(group(prev.look.font))?.get(' ')?.g; if (prev && cs) ink.push({ say: ' ', hex: hexOf(cs.code, cs.font), w: 0, x, look: { ...prev.look, font: cs.font, link: it.ink[0]?.look.link === prev.look.link ? prev.look.link : -1, line: it.ink[0]?.look.line === prev.look.line ? prev.look.line : undefined }, res: resName.get(cs.font)! }); x += s; }
        for (const k of it.ink) ink.push({ ...k, x: k.x + x }); x += it.width;
      });
      return { ink, x1: x };
    };
    let i = 0;
    const firstOf = b.rows.map((_, r) => b.words.findIndex(w => w.row === r));
    if (!extra && !force && !again) while (lines.length + 1 < b.rows.length && firstOf[lines.length + 1] > 0 && firstOf[lines.length + 1] < head && !b.words[firstOf[lines.length + 1] - 1].soft) { i = firstOf[lines.length + 1]; lines.push(keepRow(lines.length)); }
    while (i < items.length) {
      const back = items[i].oldAt, r = back > 0 && i >= parts.length - tail ? firstOf.indexOf(back) : -1;
      if (r > 0 && !force && !again && lines.length) { for (let k = r; k < b.rows.length; k++) lines.push(keepRow(k)); break; }
      const row = [items[i]]; let w = items[i].width; i++;
      while (i < items.length) {
        if (force && items[i].oldAt > 0 && firstOf.includes(items[i].oldAt)) break;
        const add = natural(row.at(-1)!, items[i]) + items[i].width, squeeze = b.justify && !spaced ? 0.15 * row.length * natural(row.at(-1)!) : 0;
        if (!force && b.align !== 'right' && x0 + (b.align === 'center' ? 0 : w + add) > right + 0.5 + squeeze) break;
        if (!force && b.align === 'center' && w + add > (p.view[2] - p.view[0]) - 60) break;
        row.push(items[i++]); w += add;
      }
      if (w > (b.align === 'right' ? b.x1 - b.left : right - x0) + 6 + (b.justify ? 0.2 * row.length * natural(row[0]) : 0) && !force) wide.push(key);
      lines.push(place(row, i >= items.length));
    }
    layout.set(key, { lines, block: b, key, extra });
  }
  for (const b of changed) await build(b, b.id in e.text ? e.text[b.id] : b.text, String(b.id), false);
  for (const n of e.added) { const b = byId.get(n.after); if (b && n.text.trim()) await build(b, n.text, n.id, true); }

  // New entries: dates first, so that a title knows where it has to stop
  const plans = new Map<string, { gap: number; keys: string[] }[]>();
  for (const n of e.entries) {
    const rows = plan(p, all, n), made: { gap: number; keys: string[] }[] = [];
    for (const r of rows) {
      let right = Infinity;
      for (const { key, block, text } of [...r.parts].sort((a, b) => b.block.x0 - a.block.x0)) {
        const alone = r.parts.length === 1 && block.align === 'left', b = { ...block, left: (block.left + block.x1) / 2, right: alone ? Math.max(block.right, ...p.blocks.map(o => (o.fixed ? 0 : o.x1))) : Math.min(block.align === 'left' && right < Infinity ? right : block.right, right) };
        await build(b, text, key, true, true);
        const x = Math.min(...layout.get(key)!.lines.flatMap(l => l.ink.map(k => k.x))); right = x - block.rows[0].em * 0.8;
      }
      made.push({ gap: r.gap, keys: r.parts.map(q => q.key) });
    }
    if (made.length) plans.set(n.id, made);
  }

  // ---- How far everything below moves
  const tops = [...new Set(p.blocks.map(b => b.rows[0].y))].sort((a, b) => b - a), lastY = (b: Block) => b.rows.at(-1)!.y;
  const steps: { y: number; by: number }[] = [];
  const grow = (y: number, by: number) => { const s = steps.find(t => Math.abs(t.y - y) < 1); if (s) s.by = by > 0 ? Math.max(s.by, by) : s.by > 0 ? s.by : Math.max(s.by, by); else if (by) steps.push({ y, by }); };
  const below = (y: number) => tops.find(t => t < y - 2) ?? -Infinity;
  for (const b of p.blocks) {
    const mates = p.blocks.filter(o => Math.abs(o.rows[0].y - b.rows[0].y) < 2);
    if (swapped.has(b.id)) continue;
    if (gone.has(b.id) && mates.every(o => gone.has(o.id) || lastY(o) > lastY(b) + 1)) { const up = Math.min(...p.blocks.map(o => lastY(o) - b.rows[0].y).filter(d => d > 2)), down = lastY(b) - below(lastY(b)); grow(lastY(b), -((b.rows.length - 1) * b.lead + Math.min(up, down, 2 * b.lead))); }
    const n = layout.get(String(b.id)); if (n) grow(lastY(b), (Math.max(1, n.lines.length) - b.rows.length) * b.lead);
  }
  const tails = new Map<Block, string[]>(), extra = new Map<string, number>(); // how far below its neighbour an added line starts
  for (const b of p.blocks) {
    const swap = swaps.get(b), base0 = swap?.y ?? b.rows[0].y, mine = swapped.has(b.id) ? [] : e.added.filter(n => n.after === b.id && layout.has(n.id));
    const fresh = inOrder(e.entries).filter(n => plans.has(n.id) && (n.instead !== undefined ? findEntry(all, n.instead)?.last === b : n.after === b.id));
    if (!mine.length && !fresh.length && !swap) continue;
    // The same distance as between two neighbouring bullets
    const peers = p.blocks.filter(o => (o.bullet.length || o.dot) && Math.abs(o.x0 - b.x0) < 1 && o.id !== b.id).map(o => (o.rows[0].y < b.rows[0].y ? lastY(b) - o.rows[0].y : lastY(o) - b.rows[0].y)).filter(d => d > b.lead * 0.9 && d < b.lead * 1.7);
    const gap = (b.bullet.length || b.dot) && peers.length ? Math.min(...peers) : b.lead;
    const own = layout.get(String(b.id)); let d = gone.has(b.id) ? 0 : (own ? Math.max(1, own.lines.length) : b.rows.length) * b.lead - b.lead + gap;
    tails.set(b, [...mine.map(n => n.id)]);
    for (const n of mine) { extra.set(n.id, d); d += (layout.get(n.id)!.lines.length - 1) * b.lead + gap; }
    let end = d - gap, blankStart = gone.has(b.id) && !mine.length; // `end` is the last line so far, measured down from the start of this block
    for (const n of fresh) for (const r of plans.get(n.id)!) {
      const y = blankStart ? 0 : end + r.gap; blankStart = false;
      for (const k of r.keys) { extra.set(k, y); layout.get(k)!.from = base0; tails.get(b)!.push(k); }
      end = y + Math.max(...r.keys.map(k => (layout.get(k)!.lines.length - 1) * layout.get(k)!.block.lead));
    }
    // Nothing took its place: close the gap as for any deleted line
    const by = blankStart ? -(base0 - lastY(b)) - Math.min(lastY(b) - below(lastY(b)), 2 * b.lead) : end - (base0 - lastY(b)), s = steps.find(t => Math.abs(t.y - lastY(b)) < 1);
    if (s) s.by = by; else steps.push({ y: lastY(b), by });
  }
  const footer = Math.max(-Infinity, ...p.blocks.filter(b => b.fixed).map(b => b.rows[0].y));
  /** The change in height at a point of the old page: negative is down */
  const shift = (y: number) => (y <= footer + 6 || y < p.lowest - 12 ? 0 : -steps.reduce((s, t) => s + (y < t.y - 0.6 ? t.by : 0), 0));
  const moves = steps.length > 0;

  // ---- Drawing
  const underOf = new Map<Path, number>(); for (const b of p.blocks) for (const w of b.rows) for (const g of w.gl) if (g.line) underOf.set(g.line, w.y);
  const inBlock = new Map<Glyph, Block>(), hit = new Set<Glyph>(), lines = new Set<Path>(), dropped = new Set<Path>(), firstOp = new Map<Block, number>(), lastOp = new Map<Block, number>();
  for (const b of p.blocks) for (const g of [...b.bullet, ...b.rows.flatMap(r => r.gl)]) {
    inBlock.set(g, b); const o = p.shows[g.show].op;
    firstOp.set(b, Math.min(firstOp.get(b) ?? Infinity, o)); lastOp.set(b, Math.max(lastOp.get(b) ?? 0, o));
  }
  const redone = new Set(changed), boxes: Box[] = [], under: string[] = [], linkBoxes = new Map<number, number[]>(), addBox = (i: number, x0: number, y0: number, x1: number, y1: number) => { const q = linkBoxes.get(i); linkBoxes.set(i, q ? [Math.min(q[0], x0), Math.min(q[1], y0), Math.max(q[2], x1), Math.max(q[3], y1)] : [x0, y0, x1, y1]); };
  for (const b of p.blocks) if (redone.has(b) || gone.has(b.id)) { for (const g of b.rows.flatMap(r => r.gl)) { hit.add(g); if (g.line) lines.add(g.line); } if (gone.has(b.id)) { b.bullet.forEach(g => hit.add(g)); if (b.dot) dropped.add(b.dot); } }
  // An underline shared with a block that stays is kept
  for (const b of p.blocks) if (!redone.has(b) && !gone.has(b.id)) for (const g of b.rows.flatMap(r => r.gl)) if (g.line) lines.delete(g.line);
  lines.forEach(l => dropped.add(l));

  const state = (st: State) => `${st.fill} /${st.font} ${f(st.size)} Tf ${f(st.tc)} Tc ${f(st.tw)} Tw ${f(st.tz * 100)} Tz ${f(st.rise)} Ts ${st.tr} Tr`;
  /** Letters at exact places, as few commands as possible */
  const letters = (ink: Ink[], y: number, ctm: M) => {
    let out = '', i = 0; const back = inv(ctm);
    while (i < ink.length) {
      const a = ink[i], l = a.look, m = mul(l.tm, l.st.ctm); let pen = a.x, s = '', buf = '', j = i;
      const unit = l.size * l.st.tz * (m[0]) / 1000; // one thousandth of a letter, on the page
      for (; j < ink.length && ink[j].res === a.res && ink[j].look.size === l.size && ink[j].look.st.fill === l.st.fill && ink[j].look.em === l.em && ink[j].look.st.tz === l.st.tz && ink[j].look.st.tr === l.st.tr; j++) {
        const k = ink[j], d = (pen - k.x) / unit;
        if (Math.abs(d) > 0.4) { if (buf) s += `<${buf}>`; buf = ''; s += f(Math.round(d * 100) / 100); pen = k.x; }
        buf += k.hex; pen += widthOf(k) ; 
      }
      const t = mul([m[0], m[1], m[2], m[3], a.x, y], back);
      out += `${l.st.fill} /${a.res} ${f(l.size)} Tf 0 Tc 0 Tw ${f(l.st.tz * 100)} Tz 0 Ts ${l.st.tr} Tr ${mat(t)} Tm [${s}${buf ? `<${buf}>` : ''}]TJ\n`;
      i = j;
    }
    return out;
  };
  // A space is stored with no width, so its real advance has to be looked up
  const spaceW = new Map<string, number>(); for (const g of p.glyphs.flat()) if (!g.u.trim()) spaceW.set(`${g.st.font} ${hexOf(g.code, g.font)}`, g.w / 1000);
  const widthOf = (k: Ink) => { const s = spaceW.get(`${k.res} ${k.hex}`); return s !== undefined && !k.w ? s * k.look.em * k.look.st.tz : k.w; };

  const underlines = (ink: Ink[], y: number) => {
    for (let i = 0; i < ink.length;) {
      const l = ink[i].look, u = l.line; let j = i; if (!u && l.link < 0) { i++; continue; }
      while (j < ink.length && ink[j].look.line === u && ink[j].look.link === l.link) j++;
      const x0 = ink[i].x, end = ink[j - 1], x1 = end.x + end.w;
      if (u) { const g = [...hit].find(h => h.line === u)!; under.push(`${u.fill} ${f(x0)} ${f(y + u.y0 - g.y)} ${f(x1 - x0)} ${f(Math.max(0.35, u.y1 - u.y0))} re f`); }
      if (l.link >= 0) { const r = p.links[l.link].rect; const g = p.blocks.flatMap(b => b.rows).find(r2 => r2.gl.some(h => h.link === l.link)); addBox(l.link, x0 - 1, y + (g ? r[1] - g.y : -2), x1 + 1, y + (g ? Math.min(r[3], g.y + 1.4 * g.em) - g.y : l.em)); }
      i = j;
    }
  };
  let deepest = Infinity;
  const emit = (key: string, ctm: M) => {
    const n = layout.get(key); if (!n) return '';
    const b = n.block, from = n.from ?? b.rows[0].y, first = from + shift(from) - (n.extra ? extra.get(key)! : 0); let out = '';
    n.lines.forEach((l, i) => { const y = !n.extra && l.ink.length && i < b.rows.length ? b.rows[0].y - (b.rows[0].y - b.rows[i].y) + shift(b.rows[0].y) : first - i * b.lead; out += letters(l.ink, y, ctm); underlines(l.ink, y); if (!b.fixed) deepest = Math.min(deepest, y); });
    if (n.extra) {
      if (b.bullet.length) out = letters(b.bullet.map(g => same(g, 0)), first + b.bullet[0].y - b.rows[0].y, ctm) + out;
      if (b.dot) { const k = first - b.rows[0].y; let s = ''; for (const i of b.dot.ops) s += pathOp(i, b.dot.ctm, (x, y) => [x, y + k], true); under.push(`${b.dot.fill} ${s} f`); }
    }
    if (n.extra && b.heading) for (const q of p.paths) {
      // The line that belongs to a heading, under it or beside it
      const next = p.blocks.find(o => o.rows[0].y < b.rows[0].y - 2)?.rows[0].y ?? -Infinity, em = b.rows[0].em, y = (q.y0 + q.y1) / 2;
      if (!q.painted || q.x1 - q.x0 < 60 || q.y1 - q.y0 > 3 || y > b.rows[0].y + em * 0.6 || y < b.rows[0].y - em * 1.3 || y < next + em * 0.5) continue;
      const beside = q.x0 > b.x1 - 1, x0 = beside ? n.lines[0].x1 + (q.x0 - b.x1) : q.x0, h = Math.max(q.y1 - q.y0, q.lw, 0.3);
      if (q.x1 > x0) under.push(`${q.fill} ${f(x0)} ${f(first + y - b.rows[0].y - h / 2)} ${f(q.x1 - x0)} ${f(h)} re f`);
    }
    const xs = n.lines.flatMap(l => l.ink.map(k => [k.x, k.x + k.w])).flat(), y1 = first + b.rows[0].em * 0.85;
    boxes.push({ key, x0: Math.min(b.x0, ...xs), x1: Math.max(b.x0 + 20, ...xs), y1, y0: first - Math.max(0, n.lines.length - 1) * b.lead - b.rows[0].em * 0.28 });
    return out;
  };
  /** A path command with every point moved. `flat` writes page coordinates */
  const pathOp = (i: number, ctm: M, to: (x: number, y: number) => [number, number], flat = false) => {
    const { op, args } = p.ops[i], n = args as number[], back = flat ? [1, 0, 0, 1, 0, 0] as M : inv(ctm), q = (x: number, y: number) => at(back, ...to(...at(ctm, x, y)));
    if (op === 'h') return 'h ';
    if (op === 're') { const [a, b] = q(n[0], n[1]), [c, d] = q(n[0] + n[2], n[1] + n[3]); return `${f(a)} ${f(b)} ${f(c - a)} ${f(d - b)} re `; }
    const out: number[] = []; for (let k = 0; k + 1 < n.length; k += 2) out.push(...q(n[k], n[k + 1]));
    return `${out.map(f).join(' ')} ${op} `;
  };

  const showAt = new Map(p.shows.map((s, i) => [s.op, i])), pathAt = new Map<number, Path>(), paints = new Map<number, Path>(), imageAt = new Map(p.images.map(m => [m.op, m]));
  for (const q of p.paths) { q.ops.forEach(o => pathAt.set(o, q)); paints.set(q.paint, q); }
  const starts = new Map<number, Block[]>(), ends = new Map<number, Block[]>(), push = (m: Map<number, Block[]>, k: number, b: Block) => m.set(k, [...(m.get(k) ?? []), b]);
  for (const b of p.blocks) { if (redone.has(b)) push(starts, firstOp.get(b)!, b); if (tails.get(b)?.length) push(ends, lastOp.get(b)!, b); }

  const hexArgs = (arg: Arg): string => (typeof arg === 'number' ? f(arg) : Array.isArray(arg) ? `[${arg.map(hexArgs).join(' ')}]` : 'str' in arg ? `<${[...arg.str].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')}>` : '');
  let out = 'q\n';
  const SKIP = new Set(['Td', 'TD', 'Tm', 'T*', 'TL']);
  p.ops.forEach((o, i) => {
    const raw = p.src.slice(o.s, o.e);
    if (SKIP.has(o.op)) return;
    const n = showAt.get(i);
    if (n !== undefined) {
      const { st, tm } = p.shows[n], gl = p.glyphs[n], own = gl.filter(g => !hit.has(g)); let part = '', dirty = false;
      for (const b of starts.get(i) ?? []) { part += emit(String(b.id), st.ctm); dirty = true; }
      const dys = new Set(gl.map(g => (inBlock.has(g) ? shift(inBlock.get(g)!.rows.reduce((a, r) => Math.abs(r.y - g.y) < Math.abs(a - g.y) ? r.y : a, 1e9)) : shift(g.y)).toFixed(3)));
      if (own.length === gl.length && dys.size < 2) {
        const m = mul(tm, st.ctm), dy = Number([...dys][0] ?? 0), t = dy ? mul([m[0], m[1], m[2], m[3], m[4], m[5] + dy], inv(st.ctm)) : tm, list = o.op === 'TJ' ? o.args[0] : [o.args.at(-1)!];
        part += `${dirty ? state(st) + ' ' : ''}${o.op === '"' ? `${f(st.tw)} Tw ${f(st.tc)} Tc ` : ''}${mat(t)} Tm ${`[${(list as Arg[]).map(hexArgs).join(' ')}]`}TJ\n`;
      } else {
        const by = new Map<number, Glyph[]>(); for (const g of own) if (g.u.trim() || inBlock.has(g)) by.set(g.y + shift(g.y), [...(by.get(g.y + shift(g.y)) ?? []), g]);
        by.forEach((g, y) => { part += letters(g.map(k => same(k, 0)), y, st.ctm); }); dirty = true;
      }
      for (const b of ends.get(i) ?? []) for (const k of tails.get(b)!) { part += emit(k, st.ctm); dirty = true; }
      out += part + (dirty ? state(st) + '\n' : ''); return;
    }
    const path = pathAt.get(i);
    if (path) { if (!dropped.has(path)) out += moves ? pathOp(i, path.ctm, (x, y) => [x, y + shift(underOf.get(path) ?? y)]) + '\n' : raw + '\n'; return; }
    const paint = paints.get(i); if (paint && dropped.has(paint)) return;
    const image = moves && imageAt.get(i);
    if (image) { const dy = shift(Math.min(at(image.ctm, 0, 0)[1], at(image.ctm, 0, 1)[1]) + 1), back = inv(image.ctm); out += dy ? `q 1 0 0 1 ${f(back[2] * dy)} ${f(back[3] * dy)} cm ${raw} Q\n` : raw + '\n'; return; }
    out += (/ActualText/.test(raw) && o.op === 'BDC' && p.glyphs[p.shows.findIndex(s => s.op > i)]?.some(g => hit.has(g)) ? '/Span BMC' : raw) + '\n';
  });
  out += 'Q\n'.repeat(p.open + 1) + (under.length ? `q ${under.join('\n')} Q\n` : '');

  // ---- Links
  for (const [i, l] of p.links.entries()) {
    const b = p.blocks.find(q => q.links.includes(i)), nb = b && layout.get(String(b.id)), q = linkBoxes.get(i);
    if ((b && (gone.has(b.id) || (nb && !q))) || blank(e.links[i])) { const list = page.node.lookup(PDFName.of('Annots'), PDFArray), k = list.asArray().indexOf(l.ref); if (k >= 0) list.remove(k); doc.context.delete(l.ref); continue; }
    let rect: number[] = l.rect, url = e.links[i] ?? l.url;
    if (nb && q) {
      rect = q;
      const say = nb.lines.flatMap(n => n.ink).filter(k => k.look.link === i && k.w > 0), was = l.words;
      const now = say.map(k => k.say).join(''); if (!(i in e.links) && now) url = followLink(url, was, now);
    } else if (moves) { const d = shift(l.rect[1] + 3); rect = [l.rect[0], l.rect[1] + d, l.rect[2], l.rect[3] + d]; }
    const dict = doc.context.lookup(l.ref) as typeof l.dict;
    dict.set(PDFName.of('Rect'), doc.context.obj(rect)); if (moves || nb) dict.delete(PDFName.of('QuadPoints'));
    if (url !== l.url) (dict.lookup(PDFName.of('A')) as typeof l.dict).set(PDFName.of('URI'), PDFString.of(safeLink(url)));
  }

  const { refs } = contents(doc, page), body = Uint8Array.from(out, c => c.charCodeAt(0));
  page.node.set(PDFName.of('Contents'), doc.context.register(doc.context.flateStream(body)));
  refs.forEach((r: PDFRef) => doc.context.delete(r));
  for (const b of p.blocks) if (!redone.has(b) && !gone.has(b.id)) { const d = shift(b.rows[0].y), end = lastY(b); boxes.push({ key: String(b.id), x0: b.x0, x1: b.x1, y1: b.rows[0].y + d + b.rows[0].em * 0.85, y0: end + d - b.rows[0].em * 0.28 }); if (!b.fixed) deepest = Math.min(deepest, end + d); }
  const lead = p.blocks[p.blocks.length >> 1].lead;
  return { bytes: idle ? p.bytes : await doc.save(), boxes, over: deepest < p.floor - 1 ? Math.max(1, Math.round((p.floor - deepest) / lead)) : 0, wide, borrowed: [...borrowed], missing: [...missing] };
}
