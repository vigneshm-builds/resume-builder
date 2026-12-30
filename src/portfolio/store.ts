import { storageFailure, type StorageFailure } from '../data/storage';
import { readPortfolio, type Portfolio } from './model';

// Pictures are too big for localStorage, so portfolios have a small database of their own
const memory = new Map<string, Portfolio>(), errors = new Map<string, StorageFailure>();
let opening: Promise<IDBDatabase> | undefined;
const open = () => opening ??= new Promise<IDBDatabase>((done, fail) => {
  const q = indexedDB.open('portfolios', 1);
  q.onupgradeneeded = () => { q.result.createObjectStore('portfolios', { keyPath: 'id' }); };
  q.onsuccess = () => done(q.result); q.onerror = () => fail(q.error);
}).catch(e => { opening = undefined; throw e; });
const run = async <T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await open();
  return new Promise((done, fail) => {
    const t = db.transaction('portfolios', mode), q = ask(t.objectStore('portfolios'));
    t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => fail(t.error ?? q.error);
  });
};

export const portfolios = {
  async insert(p: Portfolio) { if (memory.has(p.id)) throw Error(); await run('readwrite', s => s.add(p)); },
  async list(strict = false): Promise<Portfolio[]> {
    const saved = await run('readonly', s => s.getAll()).catch(error => { if (strict) throw error; return []; }), all = new Map<string, Portfolio>();
    for (const x of saved) { const p = readPortfolio(x); if (p) all.set(p.id, p); }
    for (const [id, p] of memory) all.set(id, p);
    return [...all.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async get(id: string): Promise<Portfolio | null> {
    return memory.get(id) ?? readPortfolio(await run('readonly', s => s.get(id)).catch(() => null));
  },
  /** False when the browser refused, and the portfolio is only kept until the tab closes */
  async save(p: Portfolio): Promise<boolean> {
    memory.set(p.id, p);
    try {
      await run('readwrite', s => s.put(p));
      if (memory.get(p.id) === p) memory.delete(p.id);
      errors.delete(p.id);
      return true;
    } catch (e) { errors.set(p.id, storageFailure(e)); return false; }
  },
  failure: (id: string) => errors.get(id),
  unsaved: (id: string) => memory.has(id),
  async remove(id: string) { memory.delete(id); errors.delete(id); await run('readwrite', s => s.delete(id)).catch(() => undefined); },
};

/** Something to say once, when the editor opens */
export const greeting = { text: '' };
