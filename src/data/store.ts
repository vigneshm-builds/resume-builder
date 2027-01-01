import { newEducation, newResume, newWork, uid, type Resume } from './model';
import { currentTemplateId } from '../engine/templates';
import { storageFailure, type StorageFailure } from './storage';

const PREFIX = 'resume:';
const memory = new Map<string, Resume>();
const errors = new Map<string, StorageFailure>();
const words = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
/** Keeps only the values whose type matches the empty version */
const fit = <T extends object>(empty: T, v: unknown): T => ({ ...empty, ...Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => !(k in empty) || typeof x === typeof empty[k as keyof T])) });

/** Fill in anything missing, so an older or damaged save still opens */
function read(raw: string | null): Resume | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw), n = newResume();
    if (!d || typeof d !== 'object' || typeof d.id !== 'string') return null;
    const list = <T>(k: keyof Resume, one: (v: unknown) => T) => (Array.isArray(d[k]) ? d[k].map(one) : []);
    const work = (v: unknown) => { const w = fit(newWork(), v); return { ...w, bullets: words(w.bullets) }; };
    return {
      ...n, ...d, updatedAt: Number(d.updatedAt) || 0, objective: typeof d.objective === 'string' ? d.objective : '', order: Array.isArray(d.order) ? d.order : null, basics: fit(n.basics, d.basics),
      template: currentTemplateId(typeof d.template === 'string' ? d.template : n.template),
      education: list('education', v => {
        const e = fit(newEducation(), v);
        if (e.bullets !== undefined) e.bullets = words(e.bullets);
        return e;
      }), experience: list('experience', work), projects: list('projects', work),
      skills: list('skills', v => { const g = fit({ id: uid(), label: '', items: [] as string[] }, v); return { ...g, items: words(g.items) }; }),
      achievements: words(d.achievements), certifications: words(d.certifications), positions: words(d.positions),
    };
  } catch { return null; }
}

export const store = {
  parse: read,
  key: (id: string) => PREFIX + id,
  list(strict = false): Resume[] {
    let saved: Resume[] = [];
    try {
      saved = Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => read(localStorage.getItem(k))).filter(r => r !== null);
    } catch (error) { if (strict) throw error; }
    return [...new Map([...saved, ...memory.values()].map(r => [r.id, r])).values()].sort((a, b) => b.updatedAt - a.updatedAt);
  },
  get(id: string) {
    const latest = memory.get(id);
    if (latest) return latest;
    let saved: Resume | null = null;
    try { saved = read(localStorage.getItem(PREFIX + id)); } catch { /* The browser may block storage. */ }
    if (saved) return saved;
    try {
      const draft = read(sessionStorage.getItem('draft'));
      if (draft?.id !== id) return null;
      store.save(draft);
      return draft;
    }
    catch { return null; }
  },
  stage(r: Resume) { memory.set(r.id, r); },
  unsaved: (id?: string) => id === undefined ? memory.size > 0 : memory.has(id),
  failure: (id: string) => errors.get(id),
  /** False when the browser refuses, for example in some private windows or when storage is full */
  save(r: Resume): boolean {
    memory.set(r.id, r);
    try {
      localStorage.setItem(PREFIX + r.id, JSON.stringify(r));
      memory.delete(r.id);
      errors.delete(r.id);
      return true;
    } catch (e) {
      errors.set(r.id, storageFailure(e));
      return false;
    }
  },
  flush(id?: string) {
    for (const draft of [...memory.values()]) if (id === undefined || id === draft.id) store.save(draft);
    return !store.unsaved(id);
  },
  remove(id: string) {
    memory.delete(id);
    errors.delete(id);
    try { localStorage.removeItem(PREFIX + id); } catch { /* The browser may block storage. */ }
  },
};
/** Ask the browser not to clear saved resumes when space runs low */
export const keepStorage = () => { navigator.storage?.persist?.().catch(() => {}); };
