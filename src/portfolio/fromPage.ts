import { entryTitle, isDot, sections, subs, titles, type Entry } from '../pdf/entries';
import { isDateLabel, type Block, type Page } from '../pdf/read';
import { blockText, divider, fromPage, metric, printedRow, readEducation, rowText, skillLabel, skillLists, splitSkills } from '../score/fromPage';
import { newItem, newPortfolio, type Item, type Portfolio } from './model';
import { printedTitle } from './jobTitles';

const toolsLabel = /^(?:tech(?:nolog(?:y|ies))?(?: stack| used)?|tools?(?: used)?|stack|built with|skills used)\s*:\s*/i;
const linkWord = /^(?:link|github|git|code|source(?: code)?|demo|live(?: demo| link)?|website|view|certificate|report)$/i;
const tidy = (s: string) => s.replace(/^[\s|,;:–—-]+|[\s|,;:–—-]+$/g, '');

/** What a person wrote in a PDF resume, sorted into the parts of a portfolio. They check it on the page afterwards. */
export function fromPdf(page: Page, into: Portfolio = newPortfolio()): Portfolio {
  const read = fromPage(page), all = sections(page), words = all.map(s => s.rows.map(rowText).join(' ')).join(' ');
  const urls = page.links.map(l => l.url).filter(u => /^https?:/i.test(u));
  const find = (at: RegExp) => urls.find(u => at.test(u)) ?? at.exec(words)?.[0] ?? '';
  const p: Portfolio = {
    ...into, resume: '', updatedAt: Date.now(), name: read.name, email: read.email,
    linkedin: find(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+/i), github: find(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+(?![\w/-]*\/[\w.-])/i),
    projects: [], experience: [], skills: [], education: [], awards: [],
  };
  const header = all.find(s => !s.head)?.rows.slice(0, 6).flat().flatMap(b => b.rows)
    .map(row => ({ text: printedRow(page, row), y: row.y, linked: row.gl.some(g => g.link >= 0) })) ?? [];
  const nameY = header.find(row => row.text === p.name)?.y;
  p.role = nameY === undefined ? '' : header.filter(row => row.y <= nameY && nameY - row.y < 44 && row.text !== p.name && !row.linked)
    .sort((a, b) => b.y - a.y).map(row => printedTitle(row.text)).find(Boolean) ?? '';

  const inside = (e: Entry) => e.rows.flat().flatMap(b => b.links).map(i => page.links[i]?.url ?? '').find(u => /^https?:/i.test(u)) ?? '';
  const entry = (e: Entry, project: boolean): Item | null => {
    const [first, ...more] = titles(e), head = first && (first.find(b => b === entryTitle(first)) ?? first[0]);
    if (!head || (isDot(first[0]) && !subs(e).length)) return null;
    const [title, ...beside] = blockText(head).split(/\s*\|\s*/), item = newItem({ title: tidy(title), link: inside(e) });
    const rest = [...beside, ...first.filter(b => b !== head).map(blockText), ...more.flat().map(blockText).flatMap(t => t.split(/\s*\|\s*/))].map(tidy).filter(Boolean);
    for (const t of rest) {
      if (isDateLabel(t)) item.when ||= t;
      else if (linkWord.test(t) || /^(?:https?:|www\.)/i.test(t)) continue;
      else if (toolsLabel.test(t)) item.tools ||= t.replace(toolsLabel, '');
      else if (project && !item.tools && t.length < 120) item.tools = t;
      else if (!project && !item.org) item.org = t;
      else if (!project && !item.tools && t.split(',').length > 2) item.tools = t;
      else if (!project && t.length < 60 && item.org !== t) item.org += `, ${t}`;
    }
    item.points = subs(e).map(r => r.filter(isDot).map(blockText).filter(Boolean).join(' ')).filter(t => {
      if (!toolsLabel.test(t)) return true;
      item.tools ||= t.replace(toolsLabel, ''); return false;
    });
    return item.title ? item : null;
  };

  for (const s of all) {
    if (!s.head) continue;
    const rows = s.rows.filter(r => !r[0].fixed);
    if (s.kind === 'education') {
      // Everything up to the next course belongs to this one
      const { entries } = readEducation(s), near = entries.map((): string[] => []); let at = 0;
      for (const texts of rows.map(r => r.map(blockText))) {
        const next = entries.findIndex((e, i) => i > at && texts.some(t => t.includes(e.degree || e.school)) && !texts.some(t => entries[at].degree && t.includes(entries[at].degree)));
        if (next > 0) at = next;
        near[at]?.push(...texts);
      }
      p.education.push(...entries.map((e, i) => newItem({
        title: e.degree || e.school, org: e.degree ? e.school : '', when: near[i].find(isDateLabel) ?? '',
        points: near[i].filter(t => t.length < 40 && !isDateLabel(t) && !t.includes(e.degree || e.school) && !(e.school && t.includes(e.school)) && /\d/.test(t) && metric.test(t)),
      })));
    } else if (s.category === 'skills') {
      const lists = rows.flat().flatMap((b: Block) => skillLists(b));
      for (const text of lists) {
        const label = /^([^:]{2,40}):/.exec(text)?.[1].trim() ?? '', points = splitSkills(label ? text.slice(text.indexOf(':') + 1) : text), last = p.skills.at(-1);
        if (!points.length) continue;
        // Plain lists under one heading belong together
        if (!label && last && !last.title) last.points.push(...points); else p.skills.push(newItem({ title: label && (skillLabel.test(label) || label.length < 30) ? label : '', points }));
      }
      p.skills.filter(g => !g.title).forEach(g => { g.title = p.skills.length === 1 ? 'What I use' : 'More'; });
    } else if (s.category === 'summary') p.about ||= rows.map(rowText).filter(Boolean).join(' ');
    else if (s.category === 'activities' || s.category === 'credentials') p.awards.push(...rows.map(rowText).filter(Boolean).map(title => newItem({ title })));
    else if (s.kind === 'work' || s.kind === 'project') p[s.kind === 'work' ? 'experience' : 'projects'].push(...s.entries.map(e => entry(e, s.kind === 'project')).filter(i => i !== null));
  }
  // "Developer, Example Pvt. Ltd." carries the company in its title
  for (const i of p.experience) if (!i.org && divider.test(i.title)) { const at = i.title.search(divider); i.org = tidy(i.title.slice(at)); i.title = tidy(i.title.slice(0, at)); }
  return p;
}
