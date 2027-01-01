import { clean, formatRange, newEducation, newResume, newWork, showUrl, uid } from '../data/model';
import { degreeWord, metric, schoolWord } from '../score/fromPage';
import { printedTitle } from '../portfolio/jobTitles';
import { headingKind } from './headings';
import { CannotEdit, isDateLabel } from './read';
import { loadPdfJs } from './open';

export const choices = {
  check: 'Please check', name: 'Name', role: 'Job title', email: 'Email', phone: 'Phone',
  site: 'Website', github: 'GitHub', linkedin: 'LinkedIn', objective: 'Objective',
  education: 'Education', skills: 'Skills', experience: 'Job or internship', projects: 'Project',
  achievements: 'Achievements', positions: 'Positions', certifications: 'Certificates', omit: 'Leave out',
};
export type Target = keyof typeof choices;
export type Group = { heading: string; text: string; target: Target; keepEducationNotes?: boolean };
type Item = { x: number; y: number; end: number; text: string; size: number; /** A blank came before it */ space?: boolean };
type Address = { url: string; x: number; y: number; used?: boolean };
const unordered = 'I can’t tell which words go together. Try a one-column PDF.';
// Symbol fonts name their bullets with codes that are not letters.
const bullet = /^(?:[•·∙●◦○▪■□◆❖➢➤►▸‣✓✔\u007f-\u009f\ue000-\uf8ff]\s*|[–*-]\s+)/;
/** Marks a wide gap in a printed line, such as the one before a date at the right */
const GAP = '   ', gaps = / {3,}/;

type Area = 'top' | 'left' | 'right' | 'bottom' | 'single';
type Reading = { split?: number; datesOnRight?: boolean; parts: { area: Area; lines: string[] }[] };
type PreviousPage = { split: number; name: string };
const pageNumber = /^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i;

function readingOrder(items: Item[], width: number, columns: boolean, links: Address[], previous?: PreviousPage): Reading {
  // A raised "th" or "nd" belongs to the line it stands on.
  items = items.map(it => {
    const base = items.find(o => o.size > it.size * 1.25 && it.y > o.y && it.y - o.y < o.size * .6 && Math.abs(o.end - it.x) < o.size * .4);
    return base ? { ...it, y: base.y } : it;
  });
  const lines = (list: Item[], edgeOfPage = 0, column = false) => {
    const rows: Item[][] = [];
    for (const item of list.sort((a,b) => b.y - a.y)) {
      if (!rows.length || Math.abs(rows.at(-1)![0].y - item.y) > item.size * .32) rows.push([]);
      rows.at(-1)!.push(item);
    }
    const right = Math.max(edgeOfPage, ...list.map(i => i.end)), start = Math.min(...list.map(i => i.x)), out: string[] = [];
    let body = false, dot: number | undefined, edge: number | undefined, above: { x: number; end: number; y: number; size: number; text: string } | undefined;
    for (const row of rows) {
      row.sort((a,b) => a.x - b.x);
      let text = row.map((it,i) => {
        const prev = row[i-1];
        if (prev && prev.end - it.x > it.size * .5) throw Error(unordered);
        const gap = prev ? it.x - prev.end : 0;
        return (gap > it.size * 1.7 ? GAP : gap > it.size * .12 || (prev && it.space) ? ' ' : '') + it.text;
      }).join('');
      const { x, y, size } = row[0], end = row.at(-1)!.end, first = text.split(' ')[0].length * size * .5;
      const near = !!above && above.y - y < size * 2.2, head = !!headingKind(text);
      const full = !!above && Math.abs(above.x - x) < 2 && Math.abs(above.size - size) < .6 && above.text.length > 40 && above.end + first > right - 2;
      if (head) { edge = undefined; body = true; } else if (body) edge ??= x;
      // Some PDFs draw bullets without a letter. Long lines set in from the title are bullets too.
      const inside = column ? x < start + (right - start) * .3 : x < width * .3;
      const drawn = !head && dot === undefined && !bullet.test(text) && !full && edge !== undefined && x > edge + size && inside && text.length > 30;
      if (drawn) text = '• ' + text;
      const marked = bullet.test(text);
      if (marked) dot = drawn ? undefined : x;
      else if (dot !== undefined && !(near && x > dot + 2)) dot = undefined;
      // The rest of a bullet hangs under its words. The rest of a paragraph follows a full line.
      const rest = !!above && near && !marked && !head && (dot !== undefined
        || (full && !gaps.test(above.text) && !gaps.test(text)));
      if (!marked && dot === undefined) for (const link of links) {
        if (link.used || link.y < y - size * .4 || link.y > y + size || link.x < x - 4 || link.x > end + 4) continue;
        link.used = true;
        if (!text.includes(showUrl(link.url))) text += GAP + link.url;
      }
      if (rest) out.push(joined(out.pop()!, text)); else out.push(text);
      above = { x, end, y, size, text };
    }
    return out;
  };
  const firstHeading = Math.max(...items.filter(i => headingKind(i.text)).map(i => i.y));
  const header = items.filter(i => previous ? i.text === previous.name || pageNumber.test(i.text) : i.y > firstHeading + 4);
  const body = items.filter(i => !header.includes(i));
  const edges = new Set([...(previous ? [previous.split] : []), ...body.map(i => Math.round(i.x))]);
  let datesOnRight = false;
  // A real column has its own heading and a clear gutter. Dates alone aren't a column.
  for (const x of edges) {
    const sameGutter = previous && Math.abs(x - previous.split) < 5;
    const edgeItems = body.filter(i => Math.abs(i.x - x) < 2);
    if ((!sameGutter && edgeItems.length < 3) || x < width * .22 || x > width * .89) continue;
    const right = body.filter(i => i.x >= x - 2), left = body.filter(i => i.x < x - 2);
    if (!right.length || !left.length) continue;
    if (right.every(i => isDateLabel(i.text))) { datesOnRight = true; continue; }
    if (!sameGutter && (left.length < 3 || right.length < 3 || edgeItems.every(i => isDateLabel(i.text)))) continue;
    const bottomRight = Math.min(...right.map(i => i.y));
    const crossing = left.filter(i => i.end > x - 4);
    if (crossing.some(i => i.y >= bottomRight - 4)) continue;
    const firstWide = Math.max(...crossing.map(i => i.y));
    // A section that spans the page starts at its heading below both columns.
    const footerStart = crossing.length ? Math.min(...left.filter(i => i.y >= firstWide && i.y < bottomRight - 4 && headingKind(i.text)).map(i => i.y)) : -Infinity;
    if (crossing.length && !Number.isFinite(footerStart)) continue;
    const a = left.filter(i => i.y > footerStart + .5);
    if (!sameGutter && (!a.some(i => headingKind(i.text)) || !right.some(i => headingKind(i.text)))) continue;
    return { split: x, parts: [
      { area: 'top', lines: lines(header) },
      { area: 'left', lines: lines(a, x - 4, true) },
      { area: 'right', lines: lines(right, 0, true) },
      { area: 'bottom', lines: lines(left.filter(i => i.y <= footerStart + .5)) },
    ] };
  }
  if (previous && body.length) {
    const left = body.every(i => i.end < previous.split - 4), right = body.every(i => i.x >= previous.split - 2);
    if (left || right) return { split: previous.split, parts: [{ area: 'top', lines: lines(header) }, { area: left ? 'left' : 'right', lines: lines(body, 0, true) }] };
  }
  if (columns && !datesOnRight) throw Error(unordered);
  // A page with only short lines has no full line, so allow for its margin.
  return { datesOnRight, parts: [{ area: 'single', lines: lines(items, width * .92 - Math.min(...items.map(i => i.x))) }] };
}

/** Words that touch on a line, and lines that share a left edge. Nothing is joined across a gap between columns. */
function blocks(items: Item[]): string[] {
  const runs: (Item & { first: number })[] = [];
  for (const [first, it] of [...items.entries()].sort(([, a], [, b]) => b.y - a.y || a.x - b.x)) {
    const before = runs.findLast(r => Math.abs(r.y - it.y) < it.size * .35 && it.x > r.x && it.x - r.end < it.size * 1.2);
    if (!before) { runs.push({ ...it, first }); continue; }
    before.text += (it.space || it.x - before.end > it.size * .15 ? ' ' : '') + it.text;
    before.end = it.end; before.first = Math.min(before.first, first);
  }
  const found: { x: number; y: number; first: number; lines: string[] }[] = [];
  for (const run of runs) {
    const above = headingKind(run.text) ? undefined
      : found.findLast(b => b.y - run.y > 0 && b.y - run.y < run.size * 2 && run.x > b.x - 3 && run.x < b.x + run.size * 1.8);
    if (!above) { found.push({ x: run.x, y: run.y, first: run.first, lines: [run.text] }); continue; }
    above.lines.push(run.text); above.y = run.y; above.first = Math.min(above.first, run.first);
  }
  return found.sort((a, b) => a.first - b.first).map(b => b.lines.join('\n'));
}

export function ordered(items: Item[], width: number, columns: boolean, links: Address[] = []): string[] {
  return readingOrder(items, width, columns, links).parts.flatMap(({ area, lines }) =>
    lines.length && (area === 'right' || area === 'bottom') ? ['', ...lines] : lines);
}

const joined = (a: string, b: string) => a + (/\p{L}-$/u.test(a) ? '' : ' ') + b;

export function splitGroup(group: Group, at: number): Group[] {
  const before = group.text.slice(0, at).trimEnd(), after = group.text.slice(at).trimStart();
  if (!before || !after) return [group];
  return [{...group, text: before}, {...group, text: after, target: 'check'}];
}

const separators = /\s*[|•·⋄♦]\s*| {3,}/;
const places: [Target, RegExp][] = [
  ['email', /^\S+@\S+\.\S+$/], ['phone', /^[+(]?[\d ()+-]{8,20}$/],
  ['github', /^(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+\/?$/i], ['linkedin', /^(?:https?:\/\/)?(?:[a-z]+\.)?linkedin\.com\/in\/\S+$/i],
  ['site', /^(?:https?:\/\/|www\.)\S+$/i],
];
const contact = (text: string) => places.find(([, at]) => at.test(text))?.[0];
const label = /^(?:e-?mail(?: id)?|phone|mobile|mob|contact|tel|linkedin|github|portfolio|website)(?: no)?\.?\s*:\s*/i;

/** `before` holds the groups of the page before, so a job that runs over the page stays whole */
export function classify(lines: string[], before: Group[] = [], continuation: Group | null = before.at(-1) ?? null, allowName = true) {
  const groups: Group[] = [];
  const add = (heading: string, target: Target, text = '') => groups.push({ heading, target, text });
  const targets = { work:'experience', project:'projects', skills:'skills', education:'education', summary:'objective',
    credentials:'certifications', activities:'achievements', other:'check' } as const;
  const running = continuation, body = running && running.heading !== contactHead && running.heading !== linkHead;
  const append = (g: Group, line: string) => { g.text += (g.text ? '\n' : '') + line; };
  let current: Group | undefined = body ? running : undefined;
  for (const line of lines) {
    if (!line) { current = undefined; continue; }
    // Page headers and footers repeat the name or count the pages.
    if (before.length && (before.some(g => g.target === 'name' && g.text === line) || pageNumber.test(line))) { add('Top or bottom of the page', 'check', line); continue; }
    const kind = headingKind(line);
    if (kind) {
      add(line, /publications|languages|[\/&|]|\band\b/i.test(line) && !/^projects?\s*\/\s*open.source$/i.test(line)
        ? 'check' : /positions/i.test(line) ? 'positions' : targets[kind]);
      current = groups.at(-1);
    } else if (current && /^[A-Z][A-Z &/-]{3,40}$/.test(line) && !/^(?:CGPA|GPA|SGPA)\b/.test(line) && !schoolWord.test(line)) {
      // An unknown all-caps line may start a section. Don't attach it to the preceding job.
      add('Unclear heading', 'check', line); current = groups.at(-1);
    } else if (current?.target === 'education' && /^(?:relevant )?course(?:s|work)\b/i.test(line.replace(bullet, ''))) {
      const section = current; add('Courses', 'check', line.replace(bullet, '')); current = section;
    } else if (current) append(current, line);
    else for (const part of line.split(separators).map(t => t.trim()).filter(Boolean)) {
      const value = part.replace(label, '').replace(/^[^\w+(]\s+(?=\S+$)/, ''), known = contact(value);
      const target = known ?? (allowName && !before.length && !groups.length && /^[\p{L} .’'-]{2,55}$/u.test(part) && !/resume|curriculum vitae/i.test(part) ? 'name'
        : allowName && !before.length && groups.length < 3 && printedTitle(part) ? 'role' : 'check');
      add(contactHead, groups.some(g => g.target === target) ? 'check' : target, known ? value : part);
    }
  }
  // "LinkedIn" as a word is not needed once its address is known.
  return groups.filter(g => !(g.heading === contactHead && /^(?:linkedin|github)$/i.test(g.text) && groups.some(o => o.target === g.text.toLowerCase())));
}
const contactHead = 'Contact details', linkHead = 'Link';

const digits = (t: string) => t.replace(/\D/g, '');
const decode = (url: string) => { try { return decodeURI(url); } catch { return url; } };

export async function readWords(bytes: Uint8Array, columns = false) {
  const js = await loadPdfJs();
  const task = js.getDocument({ data: bytes.slice(), verbosity: 0 });
  try {
    const doc = await task.promise, raw: Group[] = [], shown = new Map<Group, string>();
    let previous: PreviousPage | undefined;
    const laneEnds = new Map<Area, Group>();
    if (doc.numPages > 4) throw Error('Choose a PDF with up to four pages.');
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const items: Item[] = [];
      let space = false;
      for (const it of (await page.getTextContent({ disableNormalization: true })).items) {
        if (!('str' in it)) continue;
        if (!it.str.trim()) { space ||= it.str.length > 0; continue; }
        const [a,b,,d,x,y] = it.transform;
        if (b || a <= 0 || it.str.includes('\uFFFD')) throw Error(unordered);
        items.push({ x, y, end: x + it.width, size: Math.abs(d), text: it.str.trim(), space: space || /^\s/.test(it.str) });
        space = /\s$/.test(it.str);
      }
      if (!items.length) throw new CannotEdit('scan');
      const links: Address[] = [];
      for (const link of await page.getAnnotations()) {
        const url = link.unsafeUrl ?? link.url;
        if (typeof url === 'string') links.push({ url, x: (link.rect[0] + link.rect[2]) / 2, y: (link.rect[1] + link.rect[3]) / 2 });
      }
      const printed = items.map(it => it.text).join('').toLowerCase();
      const known = (url: string) => { const bare = decode(url).replace(/^(?:mailto:|tel:)/i, ''); return printed.includes(showUrl(bare).toLowerCase()) || (/^tel:/i.test(url) && digits(printed).includes(digits(bare).slice(-10))); };
      for (const link of links) link.used = known(link.url);
      const name = (heading: string) => (doc.numPages > 1 ? 'Page ' + i + ' · ' : '') + heading;
      let order: Reading;
      try { order = readingOrder(items, page.view[2] - page.view[0], columns || !!previous, links, previous); }
      catch (e) {
        if ((!columns && !previous) || !(e instanceof Error) || e.message !== unordered) throw e;
        // When the gutter can't be identified, let the student place the separate blocks.
        const found = blocks(items);
        if (found.length > 30) throw e;
        for (const text of found) {
          const group: Group = { heading: 'Reading order', text, target: 'check' };
          raw.push(group); shown.set(group, name(group.heading));
        }
        for (const { url, used } of links) if (!used && !raw.some(g => g.heading === linkHead && g.text === url)) {
          const group: Group = { heading: linkHead, text: url, target: 'check' };
          raw.push(group); shown.set(group, name(group.heading));
        }
        continue;
      }
      const found: Group[] = [];
      for (const { area, lines } of order.parts) {
        const side = area === 'left' || area === 'right';
        const after = area === 'single' ? classify(lines, raw) : classify(lines, [...raw, ...found], side ? laneEnds.get(area) ?? null : null, area === 'top');
        const running = after.findLast(g => g.target !== 'check' && g.heading !== contactHead && g.heading !== linkHead);
        if (side && running) laneEnds.set(area, running);
        found.push(...after);
      }
      previous = order.split === undefined ? undefined : { split: order.split, name: [...raw, ...found].find(g => g.target === 'name')?.text ?? '' };
      for (const { url, used } of links) if (!used && !order.parts.some(part => part.lines.some(l => l.includes(url))) && !found.some(g => g.heading === linkHead && g.text === url)) found.push({ heading: linkHead, text: decode(url).replace(/^(?:mailto:|tel:)/i, ''), target: 'check' });
      for (const group of found) {
        if ((order.split !== undefined || order.datesOnRight) && group.target === 'education') group.keepEducationNotes = true;
        raw.push(group); shown.set(group, name(group.heading));
      }
    }
    return raw.map(g => ({ ...g, heading: shown.get(g)! }));
  } finally { await task.destroy(); }
}

const month = '(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s*)?', year = '((?:19|20)\\d{2})';
const range = new RegExp('(^|[\\s|,(])' + month + '(?:' + year + ')?\\s*(?:-|–|—|\\bto\\b)\\s*(?:' + month + year + '|(present))\\)?$', 'i');
const single = new RegExp('(^|[\\s|,(])' + month + year + '\\)?$', 'i');
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const date = (m = '', y = '') => y && (m ? y + '-' + String(months.indexOf(m.toLowerCase()) + 1).padStart(2, '0') : y);

/** The parts of a title line. Only a date that says the same after it is stored leaves the words. */
function facts(line: string) {
  let start = '', end = '', link = '';
  const words: string[] = [];
  for (let part of line.split(/ {3,}|\s+\|\s+|\s*\|(?=\S)/).map(t => t.trim()).filter(Boolean)) {
    if (/^https?:\/\/\S+$/i.test(part) && !link) { link = part; continue; }
    const r = end ? null : range.exec(part), one = r || end ? null : single.exec(part);
    if (r && (r[3] || (r[2] && r[5]))) {
      start = date(r[2], r[3] || r[5]); end = r[6] ? 'present' : date(r[4], r[5]);
      part = part.slice(0, r.index);
    } else if (one && (one[2] || !one.index)) { end = date(one[2], one[3]); part = part.slice(0, one.index); }
    part = part.replace(/[\s,|–—-]+$/, '');
    if (part) words.push(part);
  }
  return { words: link ? words.filter((w, i) => !i || !/^(?:link|github|git|code|demo|live(?: demo)?|view|website)$/i.test(w)) : words, start, end, link };
}

/** One entry for each course. A second school or a second degree starts the next one. */
function courses(lines: string[], keepNotes: boolean) {
  const all: ReturnType<typeof newEducation>[] = [];
  for (const printed of lines) {
    const line = printed.replace(bullet, '');
    let e = all.at(-1);
    if (keepNotes && e && printed !== line && !metric.test(line)) {
      (e.bullets ??= []).push(line);
      continue;
    }
    const { words, start, end } = facts(line), first = words[0] ?? '';
    const school = schoolWord.test(first) || /\b(?:kalasala|academy|gurukul(?:am)?)\b/i.test(first), degree = !school && (degreeWord.test(first) || /^(?:intermediate|matriculation|undergraduate|postgraduate|\d{1,2}th)\b/i.test(first));
    if (!e || (school && e.school) || (degree && e.degree)) { e = newEducation(); all.push(e); }
    const rest: string[] = [];
    words.forEach((w, i) => {
      if (!i && school) e.school = w;
      else if (!i && degree) e.degree = w;
      else if (!e.school && schoolWord.test(w)) e.school = w;
      else if (!e.degree && degreeWord.test(w)) e.degree = w;
      else if (!e.score && metric.test(w)) e.score = w;
      else rest.push(w);
    });
    if (!e.end) Object.assign(e, { start, end }); else if (end) rest.push(formatRange(start, end));
    e.place = [e.place, ...rest].filter(Boolean).join(', ');
  }
  // Without a known school or degree, the first words are the title.
  for (const e of all) if (!e.degree && !e.school) { e.degree = e.place; e.place = ''; }
  return all;
}

export function assemble(groups: Group[]) {
  const r = newResume();
  r.education = [];
  for (const {target, text, keepEducationNotes} of groups) {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (target === 'omit' || !lines.length) continue;
    if (lines.some(line => !clean(line))) throw Error('A line contains only characters the template cannot print. Edit it or choose Leave out.');
    switch (target) {
      case 'check': throw Error('Choose a place for each item under Please check, or choose Leave out.');
      case 'objective': r.objective = [r.objective,...lines].filter(Boolean).join(' '); break;
      case 'education': r.education.push(...courses(lines, !!keepEducationNotes)); break;
      case 'skills':
        for (const line of lines.map(l => l.replace(bullet, ''))) {
          const named = /^([^:,]{2,40}?)\s*:\s*(.+)$/.exec(line), title = named?.[1] ?? 'Skills';
          let group = r.skills.find(g => g.label === title);
          if (!group) { group = { id: uid(), label: title, items: [] }; r.skills.push(group); }
          // A comma inside brackets does not start another skill.
          group.items.push(...(named?.[2] ?? line).split(/[,;|](?![^(]*\))| {3,}/).map(t => t.trim()).filter(Boolean));
        }
        break;
      case 'projects': case 'experience': {
        let entry = newWork(), under = 0;
        for (const line of lines) {
          if (bullet.test(line) && entry.title) { entry.bullets.push(line.replace(bullet, '')); continue; }
          if (!entry.title || entry.bullets.length) {
            entry = newWork(); under = 0;
            r[target].push(entry);
          }
          under++;
          if (under > 2) { entry.bullets.push(line); continue; }
          const { words, start, end, link } = facts(line);
          if (!entry.end) Object.assign(entry, { start, end }); else if (end) words.push(formatRange(start, end));
          if (!entry.link) entry.link = link; else if (link) words.push(link);
          const [head = '', ...more] = words;
          const left = under === 1 ? more : [head, ...more].filter(Boolean);
          if (under === 1) entry.title = head;
          if (target === 'experience' && !entry.org && left.length && (under === 2 || line.includes('|'))) entry.org = left.shift()!;
          // Templates print the place of a job and the tools of a project.
          const key = target === 'experience' ? 'place' : 'tools';
          entry[key] = [entry[key], ...left].filter(Boolean).join(target === 'experience' ? ', ' : ' | ');
        }
        if (target === 'experience') r.hasInternship = true;
        break;
      }
      case 'achievements': case 'certifications': case 'positions': r[target].push(...lines.map(l => l.replace(bullet, ''))); break;
      default:
        if (r.basics[target] || lines.length > 1) throw Error('Keep just one line for ' + choices[target] + '. Move the other words to another section.');
        r.basics[target] = lines[0];
    }
  }
  if (!r.education.length) r.education.push(newEducation());
  return r;
}
