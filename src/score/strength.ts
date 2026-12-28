import type { ScoreInput, ScoreLine } from './input';
import { ACTION_WORDS, DETAIL_PHRASES, NON_SPECIFIC_WORDS, OUTCOME_PHRASES, TYPOS } from './words';

export const STRENGTH_CATEGORIES = [
  { id: 'readable', label: 'Readable by hiring software', max: 30 },
  { id: 'complete', label: 'Complete', max: 20 },
  { id: 'bullets', label: 'Strong bullets', max: 30 },
  { id: 'length', label: 'Length and spelling', max: 20 },
] as const;

type Category = typeof STRENGTH_CATEGORIES[number]['id'];
export interface StrengthFix { category: Category; points: number; message: string }

const words = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’.\p{Pd}][\p{L}\p{N}\p{M}]+)*/gu) ?? [];
const useful = (text: string) => words(text.toLowerCase()).filter(w => /\p{L}/u.test(w) && !NON_SPECIFIC_WORDS.has(w));
const measurement = /(?:[₹$€£]\s*\d|(?<![\p{L}\p{N}])\d+(?:[.,]\d+)*(?:\s*%|\s+\p{L}))/u;

function assessBullet(line: ScoreLine) {
  // A spelling mistake costs a spelling point. It should not change the credit for the work described.
  const text = line.text.replace(/\b[a-z]+\b/g, token => TYPOS.get(token) ?? token);
  const start = /^\s*(?:I\s+)?(\p{L}+)/iu.exec(text);
  const action = start !== null && ACTION_WORDS.has(start[1].toLowerCase());
  const task = action ? text.slice(start[0].length) : text;
  const work = useful(task).length >= 2;
  const detailPhrase = DETAIL_PHRASES.exec(text);
  const detail = work && (measurement.test(text) || OUTCOME_PHRASES.test(text)
    || (detailPhrase !== null && useful(text.slice(detailPhrase.index)).length >= 1));
  return { line, action, work, detail, count: Number(action) + Number(work) + Number(detail) };
}

function estimatedOverflow(text: string) {
  // This only applies before the editor's measured page fit is available.
  const lines = text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil([...line].length / 90)), 0);
  return Math.max(0, lines - 58);
}

function typosIn(text: string, ignore: ReadonlySet<string>) {
  // Capitalised words may be names or tools. Leave them and links alone.
  const prose = text.replace(/\S*(?:https?:\/\/|www\.|@)\S*/gi, ' ');
  const tokens = Array.from(prose.matchAll(/(?<![\p{L}\p{M}\p{N}_'’\p{Pd}])[a-z]+(?![\p{L}\p{M}\p{N}_'’\p{Pd}]|\.[\p{L}\p{N}])/gu), m => m[0]);
  return [...new Set(tokens)].filter(word => TYPOS.has(word) && !ignore.has(word));
}

export function scoreResume(input: ScoreInput, source: 'builder' | 'pdf' = 'builder') {
  const fixes: StrengthFix[] = [];
  const lose = (category: Category, points: number, message: string) => fixes.push({ category, points, message });
  const { reading } = input;

  if (!reading.selectableText) lose('readable', 10, 'Export the resume as a PDF with selectable text so the whole page can be read.');
  if (!reading.singleColumn) lose('readable', 10, 'Two columns are riskier for ATS (hiring software). Choose one column to keep the sections in order.');
  if (reading.hasTable) lose('readable', 10, source === 'pdf' ? 'List your qualifications on separate lines in Education, without a table.' : 'Switch to a template without an Education table, such as Overleaf Classic.');

  const missing = (field: string, fix: string) => source === 'pdf' ? 'We could not find ' + field + '. ' + fix : fix;
  if (!input.name.trim()) lose('complete', 4, source === 'pdf' ? missing('a name', 'Make sure your name is easy to read at the top.') : 'Add your name in Contact.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    lose('complete', 4, source === 'pdf' ? missing('an email address', 'Check that your email address is visible near your name.')
      : input.email.trim() ? 'Check the email address in Contact.' : 'Add your email address in Contact.');
  }
  if (input.phone.replace(/\D/g, '').length < 10) {
    lose('complete', 4, source === 'pdf' ? missing('a phone number', 'Check that your phone number is visible near your name.')
      : input.phone.trim() ? 'Check the phone number in Contact.' : 'Add your phone number in Contact.');
  }
  const education = input.education.find(e => e.degree.trim() || e.school.trim());
  if (!education?.degree.trim()) lose('complete', 2, source === 'pdf' ? missing('your qualification', 'Check that it is listed under Education.') : 'Add your current or latest qualification in Education.');
  if (!education?.school.trim()) lose('complete', 2, source === 'pdf' ? missing('your school or college', 'Check that it is listed with your qualification under Education.') : 'Add the school or college for that qualification in Education.');
  if (!input.skills.some(s => s.trim())) lose('complete', 2, source === 'pdf' ? missing('a Skills list', 'Check that your skills have a clear Skills heading.') : 'List a skill you can use in Skills.');
  if (!input.example && !input.lines.some(l => l.kind === 'bullet' && l.text.trim())) {
    lose('complete', 2, source === 'pdf' ? missing('an example of your work', 'Check for a clear heading like Projects or Work Experience. Class or volunteer work counts.')
      : 'Add one real example of your work in Projects, Achievements or Positions of Responsibility. Class or volunteer work counts.');
  }

  const bullets = input.lines.filter(l => l.kind === 'bullet' && l.text.trim()).map(assessBullet);
  const strongest = bullets.sort((a, b) => b.count - a.count).slice(0, 2);
  for (const { line, action, work, detail } of strongest) {
    if (!action) lose('bullets', 5, `Start ${line.location} with an action word that describes what you did.`);
    if (!work) lose('bullets', 5, `In ${line.location}, name the specific task or thing you worked on.`);
    if (!detail) lose('bullets', 5, `In ${line.location}, add a real detail about how you did the work, who it was for, or what came out of it.`);
  }
  for (let i = strongest.length; i < 2; i++) {
    const place = input.example ?? 'in Projects, Achievements or Positions of Responsibility';
    const which = i === 0 ? 'a first' : 'a second';
    const found = i === 0 ? 'a first bullet' : 'a second bullet';
    lose('bullets', 15, source === 'pdf' ? missing(found + ' ' + place, 'Use a clear bullet and describe what you did.')
      : 'Write ' + which + ' bullet ' + place + ' about something you did. Say what you did and add a detail you can explain.');
  }

  const overflow = reading.overflowLines ?? estimatedOverflow(input.text);
  if (overflow > 0) {
    const retained = new Set(strongest.map(b => b.line));
    const otherLines = input.lines.filter(line => !retained.has(line));
    const longest = otherLines.reduce<ScoreLine | undefined>((a, b) => !a || b.text.length > a.text.length ? b : a, undefined);
    const target = longest ? `Start with ${longest.location}.` : 'Start with extra details in Education or Skills.';
    const reason = reading.overflowLines === undefined ? 'To help fit one page, cut details that matter least for this job.' : 'To fit one page, cut details that matter least for this job.';
    lose('length', Math.min(10, Math.ceil(overflow / 3)), `${reason} ${target}`);
  }
  const longBullets = input.lines.filter(line => line.kind === 'bullet' && (words(line.text).length > 30 || /\S{81}/u.test(line.text)));
  for (const line of longBullets.slice(0, 5)) {
    lose('length', 1, `Shorten ${line.location} by cutting extra words. Keep what you did and how or why it mattered.`);
  }

  const ignore = new Set(words([input.name, ...input.education.map(e => e.school), ...input.skills, ...(input.spellingIgnore ?? [])].join(' ').toLowerCase()));
  let spellingPoints = 5;
  for (const line of input.lines) {
    for (const typo of typosIn(line.text, ignore).slice(0, spellingPoints)) {
      lose('length', 1, `Change “${typo}” to “${TYPOS.get(typo)}” in ${line.location}.`);
      spellingPoints--;
    }
    if (spellingPoints === 0) break;
  }

  const categories = STRENGTH_CATEGORIES.map(category => ({
    ...category, score: category.max - fixes.filter(fix => fix.category === category.id).reduce((n, fix) => n + fix.points, 0),
  }));
  return { score: categories.reduce((n, category) => n + category.score, 0), categories, fixes };
}
