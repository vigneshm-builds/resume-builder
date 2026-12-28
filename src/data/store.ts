import { newEducation, newResume, newWork, uid, type Resume } from './model';
import { currentTemplateId } from '../engine/templates';

const PREFIX = 'resume:';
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
      education: list('education', v => fit(newEducation(), v)), experience: list('experience', work), projects: list('projects', work),
      skills: list('skills', v => { const g = fit({ id: uid(), label: '', items: [] as string[] }, v); return { ...g, items: words(g.items) }; }),
      achievements: words(d.achievements), certifications: words(d.certifications), positions: words(d.positions),
    };
  } catch { return null; }
}

export const store = {
  parse: read,
  key: (id: string) => PREFIX + id,
  list(): Resume[] {
    try {
      return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => read(localStorage.getItem(k))).filter(r => r !== null).sort((a, b) => b.updatedAt - a.updatedAt);
    } catch { return []; }
  },
  get(id: string) { try { return read(localStorage.getItem(PREFIX + id)); } catch { return null; } },
  /** False when the browser refuses, for example in some private windows or when storage is full */
  save(r: Resume): boolean {
    try { localStorage.setItem(PREFIX + r.id, JSON.stringify(r)); return true; } catch { return false; }
  },
  remove(id: string) { try { localStorage.removeItem(PREFIX + id); } catch { /* nothing is stored */ } },
};
/** Ask the browser not to clear saved resumes when space runs low */
export const keepStorage = () => { navigator.storage?.persist?.().catch(() => {}); };
