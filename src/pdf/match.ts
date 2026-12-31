import type { NewEntry } from './entries';
import type { Page } from './read';
import type { Edits } from './write';

/** The words each edited line had when it was edited */
export type Was = Record<number, string>;
const uses = (n: NewEntry) => [n.after, n.like, ...Object.keys(n.texts).map(Number), ...(n.head ? [n.head.like] : []), ...(n.instead === undefined ? [] : [n.instead])];
export const touched = (e: Edits) => [...new Set([...Object.keys(e.text).map(Number), ...e.gone, ...e.added.map(a => a.after), ...e.entries.flatMap(uses)])];
export const remember = (p: Page, e: Edits): Was => Object.fromEntries(touched(e).map(id => [id, p.blocks.find(b => b.id === id)?.text ?? '']));

/** Saved edits put back on the right lines, even if a newer version of the app splits the page differently */
export function matchEdits(p: Page, saved: Edits, was: Was): { edits: Edits; lost: number } {
  const e: Edits = { ...saved, entries: saved.entries ?? [] };
  const to = new Map<number, number>();
  for (const id of touched(e)) {
    const sameText = (b: Page['blocks'][number]) => was[id] !== undefined && (b.text === was[id] || b.priorText === was[id]);
    if (p.blocks.some(b => b.id === id && sameText(b))) { to.set(id, id); continue; }
    const same = p.blocks.filter(sameText); if (same.length === 1) to.set(id, same[0].id);
  }
  const lost = touched(e).filter(id => !to.has(id)).length;
  return { lost, edits: {
    text: Object.fromEntries(Object.entries(e.text).filter(([k]) => to.has(+k)).map(([k, v]) => [to.get(+k)!, v])),
    gone: e.gone.filter(k => to.has(k)).map(k => to.get(k)!), added: e.added.filter(a => to.has(a.after)).map(a => ({ ...a, after: to.get(a.after)! })), links: e.links,
    entries: e.entries.filter(n => uses(n).every(k => to.has(k))).map(n => ({ ...n, after: to.get(n.after)!, like: to.get(n.like)!, texts: Object.fromEntries(Object.entries(n.texts).map(([k, v]) => [to.get(+k)!, v])),
      ...(n.head ? { head: { ...n.head, like: to.get(n.head.like)! } } : {}), ...(n.instead === undefined ? {} : { instead: to.get(n.instead)! }) })),
  } };
}
