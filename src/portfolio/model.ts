import { clean, cleanList, formatRange, formatScore, printable, toHref, uid, type Resume, type Work } from '../data/model';
import { DESIGNS, designById } from './designs';

export type SectionKey = 'projects' | 'experience' | 'skills' | 'education' | 'awards';
export const SECTIONS: Record<SectionKey, { name: string; add: string }> = {
  projects: { name: 'Projects', add: 'Add a project' },
  experience: { name: 'Experience', add: 'Add an experience' },
  skills: { name: 'Skills', add: 'Add a skill group' },
  education: { name: 'Education', add: 'Add a course' },
  awards: { name: 'Achievements', add: 'Add an achievement' },
};
export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];

/** One project, job, course, skill group or achievement. Unused parts stay empty. */
export interface Item { id: string; title: string; org: string; when: string; tools: string; link: string; points: string[]; /** a data URL made small enough to keep */ image: string }
export interface Portfolio {
  version: 1; id: string; updatedAt: number;
  /** The resume it was filled from, so it can be filled again */ resume: string;
  /** Fingerprint of the uploaded PDF's original bytes, when the source is a PDF. */
  pdfSource?: string;
  design: string; colours: string;
  name: string; role: string; about: string; photo: string;
  intro?: string; aboutTitle?: string; workLink?: string;
  email: string; phone: string; linkedin: string; github: string; site: string;
  titles: Record<SectionKey, string>; closing: string;
  order: SectionKey[]; hidden: SectionKey[];
  projects: Item[]; experience: Item[]; skills: Item[]; education: Item[]; awards: Item[];
}

export const newItem = (p: Partial<Item> = {}): Item => ({ id: uid(), title: '', org: '', when: '', tools: '', link: '', points: [], image: '', ...p });
export function newPortfolio(): Portfolio {
  return {
    version: 1, id: uid(), updatedAt: Date.now(), resume: '', design: DESIGNS[0].id, colours: DESIGNS[0].colours[0].id,
    name: '', role: '', about: '', photo: '', email: '', phone: '', linkedin: '', github: '', site: '',
    titles: Object.fromEntries(SECTION_KEYS.map(k => [k, SECTIONS[k].name])) as Record<SectionKey, string>, closing: 'Get in touch',
    order: [...SECTION_KEYS], hidden: [], projects: [], experience: [], skills: [], education: [], awards: [],
  };
}

const link = (u: string) => (clean(u) ? toHref(u) : '');
const work = (w: Work) => newItem({ title: clean(w.title), org: clean(w.org), when: formatRange(w.start, w.end), tools: clean(w.tools), link: link(w.link), points: cleanList(w.bullets) });

/** Only what the resume says. The phone number is left out, because a website is public. */
export function fromResume(resume: Resume, into: Portfolio = newPortfolio()): Portfolio {
  const r = printable(resume), b = r.basics;
  return {
    ...into, resume: r.id, updatedAt: Date.now(),
    name: clean(b.name), role: clean(b.role), about: clean(r.objective), email: clean(b.email), linkedin: link(b.linkedin), github: link(b.github), site: link(b.site),
    projects: r.projects.map(work), experience: r.experience.map(work),
    skills: r.skills.map(g => newItem({ title: clean(g.label), points: g.items })),
    education: r.education.map(e => newItem({ title: clean(e.degree), org: [clean(e.school), clean(e.place)].filter(Boolean).join(', '), when: formatRange(e.start, e.end), points: cleanList([formatScore(e.score), ...(e.bullets ?? [])]) })),
    awards: [...r.achievements, ...r.positions, ...r.certifications].map(t => newItem({ title: t })),
  };
}

/** Fill the words again from the resume, but keep the pictures of projects that still have the same name */
export function refill(p: Portfolio, r: Resume): Portfolio {
  const next = fromResume(r, p), old = new Map(p.projects.map(i => [i.title.toLowerCase(), i]));
  return { ...next, phone: p.phone, projects: next.projects.map(i => ({ ...i, image: old.get(i.title.toLowerCase())?.image ?? '' })) };
}

const TEXTS = ['name', 'role', 'about', 'closing', 'email', 'phone', 'linkedin', 'github', 'site'] as const;
const DESIGN_WORDS = ['intro', 'aboutTitle', 'workLink'] as const;
const PARTS = ['title', 'org', 'when', 'tools', 'link'] as const;
const isSection = (s: string): s is SectionKey => Object.hasOwn(SECTIONS, s);
const tidy = (s: string) => s.replace(/[\u200b\u00ad]/g, '').replace(/\s+/g, ' ').trim();

/** Change one piece of text. Paths look like "name", "titles.projects", "projects.<id>.title" or "projects.<id>.points.0". */
export function setText(p: Portfolio, path: string, value: string): Portfolio {
  const v = tidy(value), [a, b, c, d] = path.split('.');
  if (!b && ([...TEXTS, ...DESIGN_WORDS] as readonly string[]).includes(a)) return { ...p, [a]: v };
  if (a === 'titles' && isSection(b)) return { ...p, titles: { ...p.titles, [b]: v || SECTIONS[b].name } };
  if (!isSection(a)) return p;
  return { ...p, [a]: p[a].map(i => {
    if (i.id !== b) return i;
    if (c === 'points') { const points = [...i.points]; points[Number(d)] = v; return { ...i, points: Array.from(points, x => x ?? '') }; }
    return (PARTS as readonly string[]).includes(c) ? { ...i, [c]: v } : i;
  }) };
}
export const getText = (p: Portfolio, path: string): string => {
  const [a, b, c, d] = path.split('.');
  if (a === 'titles') return p.titles[b as SectionKey] ?? '';
  if (!isSection(a)) return String(p[a as 'name'] ?? '');
  const i = p[a].find(x => x.id === b);
  return i ? (c === 'points' ? i.points[Number(d)] ?? '' : i[c as 'title'] ?? '') : '';
};

export const setImage = (p: Portfolio, id: string, image: string): Portfolio =>
  id === 'photo' ? { ...p, photo: image } : { ...p, projects: p.projects.map(i => (i.id === id ? { ...i, image } : i)) };
export const addItem = (p: Portfolio, s: SectionKey): Portfolio => ({ ...p, hidden: p.hidden.filter(h => h !== s), [s]: [...p[s], newItem({ points: s === 'awards' ? [] : [''] })] });
export const addPoint = (p: Portfolio, s: SectionKey, id: string): Portfolio => ({ ...p, [s]: p[s].map(i => (i.id === id ? { ...i, points: [...i.points, ''] } : i)) });
export const removeItem = (p: Portfolio, s: SectionKey, id: string): Portfolio => ({ ...p, [s]: p[s].filter(i => i.id !== id) });
export function shift<T>(list: T[], at: number, by: number): T[] {
  const to = at + by;
  if (at < 0 || to < 0 || to >= list.length) return list;
  const next = [...list]; [next[at], next[to]] = [next[to], next[at]];
  return next;
}
export function changeDesign(p: Portfolio, design: string, colours: string): Portfolio {
  const current = designById(p.design).order ?? SECTION_KEYS;
  const custom = p.order.some((part, index) => part !== current[index]);
  const order = custom ? p.order : [...(designById(design).order ?? SECTION_KEYS)];
  return { ...p, design, colours, order };
}

export const moveItem = (p: Portfolio, s: SectionKey, id: string, by: number): Portfolio => ({ ...p, [s]: shift(p[s], p[s].findIndex(i => i.id === id), by) });

export const itemFilled = (i: Item) => !!(i.title || i.org || i.tools || i.points.some(Boolean));

const word = (v: unknown, or = '') => (typeof v === 'string' ? v : or);
const picture = (v: unknown) => (typeof v === 'string' && /^data:image\/(webp|jpeg|png);base64,[\w+/=]+$/.test(v) ? v : '');
/** Saved data may come from an older version, so every part is checked */
export function readPortfolio(raw: unknown): Portfolio | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>, base = newPortfolio();
  if (o.version !== 1 || typeof o.id !== 'string') return null;
  const items = (v: unknown): Item[] => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object').map(x => newItem({
    id: word(x.id) || uid(), title: word(x.title), org: word(x.org), when: word(x.when), tools: word(x.tools), link: word(x.link),
    points: Array.isArray(x.points) ? x.points.map((t: unknown) => word(t)) : [], image: picture(x.image),
  })) : []);
  const keys = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((k): k is SectionKey => typeof k === 'string' && isSection(k)))] : []);
  const design = designById(word(o.design)), order = keys(o.order);
  const out: Portfolio = { ...base, id: o.id, updatedAt: Number(o.updatedAt) || Date.now(), resume: word(o.resume), pdfSource: word(o.pdfSource) || undefined, design: design.id, colours: (design.colours.find(c => c.id === o.colours) ?? design.colours[0]).id, photo: picture(o.photo), order: [...order, ...SECTION_KEYS.filter(k => !order.includes(k))], hidden: keys(o.hidden) };
  for (const k of TEXTS) out[k] = word(o[k], base[k]);
  for (const k of DESIGN_WORDS) if (typeof o[k] === 'string') out[k] = o[k];
  for (const k of SECTION_KEYS) { out[k] = items(o[k]); out.titles[k] = word((o.titles as Record<string, unknown> | undefined)?.[k]) || SECTIONS[k].name; }
  return out;
}
