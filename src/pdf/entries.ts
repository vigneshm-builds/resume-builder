import { isDateLabel, type Block, type Page } from './read';
import { boldFont, headingKind, type HeadingKind } from './headings';

/** A project, internship or degree: its title rows and the bullets under it */
export interface Entry { id: number; rows: Block[][]; /** the block that ends it */ last: Block }
export type Kind = 'work' | 'project' | 'education' | 'other';
export interface Section { head: Block | null; kind: Kind; category: HeadingKind; rows: Block[][]; entries: Entry[] }
/** Written by the student, drawn with the look of the entry it copies */
export interface NewEntry {
  id: string; after: number; like: number; texts: Record<number, string>; bullets: string[];
  /** a new section also copies a heading */ head?: { like: number; text: string };
  /** the new section it belongs to */ within?: string;
  /** the entry it takes the place of */ instead?: number;
}

export const isDot = (b?: Block) => !!b && (b.bullet.length > 0 || !!b.dot);
const entryKind = (category: HeadingKind): Kind => category === 'work' || category === 'project' || category === 'education' ? category : 'other';
const top = (r: Block[]) => r[0].rows[0].y;
/** Rows that begin an entry look alike: same place, weight, size and colour. Not the font itself, because a word may be in a spare one */
export const entryTitle = (row: Block[]) => row.length > 1 && isDateLabel(row[0].text) ? row[1] : row[0];
const sign = (p: Page, r: Block[]) => {
  const b = entryTitle(r), g = b.words[0].gl[0], name = p.fonts.get(g.font)!.name;
  return `${isDot(b)} ${Math.round(b.x0)} ${boldFont.test(name)} ${/ital|obli|cmti|sfti|cmsl/i.test(name)} ${g.em.toFixed(1)} ${g.st.fill}`;
};

export function sections(p: Page): Section[] {
  const out: Section[] = [{ head: null, kind: 'other', category: 'other', rows: [], entries: [] }];
  for (const b of p.blocks) {
    if (b.heading) {
      const category = headingKind(b.text) ?? 'other';
      out.push({ head: b, kind: entryKind(category), category, rows: [], entries: [] });
      continue;
    }
    const s = out.at(-1)!, last = s.rows.at(-1);
    if (last && Math.abs(top(last) - b.rows[0].y) < 2) last.push(b); else s.rows.push([b]);
  }
  for (const s of out) {
    if (!s.head) continue;
    const rows = s.rows.filter(r => !r[0].fixed); if (!rows.length) continue;
    const first = sign(p, rows[0]);
    for (const r of rows) {
      const e = s.entries.at(-1);
      if (!e || sign(p, r) === first) s.entries.push({ id: r[0].id, rows: [r], last: r[0] }); else { e.rows.push(r); e.last = r[0]; }
    }
  }
  return out.filter(s => s.head || s.rows.length);
}

export const subs = (e: Entry) => e.rows.slice(1).filter(r => isDot(r[0]));
export const titles = (e: Entry) => e.rows.filter((r, i) => !i || !isDot(r[0]));
/** Has a title of its own, not only one line in a list */
export const whole = (e: Entry) => e.rows.length > 1 || (e.rows[0].length > 1 && !isDot(e.rows[0][0]));
const rich = (e: Entry) => (subs(e).length ? 10 : 0) + titles(e).flat().length;

/** The fullest entry of a section, which shows every part a new one can have */
export const model = (list: Entry[]) => list.filter(whole).reduce<Entry | null>((a, e) => (!a || rich(e) >= rich(a) ? e : a), null);
/** What a new section copies: work and projects first, then anything with a title */
export function modelFor(all: Section[], kind: Kind) {
  for (const k of [kind, 'work', 'project', 'other', 'education'] as Kind[]) { const m = model(all.filter(s => s.kind === k).flatMap(s => s.entries)); if (m) return m; }
  return null;
}
export const findEntry = (all: Section[], id: number) => all.flatMap(s => s.entries).find(e => e.id === id) ?? null;

export interface Part { key: string; block: Block; text: string }
/** A row of a new entry and its distance from the last line of the row above */
export interface PartRow { parts: Part[]; gap: number }

/** Replacements first, then new entries of the old section, then each new section with its entries */
export const inOrder = (list: NewEntry[]) => {
  const free = list.filter(n => !n.head && !n.within);
  return [...free.filter(n => n.instead !== undefined), ...free.filter(n => n.instead === undefined), ...list.filter(n => n.head).flatMap(h => [h, ...list.filter(n => n.within === h.id)])];
};

const dist = (a: Block[], b: Block[]) => Math.max(2, Math.min(...a.map(x => x.rows.at(-1)!.y)) - top(b));
const median = (n: number[]) => [...n].sort((a, b) => a - b)[n.length >> 1];

/** Lay out a new entry as rows, each copied from a row that is already in the file */
export function plan(p: Page, all: Section[], n: NewEntry): PartRow[] {
  const e = findEntry(all, n.like); if (!e) return [];
  const home = all.find(s => s.entries.includes(e))!, out: PartRow[] = [];
  const between = (s: Section) => s.entries.slice(1).flatMap((x, i) => (whole(x) || whole(s.entries[i]) ? [dist([...s.entries[i].rows.at(-1)!], x.rows[0])] : []));
  const own = between(home), any = all.flatMap(between), lead = e.last.lead;
  let gap = own.length ? median(own) : any.length ? median(any) : lead * 1.4;
  const heads = all.filter(s => s.head);
  if (n.head) {
    const h = heads.find(s => s.head!.id === n.head!.like); if (!h) return [];
    const flat = p.blocks.filter(b => !b.fixed), over = (s: Section) => { const i = flat.indexOf(s.head!); return i > 0 ? dist([flat[i - 1]], [s.head!]) : 0; };
    const gaps = heads.slice(1).map(over).filter(g => g > 0);
    out.push({ parts: [{ key: `${n.id}_head`, block: h.head!, text: h.head!.text === h.head!.text.toUpperCase() ? n.head.text.toUpperCase() : n.head.text }], gap: gaps.length ? median(gaps) : over(h) || lead * 2 });
    const first = heads.filter(s => s.rows.length).map(s => dist([s.head!], s.rows[0])); gap = first.length ? median(first) : lead * 1.4;
  }
  // The rows of the title, then the bullets where the copied entry has them
  let prev: Block[] | null = null, bulletsDone = false;
  const add = (parts: Part[], g: number) => { if (parts.length) { out.push({ parts, gap: out.length > (n.head ? 1 : 0) ? g : gap }); } };
  const source = subs(e).length ? e : all.flatMap(s => s.entries).find(x => subs(x).length), run = source ? subs(source) : [];
  const dot = run[0]?.[0] ?? p.blocks.find(isDot);
  const bullets = () => {
    bulletsDone = true; if (!dot) return;
    const i = source ? source.rows.indexOf(run[0]) : -1, start = source && i > 0 ? dist(source.rows[i - 1], run[0]) : dot.lead;
    const steps = all.flatMap(s => s.entries).flatMap(x => subs(x).slice(1).map((r, k) => dist(subs(x)[k], r))).filter(d => d < dot.lead * 1.7), step = steps.length ? median(steps) : dot.lead;
    n.bullets.map((text, at) => ({ text, at })).filter(t => t.text.trim()).forEach(({ text, at }, k) => add([{ key: `${n.id}_b${at}`, block: dot, text }], k ? step : start));
  };
  e.rows.forEach((r, i) => {
    if (i && isDot(r[0])) { if (!bulletsDone) bullets(); prev = r; return; }
    const parts = r.filter(b => n.texts[b.id]?.trim()).map(b => ({ key: `${n.id}_${b.id}`, block: b, text: n.texts[b.id] }));
    add(parts, prev ? dist(prev, r) : lead); prev = r;
  });
  if (!bulletsDone) bullets();
  return out;
}
