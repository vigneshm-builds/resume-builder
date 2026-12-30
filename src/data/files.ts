import type { Was } from '../pdf/match';
import type { Edits } from '../pdf/write';
import { storageFailure, type StorageFailure } from './storage';

/** A PDF the student uploaded, with their changes kept apart from the original */
export interface SavedFile { id: string; name: string; bytes: Uint8Array; edits: Edits; was?: Was; updatedAt: number }

// Kept for this visit when the browser does not allow saving
const memory = new Map<string, SavedFile>();
const errors = new Map<string, StorageFailure>();
let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open('resume-files', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('files', { keyPath: 'id' });
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
  q.onblocked = () => no(new DOMException('Another tab is blocking access to browser storage.', 'InvalidStateError'));
}).catch(e => { opening = null; throw e; }));
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await open()).transaction('files', mode), q = ask(t.objectStore('files'));
  return new Promise((ok, no) => {
    t.oncomplete = () => ok(q.result);
    t.onerror = t.onabort = () => no(t.error ?? (q.readyState === 'done' ? q.error : null));
  });
}
export const files = {
  async insert(f: SavedFile) { if (memory.has(f.id)) throw Error(); await run('readwrite', s => s.add(f)); },
  async list(strict = false) { const saved = await run('readonly', s => s.getAll() as IDBRequest<SavedFile[]>).catch(error => { if (strict) throw error; return []; }); return [...new Map([...saved, ...memory.values()].map(f => [f.id, f])).values()].sort((a, b) => b.updatedAt - a.updatedAt); },
  async get(id: string) {
    if (memory.has(id)) return memory.get(id) ?? null;
    const saved = await run('readonly', s => s.get(id) as IDBRequest<SavedFile | undefined>).catch(() => undefined);
    return memory.get(id) ?? saved ?? null;
  },
  stage(f: SavedFile) { memory.set(f.id, f); },
  /** False when it could only be kept for this visit */
  async save(f: SavedFile) {
    const draft = memory.get(f.id) ?? f;
    memory.set(f.id, draft);
    try {
      await run('readwrite', s => s.put(draft));
      if (memory.get(f.id) !== draft) return !memory.has(f.id);
      memory.delete(f.id);
      errors.delete(f.id);
      return true;
    } catch (e) {
      if (memory.get(f.id) === draft) errors.set(f.id, storageFailure(e));
      return false;
    }
  },
  /** True when the browser refused to save it */
  unsaved: (id?: string) => id === undefined ? memory.size > 0 : memory.has(id),
  failure: (id: string) => errors.get(id),
  async flush(id?: string) {
    await Promise.all([...memory.values()].filter(draft => id === undefined || id === draft.id).map(draft => files.save(draft)));
    return !files.unsaved(id);
  },
  async remove(id: string) { memory.delete(id); errors.delete(id); await run('readwrite', s => s.delete(id)).catch(() => undefined); },
};
