import { clean, newEducation, newResume, newWork, uid } from '../data/model';
import { printedTitle } from '../portfolio/jobTitles';
import { headingKind } from './headings';
import { CannotEdit } from './read';
import { loadPdfJs } from './open';

export const choices = {
  check: 'Please check', name: 'Name', role: 'Job title', email: 'Email', phone: 'Phone',
  site: 'Website', github: 'GitHub', linkedin: 'LinkedIn', objective: 'Objective',
  education: 'Education', skills: 'Skills', experience: 'Job or internship', projects: 'Project',
  achievements: 'Achievements', positions: 'Positions', certifications: 'Certificates', omit: 'Leave out',
};
export type Target = keyof typeof choices;
export type Group = { heading: string; text: string; target: Target };
type Item = { x: number; y: number; end: number; text: string; size: number };
const unordered = 'I can’t tell which words go together. Try a one-column PDF.';
const bullet = /^[•●▪◦–*-]\s*/;

export function ordered(items: Item[], width: number, columns: boolean): string[] {
  const lines = (list: Item[]) => {
    const rows: Item[][] = [];
    for (const item of list.sort((a,b) => b.y - a.y)) {
      if (!rows.length || Math.abs(rows.at(-1)![0].y - item.y) > item.size * .32) rows.push([]);
      rows.at(-1)!.push(item);
    }
    return rows.map(row => row.sort((a,b) => a.x - b.x).map((it,i) => {
      const prev = row[i-1];
      if (prev && prev.end - it.x > it.size * .5) throw Error(unordered);
      return (prev && it.x - prev.end > it.size * .12 ? ' ' : '') + it.text;
    }).join(''));
  };
  // Look for a repeated left edge with a clear gutter and independent headings.
  for (const x of new Set(items.map(i => Math.round(i.x)))) {
    if (x < width * .24 || x > width * .76 || items.filter(i => Math.abs(i.x-x)<2).length < 3) continue;
    const right = items.filter(i => i.x >= x-2);
    const top = Math.max(...right.map(i => i.y));
    const header = items.filter(i => i.y > top + 4);
    const left = items.filter(i => i.x < x-2 && !header.includes(i));
    if (left.some(i => i.end > x-5) || left.length < 3) continue;
    const a = lines(left), b = lines(right);
    if (a.some(headingKind) && b.some(headingKind)) return [...lines(header), ...a, '', ...b];
  }
  if (columns) throw Error(unordered);
  return lines(items);
}

export function splitGroup(group: Group, at: number): Group[] {
  const before = group.text.slice(0, at).trimEnd(), after = group.text.slice(at).trimStart();
  if (!before || !after) return [group];
  return [{...group, text: before}, {...group, text: after, target: 'check'}];
}

export function classify(lines: string[]) {
  const groups: Group[] = [];
  const add = (heading: string, target: Target, text = '') => groups.push({ heading, target, text });
  const targets = { work:'experience', project:'projects', skills:'skills', education:'education', summary:'objective',
    credentials:'certifications', activities:'achievements', other:'check' } as const;
  let body = false;
  for (const line of lines) {
    if (!line) { body = false; continue; }
    const kind = headingKind(line);
    if (kind) {
      body = true;
      add(line, /publications|languages|[\/&|]|\band\b/i.test(line) && !/^projects?\s*\/\s*open.source$/i.test(line)
        ? 'check' : /positions/i.test(line) ? 'positions' : targets[kind]);
    } else if (body && /^[A-Z][A-Z &/-]{3,40}$/.test(line) && !/^(?:CGPA|GPA|SGPA)\b/.test(line)) {
      // An unknown all-caps line may start a section. Don't attach it to the preceding job.
      add('Unclear heading', 'check', line);
    } else if (body) {
      const g = groups.at(-1)!;
      g.text += (g.text ? '\n' : '') + line;
    } else {
      const target = /^\S+@\S+\.\S+$/.test(line) ? 'email' : /^\+?[\d ()-]{8,20}$/.test(line) ? 'phone'
        : /^https?:\/\/\S+$/i.test(line) ? /\/github\.com\//i.test(line) ? 'github' : /\/(?:www\.)?linkedin\.com\//i.test(line) ? 'linkedin' : 'site'
        : !groups.length && /^[\p{L} .’'-]{2,55}$/u.test(line) && !/resume|curriculum vitae/i.test(line) ? 'name'
        : groups.length < 3 && printedTitle(line) ? 'role' : 'check';
      add('Contact details', groups.some(g => g.target === target) ? 'check' : target, line);
    }
  }
  return groups;
}

export async function readWords(bytes: Uint8Array, columns = false) {
  const js = await loadPdfJs();
  const task = js.getDocument({ data: bytes.slice(), verbosity: 0 });
  try {
    const doc = await task.promise, groups: Group[] = [];
    if (doc.numPages > 4) throw Error('Choose a PDF with up to four pages.');
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const items: Item[] = [];
      for (const it of (await page.getTextContent({ disableNormalization: true })).items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const [a,b,,d,x,y] = it.transform;
        if (b || a <= 0 || it.str.includes('\uFFFD')) throw Error(unordered);
        items.push({ x, y, end: x + it.width, size: Math.abs(d), text: it.str.trim() });
      }
      if (!items.length) throw new CannotEdit('scan');
      const lines = ordered(items, page.view[2] - page.view[0], columns);
      const found = classify(lines);
      for (const g of found) {
        if (i > 1 && g.heading === 'Contact details') g.target = 'check';
        g.heading = 'Page ' + i + ' · ' + g.heading;
        groups.push(g);
      }
      for (const link of await page.getAnnotations()) {
        const url = link.unsafeUrl ?? link.url;
        if (typeof url === 'string' && !lines.some(l => l.includes(url)))
          groups.push({heading: 'Page ' + i + ' · Link', text: url, target: 'check'});
      }
    }
    return groups;
  } finally { await task.destroy(); }
}

export function assemble(groups: Group[]) {
  const r = newResume();
  r.education = [];
  for (const {target, text} of groups) {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (target === 'omit' || !lines.length) continue;
    if (lines.some(line => !clean(line))) throw Error('A line contains only characters the template cannot print. Edit it or choose Leave out.');
    switch (target) {
      case 'check': throw Error('Choose a place for each item under Please check, or choose Leave out.');
      case 'objective': r.objective = [r.objective,...lines].filter(Boolean).join(' '); break;
      case 'education':
        r.education.push({...newEducation(), degree: lines[0], school: lines.slice(1).join(' ')});
        break;
      case 'skills':
        if (!r.skills.length) r.skills.push({id: uid(), label: 'Skills', items: []});
        r.skills[0].items.push(...lines);
        break;
      case 'projects': case 'experience': {
        // Keep dates and marks in their printed lines. Structured date / score inputs reformat them.
        let entry = newWork();
        for (const line of lines) {
          if (!entry.title || (!bullet.test(line) && entry.bullets.length)) {
            entry = {...newWork(), title: line};
            r[target].push(entry);
          } else if (!bullet.test(line) && target === 'experience' && !entry.org) entry.org = line;
          else entry.bullets.push(line.replace(bullet, ''));
        }
        if (target === 'experience') r.hasInternship = true;
        break;
      }
      case 'achievements': case 'certifications': case 'positions': r[target].push(...lines); break;
      default:
        if (r.basics[target] || lines.length > 1) throw Error('Keep just one line for ' + choices[target] + '. Move the other words to another section.');
        r.basics[target] = lines[0];
    }
  }
  if (!r.education.length) r.education.push(newEducation());
  return r;
}
