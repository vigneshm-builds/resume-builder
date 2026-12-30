import { isDot, sections, subs, titles, type Entry, type Section } from '../pdf/entries';
import { isDateLabel, isLock, SIGN, type Block, type Glyph, type Page, type Row } from '../pdf/read';
import type { ScoreInput, ScoreLine } from './input';

export const clean = (text: string) => [...text].map(c => isLock(c) || SIGN.test(c) || /\p{Co}/u.test(c) ? ' ' : c).join('').replace(/\s+/g, ' ').trim();
const emailIn = (text: string) => text.match(/[\p{L}\d.!#$%&'*+/=?^_\x60{|}~-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+/u)?.[0] ?? '';
const phonePattern = /(?<![\p{L}\d@.\/-])(?:\+\d{1,3}[ .-]*)?(?:\(\d{2,5}\)[ .-]*)?\d+(?:[ .-]+\d+)*(?![\p{L}\d@.\/-])/gu;
const phoneIn = (text: string) => [...text.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+/gi, ' ').matchAll(phonePattern)].find(match => {
  const digits = match[0].replace(/\D/g, '').length;
  return digits >= 10 && digits <= 15 && !/^\d{4}[-. ]\d{2}[-. ]\d{2}\b/.test(match[0]);
})?.[0] ?? '';

function linkText(page: Page, scheme: string, find: (text: string) => string) {
  for (const { url } of page.links) {
    if (!url.toLowerCase().startsWith(scheme)) continue;
    const value = url.slice(scheme.length).split(/[?;#]/)[0];
    try { const result = find(clean(decodeURIComponent(value))); if (result) return result; }
    catch { /* A malformed link is not contact information. */ }
  }
  return '';
}

const glyphText = (page: Page, glyph: Glyph) => page.fonts.get(glyph.font)?.icon ? '' : clean(glyph.u);
function rowWords(page: Page, row: Row) {
  // readPage may join a hyphenated word's glyphs across rows. Keep the printed rows in this view.
  const here = new Set(row.gl);
  return row.words.map(word => {
    const glyphs = word.gl.filter(glyph => here.has(glyph));
    return { text: glyphs.map(glyph => glyphText(page, glyph)).join(''), em: glyphs[0]?.em ?? row.em };
  }).filter(word => word.text);
}

function readingLines(page: Page) {
  const rows = page.blocks.flatMap(block => block.rows.map((row, i) => ({
    y: row.y, em: row.em, x: row.gl[0]?.x ?? block.x0,
    text: rowWords(page, row).map(word => word.text).join(' '), dot: i === 0 && isDot(block),
  }))).filter(row => row.text).sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: (typeof rows)[] = [];
  for (const row of rows) {
    const last = lines.at(-1);
    if (last && last[0].y - row.y < 0.2 * Math.max(last[0].em, row.em)) last.push(row);
    else lines.push([row]);
  }
  return lines.map(line => line.sort((a, b) => a.x - b.x).map(row => (row.dot ? '• ' : '') + row.text).join(' | '));
}

const nameLike = (text: string) =>
  /^[\p{L}\p{M}.'’ -]+$/u.test(text) && /\p{L}/u.test(text)
  && text.length <= 75 && text.split(' ').length <= 7
  && !/\b(?:resume|résumé|curriculum vitae|portfolio|your name|contact|references|confidential)\b/i.test(text)
  && !/\b(?:engineer|developer|architect|analyst|designer|associate|intern|trainee|accountant|manager|student|graduate)$/i.test(text);

function nameIn(page: Page, header: Section | undefined, hasHeading: boolean, hasContact: boolean): string {
  // With no recognised section, look only at the top of the page and require contact evidence.
  if (!header || (!hasHeading && !hasContact)) return '';
  const topRows = (hasHeading ? header.rows : header.rows.slice(0, 4)).flat().filter(block => !block.fixed);
  const rows = topRows.flatMap(block => block.rows.map(row => rowWords(page, row)));
  const choices = rows.flatMap(words => {
    const em = Math.max(0, ...words.map(word => word.em));
    const name = words.filter(word => word.em >= em - 0.5).map(word => word.text).join(' ');
    return nameLike(name) ? [{ name, em }] : [];
  }).sort((a, b) => b.em - a.em);
  const best = choices[0];
  if (!best || (!hasHeading && best.em <= (choices[1]?.em ?? 0))) return '';
  return best.name;
}

export const blockText = (block: Block) => clean(block.text);
export const rowText = (row: Block[]) => row.map(blockText).filter(Boolean).join(' | ');
const schoolWord = /\b(?:college|university|school|institute|institution|vidy[aá]laya|vidyapeeth|polytechnic|vidyapith|iit|nit|iiit|bits)\b/i;
const degreeWord = /^(?:class\s+(?:\d{1,2}|[ivx]+)\b|(?:10th|12th|[bm]\.?\s*(?:tech|sc|com|pharm|arch|des|ed|eng|e|a|s|b[as]|c[as])|p\.?h\.?d|l\.?l\.?[bm]|p\.?g\.?d\.?m|hsc|sslc|ssc|cbse|icse|diploma|bachelor|master|secondary|higher secondary)(?!\p{L}))/iu;
export const metric = /^(?:\d{4}\b|(?:cgpa|gpa|score|grade|marks|percentage)\b|[\d.,]+\s*(?:%|\/\s*\d|cgpa\b))/i;
export const divider = /\s*(?:[,|;]|\s[–—-]\s)\s*/;
const degreeHeader = /^(?:degree|course|qualification|exam(?:ination)?|programme?|level)$/i;
const schoolHeader = /^(?:college|university|school|institution|institute|board|college\s*\/\s*university)$/i;

function educationTable(section: Section) {
  const rows = section.rows.filter(row => !row[0].fixed && !isDot(row[0]));
  if (rows.length < 2) return;
  const header = rows[0].map(blockText);
  const degree = header.findIndex(text => degreeHeader.test(text));
  const school = header.findIndex(text => schoolHeader.test(text));
  if (degree >= 0 && school >= 0) {
    const aligned = rows.slice(1).filter(row => [degree, school].every(index => row[index] && Math.abs(row[index].x0 - rows[0][index].x0) < 6));
    if (aligned.length) return aligned.map(row => ({ degree: blockText(row[degree]), school: blockText(row[school]) }));
  }
  // A right-aligned date beside a degree is common. Require separate degree, school and date/grade columns.
  const aligned = rows.filter(row => row.length >= 3 && degreeWord.test(blockText(row[0]))
    && schoolWord.test(blockText(row[1])) && metric.test(blockText(row[2]))
    && [0, 1].every(index => Math.abs(row[index].x0 - rows[0][index].x0) < 6));
  if (aligned.length >= 2) return aligned.map(row => ({ degree: blockText(row[0]), school: blockText(row[1]) }));
}

function educationEntry(entry: Entry) {
  const rows = titles(entry).map(row => row.map(blockText).filter(text => text && !metric.test(text))
    .map(text => text.replace(/(?:,\s*|\s+[–—-]\s+)(?:(?:CGPA|GPA|marks|grade|score)\s*:.*|[\d.]+\s*(?:%|\/\s*\d.*))$/i, '')));
  let degree = '', school = '';
  for (const text of rows.flat()) {
    const parts = text.split(divider);
    const at = parts.findIndex(part => schoolWord.test(part));
    const combined = at > 0 && degreeWord.test(parts[0]);
    if (combined) {
      // Preserve punctuation already present in the qualification, including school board names.
      const schoolAt = text.indexOf(parts[at]);
      degree ||= text.slice(0, schoolAt).replace(/[,|;–—\s-]+$/, '');
      school ||= text.slice(schoolAt).replace(/[,|;]+\s*$/, '').replace(/,\s*[\d.]+%\s*$/, '');
    } else if (degreeWord.test(text)) degree ||= text;
    else if (schoolWord.test(text)) school ||= text;
  }
  // Some institutions appear only as initials beneath the qualification.
  if (!school && degree && rows.length > 1) {
    const other = rows.slice(1).flat().find(text => /^[A-Z][A-Z0-9.& -]{1,15}$/.test(text) && !degreeWord.test(text));
    if (other) school = other;
  }
  return { degree, school };
}

function educationList(section: Section) {
  const results: ScoreInput['education'][number][] = [];
  for (const entry of section.entries.map(educationEntry)) {
    const previous = results.at(-1);
    // The entry helper can separate the two rows when both use the same style.
    if (!entry.degree && entry.school && previous?.degree && !previous.school) previous.school = entry.school;
    else if (entry.degree || entry.school) results.push(entry);
  }
  return results;
}

export const skillsHead = /\bskills?\b|^(?:tools|technologies|technical proficiencies|competencies|languages(?: known)?|(?:technical )?strengths)$/i;
export const proseHead = /\b(?:objective|summary|profile)\b|^about(?: me)?$/i;
export const listHead = /^(?:achievements?|awards?|honou?rs|positions? of responsibility|leadership|activities|extra.?curricular|competitions?|involvement)\b/i;
export const skillLabel = /^(?:skills?|technical|software|hardware|tools?|technologies|languages?|programming(?: languages?)?|frameworks?|libraries|analysis|analytics|charts|design|methods?|practical|manufacturing|protocols?|platforms?|databases?|coursework|standards?|laboratory|finance|business|strengths|other|development)(?: skills?)?$/i;
export const splitSkills = (text: string) => text.replace(/^([^:]+):\s*/, (label, left: string) => skillLabel.test(left.trim()) ? '' : label)
  .split(/[,;|]|\s+\/\s+/).map(clean).filter(Boolean);
/** The text of each group of skills in a block, with its label */
export function skillLists(block: Block) {
  // The PDF reader can join nearby lines. Keep a new category on its own list.
  const lists: string[] = [];
  block.rows.forEach((_, i) => {
    const text = clean(block.words.filter(word => word.row === i).map(word => word.text).join(' '));
    if (!text) return;
    const label = /^([^:]+):/.exec(text)?.[1];
    if (!lists.length || (label && skillLabel.test(label.trim()))) lists.push(text);
    else lists[lists.length - 1] += ' ' + text;
  });
  return lists;
}
const skillsIn = (block: Block) => skillLists(block).flatMap(splitSkills);
const companyWord = /\b(?:pvt|limited|ltd|inc|corp|llp|company|corporation|group|technologies)\b/i;

export function fromPage(page: Page): ScoreInput {
  const all = sections(page);
  const printed = readingLines(page);
  const text = printed.join('\n');
  const header = all.find(section => !section.head);
  const headerText = header?.rows.slice(0, 6).map(rowText).join('\n') ?? '';
  const email = emailIn(headerText) || emailIn(text) || linkText(page, 'mailto:', emailIn);
  const phone = phoneIn(headerText) || phoneIn(text) || linkText(page, 'tel:', phoneIn);
  const name = nameIn(page, header, all.some(section => section.head), !!(email || phone));
  const education: ScoreInput['education'][number][] = [];
  const skills = new Set<string>(), spellingIgnore = new Set<string>(name ? [name] : []);
  const lines: ScoreLine[] = [];
  const periods: NonNullable<ScoreInput['periods']> = [];
  const tools: string[] = [];
  function collectDates(group: string, label: string, row: Block[]) {
    const dates = rowText(row).match(/\b(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}\b/gi);
    if (dates?.length !== 2) return;
    const [start, end] = dates.map(date => {
      const month = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(date.slice(0, 3).toLowerCase());
      return date.slice(-4) + (month < 0 ? '' : '-' + String(month / 3 + 1).padStart(2, '0'));
    });
    periods.push({ group, label, start, end, id: rowText(row) });
  }
  let example: string | undefined, hasTable = false;

  for (const section of all) {
    if (!section.head) continue;
    const heading = blockText(section.head).replace(/:\s*$/, '');
    const rows = section.rows.filter(row => !row[0].fixed);
    if (section.kind === 'education') {
      const table = educationTable(section);
      hasTable ||= !!table;
      const entries = table ?? educationList(section);
      education.push(...entries);
      rows.forEach(row => collectDates('education', rowText(row), row));
      for (const entry of entries) { spellingIgnore.add(entry.degree); spellingIgnore.add(entry.school); }
    } else if (skillsHead.test(heading)) {
      for (const row of rows) for (const block of row) for (const item of skillsIn(block)) {
        skills.add(item);
        spellingIgnore.add(item);
      }
    } else if (proseHead.test(heading)) {
      const prose = rows.map(rowText).filter(Boolean).join(' ');
      if (prose) lines.push({ text: prose, kind: 'prose', location: 'the ' + heading });
    } else if (listHead.test(heading)) {
      rows.forEach((row, i) => {
        const text = rowText(row);
        if (!text) return;
        example ??= 'in ' + heading;
        lines.push({ text, kind: 'bullet', location: 'line ' + (i + 1) + ' in ' + heading });
      });
    } else if (section.kind === 'work' || section.kind === 'project') {
      section.entries.forEach((entry, i) => {
        const [titleRow, ...metadata] = titles(entry);
        const first = titleRow?.find(block => !isDateLabel(blockText(block)) && !metric.test(blockText(block)) && /\p{L}/u.test(blockText(block)));
        const nested = subs(entry);
        const isList = isDot(titleRow?.[0]) && !nested.length && (titleRow?.length ?? 0) < 2;
        const title = !first || isList ? '' : blockText(first).split(/\s*\|\s*/)[0];
        const parts = title.split(divider);
        // A compact title row may also carry an organisation, tools, place and link.
        const label = parts.length > 2 || (parts[1] && companyWord.test(parts[1])) ? parts[0] : title;
        for (const row of titles(entry)) {
          collectDates(section.kind, label || heading, row);
          tools.push(rowText(row));
        }
        const location = label ? 'under “' + label + '”' : 'in ' + heading;
        const bullets = isList ? [titleRow!, ...nested] : nested;
        if (label || bullets.length) example ??= location;
        if (title) {
          for (const block of titleRow ?? []) spellingIgnore.add(blockText(block));
          for (const row of metadata) for (const block of row) spellingIgnore.add(blockText(block));
        }
        bullets.forEach((row, j) => {
          // A separately positioned city or date can share the baseline with a bullet.
          const text = row.filter(isDot).map(blockText).filter(Boolean).join(' ');
          if (text) lines.push({ text, kind: 'bullet', location: 'bullet ' + (isList ? i + 1 : j + 1) + ' ' + location });
        });
      });
    }
  }
  return {
    name, email, phone, education, skills: [...skills], example, lines, text, periods, tools,
    spellingIgnore: [...spellingIgnore].filter(Boolean),
    // readPage accepts only a single page with selectable text and rejects clear two-column pages.
    reading: { selectableText: !!text.trim(), singleColumn: true, hasTable, overflowLines: 0 },
  };
}
