export type SectionId = 'objective' | 'education' | 'skills' | 'experience' | 'projects' | 'achievements' | 'certifications' | 'positions';

export interface Education { id: string; degree: string; school: string; place: string; start: string; end: string; score: string; bullets?: string[] }
export interface SkillGroup { id: string; label: string; items: string[] }
/** A project or an internship */
export interface Work { id: string; title: string; org: string; place: string; start: string; end: string; tools: string; link: string; bullets: string[]; kind?: string }

export interface Resume {
  job?: { name: string; advert: string };
  version: 1;
  id: string;
  updatedAt: number;
  step: number;
  branch: string;
  goal: 'campus' | 'online' | 'internship' | '';
  hasInternship: boolean | null;
  template: string;
  /** True once the student picks a template, so we stop suggesting one */
  templateChosen: boolean;
  order: SectionId[] | null;
  basics: { name: string; role: string; phone: string; email: string; linkedin: string; github: string; site: string };
  objective: string;
  education: Education[];
  skills: SkillGroup[];
  experience: Work[];
  projects: Work[];
  achievements: string[];
  certifications: string[];
  positions: string[];
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const newEducation = (): Education => ({ id: uid(), degree: '', school: '', place: '', start: '', end: '', score: '' });
export const newWork = (): Work => ({ id: uid(), title: '', org: '', place: '', start: '', end: '', tools: '', link: '', bullets: [] });

export function newResume(): Resume {
  return {
    version: 1, id: uid(), updatedAt: Date.now(), step: 0, branch: '', goal: '', hasInternship: null,
    template: 'classic', templateChosen: false, order: null,
    basics: { name: '', role: '', phone: '', email: '', linkedin: '', github: '', site: '' },
    objective: '', education: [newEducation(), { ...newEducation(), degree: 'Class XII' }, { ...newEducation(), degree: 'Class X' }], skills: [], experience: [], projects: [],
    achievements: [], certifications: [], positions: [],
  };
}

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{20E3}]/gu;

/** Tidy pasted text: markdown marks, list markers, emoji, odd spaces */
export function clean(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[\u200B-\u200F\u2028-\u202E\u2060\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000\t\r\n]+/g, ' ')
    .replace(/[\u2010\u2011]/g, '-')
    .replace(EMOJI, m => ('©®™'.includes(m) ? m : ''))
    .replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`(.+?)`/g, '$1')
    .replace(/^\s*(?:[-*•●▪◦–]\s+|\d{1,2}[.)]\s+)/, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export const cleanList = (a: string[]) => a.map(clean).filter(Boolean);

/** A bare number becomes a CGPA or a percentage. Anything else stays as typed. */
export const formatScore = (s: string) => {
  const v = clean(s);
  const n = parseFloat(v);
  return /^\d+(\.\d+)?$/.test(v) ? (n <= 10 ? `CGPA: ${v}/10` : `${v}%`) : v;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Dates are stored as "2026", "2026-04" or "present" */
export function formatDate(d: string): string {
  if (d === 'present') return 'Present';
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(d);
  if (!m) return '';
  return m[2] ? `${MONTHS[+m[2] - 1] ?? ''} ${m[1]}`.trim() : m[1];
}
export function formatRange(a: string, b: string): string {
  const x = formatDate(a), y = formatDate(b);
  return x && y && x !== y ? `${x} – ${y}` : y || x;
}

export const showUrl = (u: string) => clean(u).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
export function toHref(u: string): string {
  const v = clean(u).replace(/\s/g, '');
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

const workFilled = (w: Work) => !!(clean(w.title) || clean(w.org) || cleanList(w.bullets).length);
/** Only the content that is printed. This is also what travels inside the PDF. */
export function printable(r: Resume): Resume {
  const { job, ...publicFields } = r;
  return {
    ...publicFields,
    education: r.education.filter(e => clean(e.school) || clean(e.score) || e.end || (clean(e.degree) && !/^Class X(II)?$/.test(clean(e.degree))))
      .map(e => e.bullets ? { ...e, bullets: cleanList(e.bullets) } : e),
    skills: r.skills.map(g => ({ ...g, items: cleanList(g.items) })).filter(g => g.items.length),
    experience: r.hasInternship === false ? [] : r.experience.filter(workFilled).map(w => ({ ...w, bullets: cleanList(w.bullets) })),
    projects: r.projects.filter(workFilled).map(w => ({ ...w, bullets: cleanList(w.bullets) })),
    achievements: cleanList(r.achievements),
    certifications: cleanList(r.certifications),
    positions: cleanList(r.positions),
  };
}
