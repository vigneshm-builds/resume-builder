import { clean, printable, showUrl, type Resume } from '../data/model';
import type { Layout } from '../engine/layout';
import { buildSections, type Block } from '../engine/sections';
import { templateById } from '../engine/templates';

export interface ScoreLine {
  text: string;
  /** For example, “bullet 2 under ‘Go-kart Chassis’”. */
  location: string;
  kind: 'bullet' | 'prose';
}

/** Content and reading details shared by the builder and a future PDF adapter. */
export interface Period { group: string; label: string; start: string; end: string; id?: string }
export interface ScoreInput {
  periods?: Period[];
  tools?: string[];
  destinations?: Map<ScoreLine, { section: string; id?: string; index: number }>;
  name: string;
  email: string;
  phone: string;
  education: readonly { degree: string; school: string }[];
  skills: readonly string[];
  example?: string;
  lines: readonly ScoreLine[];
  /** Text in reading order, without requiring a particular PDF library. */
  text: string;
  spellingIgnore?: readonly string[];
  reading: { selectableText: boolean; singleColumn: boolean; hasTable: boolean; overflowLines?: number };
}

const joined = (...parts: string[]) => parts.filter(Boolean).join(' | ');

function blockText(block: Block): string[] {
  switch (block.kind) {
    case 'text': return [block.text];
    case 'pair': return [block.label ? `${block.label}: ${block.text}` : block.text];
    case 'entry': return [joined(block.title, block.right.text), joined(block.sub, block.subRight.text), ...block.bullets.map(b => `• ${b}`)];
    case 'bullets': return block.items.map(b => `• ${b}`);
    case 'table': return block.rows.map(row => joined(...row));
  }
}

export function fromResume(resume: Resume, layout?: Layout | null): ScoreInput {
  const r = printable(resume);
  const style = templateById(r.template);
  const sections = buildSections(resume, style);
  const visible = new Set(sections.map(s => s.id));
  const { name, email, phone, role, linkedin, github, site } = r.basics;
  const header = [clean(name) || 'Your Name', style.header.role ? clean(role) : '', joined(clean(phone), clean(email), ...[linkedin, github, site].map(showUrl))];
  const structuredText = [header.filter(Boolean).join('\n'), ...sections.map(s => [s.title, ...s.blocks.flatMap(blockText)].filter(Boolean).join('\n'))].join('\n\n');

  let example: string | undefined;
  const lines: ScoreLine[] = [];
  const destinations: ScoreInput['destinations'] = new Map();
  const periods: Period[] = [];
  const tools: string[] = [];
  for (const section of sections) {
    if (section.id === 'education') {
      for (const e of r.education) periods.push({ ...e, group: section.id, label: e.degree || e.school });
    }
    section.blocks.forEach((block, index) => {
      if (block.kind === 'entry' && (section.id === 'projects' || section.id === 'experience')) {
        const item = r[section.id][index];
        periods.push({ ...item, group: section.id, label: block.title || item.org });
        tools.push(item.tools);
        const entry = block.title ? `under “${block.title}”` : `in ${section.title} entry ${index + 1}`;
        if (block.title || block.bullets.length) example ??= entry;
        block.bullets.forEach((text, i) => {
          const line: ScoreLine = { text, kind: 'bullet', location: `bullet ${i + 1} ${entry}` };
          lines.push(line);
          destinations.set(line, { section: section.id, id: item.id, index: i });
        });
      } else if (block.kind === 'bullets' && (section.id === 'achievements' || section.id === 'positions')) {
        example ??= `in ${section.title}`;
        block.items.forEach((text, i) => lines.push({ text, kind: 'bullet', location: `line ${i + 1} in ${section.title}` }));
      } else if (block.kind === 'text') {
        lines.push({ text: block.text, kind: 'prose', location: `the ${section.title}` });
      }
    });
  }

  return {
    name: clean(name), email: clean(email), phone: clean(phone),
    education: visible.has('education') ? r.education.map(e => ({ degree: clean(e.degree), school: clean(e.school) })) : [],
    skills: visible.has('skills') ? r.skills.flatMap(g => g.items) : [],
    example, lines, destinations, periods, tools,
    text: structuredText,
    spellingIgnore: [name, role, ...r.education.flatMap(e => [e.school, e.place, e.degree]), ...r.skills.flatMap(g => [g.label, ...g.items]),
      ...[...r.projects, ...r.experience].flatMap(w => [w.title, w.org, w.place, w.tools, w.link])],
    reading: { selectableText: true, singleColumn: !style.columns, hasTable: !!style.academicsTable, overflowLines: layout?.overBy },
  };
}
