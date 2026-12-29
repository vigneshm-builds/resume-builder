import type { CodeFile, Place } from './project';

/** One part of the page as a visitor sees it, with its words from top to bottom */
export interface PagePart { title: string; words: string[] }
/** Some words of the code. `nth` tells equal words on the page apart. */
export interface Row extends Place { nth?: number; /** the same words elsewhere in the code, not seen on the page */ twins?: Place[] }
export interface Group { id: string; title: string; rows: Row[]; kind: 'part' | 'unseen' | 'file' }

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const plain = (path: string) => /\.md$/i.test(path);

/** Puts the words of the code in the order of the page. Every place appears once. */
export function arrange(files: CodeFile[], page: PagePart[], first = ''): Group[] {
  const mine = files.filter(f => !f.other && !plain(f.path)).sort((a, b) => Number(b.path === first) - Number(a.path === first));
  // A finished build shows the words as they were, and a page built here shows them as they are
  const byWords = new Map<string, Place[]>();
  for (const f of mine) f.spots.forEach((s, index) => {
    if (s.main) for (const words of new Set([flat(f.was[index]), flat(s.value)])) if (words) byWords.set(words, [...byWords.get(words) ?? [], { path: f.path, index }]);
  });
  // The name on the browser tab is often the same as the heading, and the heading is what people see
  const unseen = new Set(mine.flatMap(f => f.spots.flatMap((s, index) => ((s.kind === 'html' && (s.name === 'title' || s.name === 'content')) || s.role === 'label' ? [`${f.path}\n${index}`] : []))));
  for (const places of byWords.values()) places.sort((a, b) => Number(unseen.has(`${a.path}\n${a.index}`)) - Number(unseen.has(`${b.path}\n${b.index}`)));
  const total = new Map([...byWords].map(([w, places]) => [w, places.length])), seen = new Map<string, number>(), used = new Set<string>(), last = new Map<string, Row>();
  const free = (words: string) => (byWords.get(words) ?? []).filter(p => !used.has(`${p.path}\n${p.index}`));
  const parts = page.map((part, i): Group => ({
    id: `part-${i}`, title: part.title, kind: 'part',
    rows: part.words.flatMap(raw => {
      const words = flat(raw), nth = seen.get(words) ?? 0; seen.set(words, nth + 1);
      const place = free(words)[0]; if (!place) return [];
      used.add(`${place.path}\n${place.index}`);
      const row: Row = total.get(words)! > 1 ? { ...place, nth } : place;
      last.set(words, row);
      return [row];
    }),
  })).filter(g => g.rows.length);
  for (const [words, row] of last) { const twins = free(words); if (twins.length) row.twins = twins; }
  const rest = (f: CodeFile) => f.spots.map((_, index) => ({ path: f.path, index })).filter(p => !used.has(`${p.path}\n${p.index}`));
  const files_ = (list: CodeFile[], kind: Group['kind']) => list.map((f): Group => ({ id: f.path, title: f.path, kind, rows: rest(f) })).filter(g => g.rows.length);
  const own = files.filter(f => !f.other && !plain(f.path)), others = files.filter(f => f.other || plain(f.path));
  // With no page to follow, the files themselves are the parts
  return parts.length ? [...parts, ...files_(own, 'unseen'), ...files_(others, 'file')] : [...files_(own, 'part'), ...files_(others, own.length ? 'file' : 'part')];
}
