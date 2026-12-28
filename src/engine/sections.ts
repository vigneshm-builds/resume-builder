import { clean, formatRange, printable, showUrl, toHref, type Resume, type SectionId } from '../data/model';
import { isTechnical } from '../data/branches';
import type { Style } from './templates';

export interface Side { text: string; href?: string }
export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'pair'; label: string; text: string }
  | { kind: 'entry'; title: string; right: Side; sub: string; subRight: Side; bullets: string[]; /** `sub` in two parts: where, and the rest */ mid: string; rest: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'table'; rows: string[][] };
export interface Section { id: SectionId; title: string; blocks: Block[] }

export const SECTION_NAMES: Record<SectionId, string> = {
  objective: 'Objective', education: 'Education', skills: 'Skills', experience: 'Internships', projects: 'Projects',
  achievements: 'Achievements', certifications: 'Certifications', positions: 'Positions of Responsibility',
};

export function sectionOrder(r: Resume, style: Style): SectionId[] {
  if (r.order) return r.order;
  const order = [...style.order];
  // Two or more internships are stronger proof than projects, so they move up
  if (printable(r).experience.length >= 2) {
    const e = order.indexOf('experience'), p = order.indexOf('projects');
    if (e > p) { order.splice(e, 1); order.splice(p, 0, 'experience'); }
  }
  return order;
}

const score = (s: string) => {
  const v = clean(s);
  const n = parseFloat(v);
  return /^\d+(\.\d+)?$/.test(v) ? (n <= 10 ? `CGPA: ${v}/10` : `${v}%`) : v;
};

/** Turn the resume into sections in print order. Empty sections are left out. */
export function buildSections(resume: Resume, style: Style): Section[] {
  const r = printable(resume);
  const work = (list: Resume['projects'], isJob: boolean): Block[] => list.map(w => {
    const title = clean(w.title), org = clean(w.org), tools = clean(w.tools), place = clean(w.place);
    const link: Side = clean(w.link) ? { text: showUrl(w.link), href: toHref(w.link) } : { text: '' };
    return {
      kind: 'entry', title: title || org, right: { text: formatRange(w.start, w.end) },
      sub: isJob ? [title ? org : '', tools].filter(Boolean).join(' | ') : tools,
      subRight: isJob ? { text: place } : link, bullets: w.bullets, mid: isJob && title ? org : '', rest: tools,
    };
  });
  const list = (items: string[]): Block[] => (items.length ? [{ kind: 'bullets', items }] : []);
  const education = (): Block[] => {
    if (!r.education.length) return [];
    if (style.academicsTable) return [{
      kind: 'table',
      rows: [['Qualification', 'Institution', 'Year', 'Score'], ...r.education.map(e => [
        clean(e.degree), [clean(e.school), clean(e.place)].filter(Boolean).join(', '), formatRange('', e.end || e.start), score(e.score).replace(/^CGPA: (.*)\/10$/, '$1 CGPA'),
      ])],
    }];
    return r.education.map(e => ({
      kind: 'entry', title: clean(e.degree) || clean(e.school), right: { text: formatRange(e.start, e.end) },
      sub: clean(e.degree) ? [clean(e.school), clean(e.place)].filter(Boolean).join(', ') : clean(e.place),
      subRight: { text: score(e.score) }, bullets: [], mid: clean(e.degree) ? clean(e.school) : '', rest: clean(e.place),
    }));
  };
  const make: Record<SectionId, () => { title: string; blocks: Block[] }> = {
    objective: () => ({ title: SECTION_NAMES.objective, blocks: clean(r.objective) ? [{ kind: 'text', text: clean(r.objective) }] : [] }),
    education: () => ({ title: style.academicsTable ? 'Academic Details' : 'Education', blocks: education() }),
    skills: () => ({
      title: isTechnical(r.branch) ? 'Technical Skills' : 'Skills',
      blocks: r.skills.map(g => ({ kind: 'pair', label: clean(g.label), text: g.items.join(', ') })),
    }),
    experience: () => ({ title: style.experienceTitle ?? (r.experience.length > 1 ? 'Internships' : 'Internship'), blocks: work(r.experience, true) }),
    projects: () => ({ title: r.projects.length > 1 ? 'Projects' : 'Project', blocks: work(r.projects, false) }),
    achievements: () => ({ title: SECTION_NAMES.achievements, blocks: list(r.achievements) }),
    certifications: () => ({ title: SECTION_NAMES.certifications, blocks: list(r.certifications) }),
    positions: () => ({ title: SECTION_NAMES.positions, blocks: list(r.positions) }),
  };
  return sectionOrder(resume, style).map(id => ({ id, ...make[id]() })).filter(s => s.blocks.length);
}
