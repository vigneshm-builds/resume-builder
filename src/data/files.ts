import type { Was } from '../pdf/match';
import type { Edits } from '../pdf/write';

/** A PDF the student uploaded, with their changes kept apart from the original */
export interface SavedFile { id: string; name: string; bytes: Uint8Array; edits: Edits; was?: Was; updatedAt: number }

// Kept for this visit when the browser does not allow saving
const memory = new Map<string, SavedFile>();
let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open('resume-files', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('files', { keyPath: 'id' });
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
}).catch(e => { opening = null; throw e; }));
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await open()).transaction('files', mode), q = ask(t.objectStore('files'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
}
export const files = {
  async list() { const saved = await run('readonly', s => s.getAll() as IDBRequest<SavedFile[]>).catch(() => []); return [...new Map([...memory.values(), ...saved].map(f => [f.id, f])).values()].sort((a, b) => b.updatedAt - a.updatedAt); },
  async get(id: string) { return (await run('readonly', s => s.get(id) as IDBRequest<SavedFile | undefined>).catch(() => undefined)) ?? memory.get(id) ?? null; },
  /** False when it could only be kept for this visit */
  async save(f: SavedFile) { memory.set(f.id, f); return run('readwrite', s => s.put(f)).then(() => { memory.delete(f.id); return true; }, () => false); },
  /** True when the browser refused to save it */
  unsaved: (id: string) => memory.has(id),
  async remove(id: string) { memory.delete(id); await run('readwrite', s => s.delete(id)).catch(() => undefined); },
};
