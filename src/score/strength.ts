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

// Nobody proves a spoken language in a project line.
const spoken = /^(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|bangla|gujarati|punjabi|urdu|odia|oriya|assamese|konkani|kashmiri|sindhi|nepali|manipuri|maithili|tulu|sanskrit|arabic|french|german|spanish|portuguese|italian|russian|japanese|korean|mandarin|chinese)(?![\p{L}\p{N}])/u;

const soft = /^(?:team[ -]?work|team (?:leadership|coordination)|leadership|communication(?: skills)?|time management|problem solving|adaptability|collaboration|attention to detail|negotiation|interpersonal skills|working under pressure)$/i;
const numberWords = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|million|crore)\s+\p{L}/iu;

const set = (list: string) => new Set(list.trim().split(/\s+/));
const TRAITS = set(`hard hardworking honest dedicated punctual motivated self sincere team player quick fast learner reliable passionate diligent
  good great excellent strong positive attitude communication skills skill nature person ability confident creative smart working ethic
  interpersonal leadership flexible adaptable responsible disciplined enthusiastic learning learn eager problem solving solver multitasking very`);
const JARGON = set(`synergy synergies synergise synergize synergising synergizing synergised innovative innovation dynamic results-driven result-oriented
  strategic impactful cutting-edge cutting edge world-class transformative high-impact paradigm paradigms holistic seamless robust proactive
  transformation next-generation state-of-the-art game-changing best-in-class`);
const FILLER = set(`spearheaded increased leveraged leveraging drove driving delivered achieved implemented enhanced optimised optimized maximise maximize
  maximised maximized revenue growth solution solutions initiative initiatives result results driven impact organisation organization business value
  success excellence efficiency new key multiple`);
const VAGUE = set(`completed finished done did gained got learned learnt project projects task tasks work assignment assignments knowledge experience
  successfully successful good great nice well many lot lots thing things new skills skill basic all given time real life valuable practical`);

// Look for lines that say nothing about the work. An unknown word is never an error by itself.
function emptyReason(text: string) {
  if (/^lorem ipsum\b/i.test(text)) return 'Replace the placeholder text with something you did.';
  const plain = text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu) ?? [];
  const letters = plain.filter(w => /\p{L}/u.test(w));
  // Capitals are left alone because they are often names, units or short forms.
  const mash = letters.filter(w => /^(?:asdf\w*|qwer\w*|zxcv\w*|abc|xyz|blah|(\p{Ll})\1{2,}|[b-df-hj-np-tv-xz]{5,})$/u.test(w));
  if (mash.length > 1 && mash.length * 2 >= letters.length) return 'Replace the placeholder text with something you did.';
  if (letters.length > 3 && new Set(letters.map(w => w.toLowerCase())).size * 2 <= letters.length && letters.length < 12)
    return 'Replace the repeated words with something you did.';
  const words = useful(text);
  if (!words.length || /\d/.test(text) && !words.some(w => JARGON.has(w))) return;
  if (/^(?:good at|proficient in|skilled in) [\w+#.-]+(?: [\w+#.-]+)?[.!]*$/i.test(text) || words.every(w => TRAITS.has(w) || w.split('-').every(part => TRAITS.has(part))))
    return 'Describe a task where you used this strength.';
  if (words.filter(w => JARGON.has(w)).length > 1 && words.every(w => JARGON.has(w) || FILLER.has(w)))
    return 'Name the specific change you made and how it helped.';
  if (words.length > 1 && words.every(w => VAGUE.has(w))) return 'Say what you made, found or learned.';
}

// Every trade has its own verbs, such as titrated or cooked. Trust a past tense that is not a description of the person.
const pastVerb = /^(?!(?:dedicated|motivated|skilled|experienced|interested|advanced|need|talented|detailed|related|required|determined|focused|organi[sz]ed|disciplined|committed|qualified|certified|educated|red|speed|seed|feed|bed|shed|medical|unlimited|limited|assorted|varied|based|named|called|used)$)\p{L}{2,}ed$/iu;

function assessBullet(line: ScoreLine) {
  // A spelling mistake costs a spelling point. It should not change the credit for the work described.
  const text = line.text.replace(/\b[a-z]+\b/g, token => TYPOS.get(token) ?? token);
  const reason = emptyReason(text.trim());
  const start = /^\s*(?:I\s+)?(\p{L}+)/iu.exec(text);
  const action = !/^(?:I )?(?:worked on|responsible for)\b/i.test(text) && start !== null && (ACTION_WORDS.has(start[1].toLowerCase()) || pastVerb.test(start[1]));
  const task = action ? text.slice(start[0].length) : text;
  const work = useful(task).length >= 2;
  const detailPhrase = DETAIL_PHRASES.exec(text);
  const detail = work && (measurement.test(text) || numberWords.test(text) || OUTCOME_PHRASES.test(text)
    || (detailPhrase !== null && useful(text.slice(detailPhrase.index)).length >= 1));
  const tokens = words(text.toLowerCase());
  return { line, reason, action, work, detail, tokens, terms: new Set(tokens), opening: start?.[1].toLowerCase() ?? '', count: reason ? 0 : Number(action) + Number(work) + Number(detail) };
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
  const hints: string[] = [];
  const fixes: StrengthFix[] = [];
  const targets = new Map<StrengthFix, ScoreLine | string>();
  let remaining = 30;
  function lose(category: Category, points: number, message: string, target?: ScoreLine | string) {
    if (category === 'bullets') {
      points = Math.min(points, remaining);
      remaining -= points;
    }
    if (!points) return;
    const fix = { category, points, message };
    fixes.push(fix);
    if (target) targets.set(fix, target);
  }
  const { reading } = input;

  if (!reading.selectableText) lose('readable', 10, 'Export the resume as a PDF with selectable text so the whole page can be read.', 'template');
  if (!reading.singleColumn) lose('readable', 10, 'Two columns are riskier for ATS (hiring software). Choose one column to keep the sections in order.', 'template');
  if (reading.hasTable) lose('readable', 10, source === 'pdf' ? 'List your qualifications on separate lines in Education, without a table.' : 'Switch to a template without an Education table, such as Overleaf Classic.', 'template');

  const missing = (field: string, fix: string) => source === 'pdf' ? 'We could not find ' + field + '. ' + fix : fix;
  if (!input.name.trim()) lose('complete', 4, source === 'pdf' ? missing('a name', 'Make sure your name is easy to read at the top.') : 'Add your name in Contact.', 'name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    lose('complete', 4, source === 'pdf' ? missing('an email address', 'Check that your email address is visible near your name.')
      : input.email.trim() ? 'Check the email address in Contact.' : 'Add your email address in Contact.', 'email');
  }
  if (input.phone.replace(/\D/g, '').length < 10) {
    lose('complete', 4, source === 'pdf' ? missing('a phone number', 'Check that your phone number is visible near your name.')
      : input.phone.trim() ? 'Check the phone number in Contact.' : 'Add your phone number in Contact.', 'phone');
  }
  const education = input.education.find(e => e.degree.trim() || e.school.trim());
  if (!education?.degree.trim()) lose('complete', 2, source === 'pdf' ? missing('your qualification', 'Check that it is listed under Education.') : 'Add your current or latest qualification in Education.', 'degree');
  if (!education?.school.trim()) lose('complete', 2, source === 'pdf' ? missing('your school or college', 'Check that it is listed with your qualification under Education.') : 'Add the school or college for that qualification in Education.', 'school');
  if (!input.skills.some(s => s.trim())) lose('complete', 2, source === 'pdf' ? missing('a Skills list', 'Check that your skills have a clear Skills heading.') : 'List a skill you can use in Skills.', 'skills');
  if (!input.example && !input.lines.some(l => l.kind === 'bullet' && l.text.trim())) {
    lose('complete', 2, source === 'pdf' ? missing('an example of your work', 'Check for a clear heading like Projects or Work Experience. Class or volunteer work counts.')
      : 'Add one real example of your work in Projects, Achievements or Positions of Responsibility. Class or volunteer work counts.', 'example');
  }

  const bullets = input.lines.filter(l => l.kind === 'bullet' && l.text.trim()).map(assessBullet);
  if (bullets.some(b => [...b.line.text.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)].some(m => Number(m[1]) >= 200)))
    hints.push('Be ready to explain the large percentage, including the starting value and how you calculated the change.');
  if (input.skills.some(skill => soft.test(skill.trim())))
    hints.push('If you can, show a time you used a people skill. The exact wording does not cost points.');
  // Only distinct work earns credit. An extra copy cannot fill an empty slot.
  const distinct: typeof bullets = [];
  const repeats: typeof bullets = [];
  for (const bullet of bullets) {
    const terms = bullet.terms;
    const duplicate = distinct.some(other => {
      const previous = other.terms;
      const shared = [...previous].filter(word => terms.has(word)).length;
      return shared >= .8 * Math.max(terms.size, previous.size);
    });
    (duplicate ? repeats : distinct).push(bullet);
  }
  const strongest = [...distinct].sort((a, b) => b.count - a.count).slice(0, 2);
  for (const { line, action, work, detail, reason } of strongest) {
    if (reason) {
      lose('bullets', 15, line.location + ': ' + reason, line);
      continue;
    }
    if (!action) lose('bullets', 5, `Start ${line.location} with an action word that describes what you did.`, line);
    if (!work) lose('bullets', 5, `In ${line.location}, name the specific task or thing you worked on.`, line);
    if (!detail) lose('bullets', 5, `In ${line.location}, add a real detail about how you did the work, who it was for, or what came out of it.`, line);
  }
  for (let i = strongest.length; i < 2; i++) {
    const place = input.example ?? 'in Projects, Achievements or Positions of Responsibility';
    const which = i === 0 ? 'a first' : 'a second';
    const found = i === 0 ? 'a first bullet' : 'a second bullet';
    lose('bullets', 15, source === 'pdf' ? missing(found + ' ' + place, 'Use a clear bullet and describe what you did.')
      : 'Write ' + which + ' bullet ' + place + ' about something you did. Say what you did and add a detail you can explain.', 'example');
  }

  for (const { line } of repeats) {
    lose('bullets', 3, `Replace ${line.location} with a different example. It repeats another line.`, line);
  }
  const openings = new Map<string, number>();
  for (const item of distinct) {
    const { line, opening, tokens, detail, action } = item;
    if (item.reason) {
      if (!strongest.includes(item)) lose('bullets', 2, line.location + ': ' + item.reason, line);
      continue;
    }
    const uses = (openings.get(opening) ?? 0) + 1;
    openings.set(opening, uses);
    if (action && uses > 2) lose('bullets', 1, `You often start with “${opening}”. Choose a more specific verb for ${line.location}.`, line);
    if (tokens.length < 3) lose('bullets', 1, `Expand ${line.location} so the reader knows what you did.`, line);
    if (!strongest.includes(item)) {
      if (!action) lose('bullets', 1, `Start ${line.location} with what you actually did.`, line);
      if (!detail) lose('bullets', 1, `Add a method or outcome to ${line.location}.`, line);
    }
  }

  const evidence = [...distinct.filter(b => !b.reason).map(b => b.line.text), ...(input.tools ?? [])].join('\n').toLowerCase();
  if (distinct.length) {
    // A letter inside another word does not demonstrate C or R.
    const unsupported = input.skills.filter(skill => {
      const term = skill.trim().toLowerCase();
      if (!term || spoken.test(term) || soft.test(term)) return false;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return !new RegExp(`(?<![\\p{L}\\p{N}+#])${escaped}(?![\\p{L}\\p{N}+#])`, 'u').test(evidence);
    });
    for (const skill of unsupported.slice(0, 3)) {
      lose('complete', 1, `Skills lists “${skill}”. Check the wording or show where you used it if you can.`, 'skill:' + skill);
    }
  }
  const valid: NonNullable<ScoreInput['periods']> = [];
  let datePoints = 3;
  for (const period of input.periods ?? []) {
    if (!datePoints) break;
    const { start, end, label, group, id } = period;
    if (!start || !end) continue;
    const target = 'date:' + (id ?? label);
    if (start.slice(0, 4) > end.slice(0, 4) || (start.length === end.length && start > end)) {
      lose('length', 1, `Check “${label}”. ${start} starts after ${end}.`, target);
      datePoints--;
      continue;
    }
    const clash = valid.find(p => p.group === group && p.start < end && start < p.end);
    if (clash) {
      lose('length', 1, `Check “${label}” dates. They overlap “${clash.label}”. Keep both if you did them together.`, target);
      datePoints--;
    }
    valid.push(period);
  }

  const overflow = reading.overflowLines ?? estimatedOverflow(input.text);
  if (overflow > 0) {
    const retained = new Set(strongest.map(b => b.line));
    const otherLines = input.lines.filter(line => !retained.has(line));
    const longest = otherLines.reduce<ScoreLine | undefined>((a, b) => !a || b.text.length > a.text.length ? b : a, undefined);
    const target = longest ? `Start with ${longest.location}.` : 'Start with extra details in Education or Skills.';
    const reason = reading.overflowLines === undefined ? 'To help fit one page, cut details that matter least for this job.' : 'To fit one page, cut details that matter least for this job.';
    lose('length', Math.min(7 + datePoints, Math.ceil(overflow / 3)), `${reason} ${target}`, longest);
  }
  const longBullets = input.lines.filter(line => line.kind === 'bullet' && (words(line.text).length > 30 || /\S{81}/u.test(line.text)));
  for (const line of longBullets.slice(0, 5)) {
    lose('length', 1, `Shorten ${line.location} by cutting extra words. Keep what you did and how or why it mattered.`, line);
  }

  const ignore = new Set(words([input.name, ...input.education.map(e => e.school), ...input.skills, ...(input.spellingIgnore ?? [])].join(' ').toLowerCase()));
  let spellingPoints = 5;
  for (const line of input.lines) {
    for (const typo of typosIn(line.text, ignore).slice(0, spellingPoints)) {
      lose('length', 1, `Change “${typo}” to “${TYPOS.get(typo)}” in ${line.location}.`, line);
      spellingPoints--;
    }
    if (spellingPoints === 0) break;
  }

  const categories = STRENGTH_CATEGORIES.map(category => ({
    ...category, score: category.max - fixes.filter(fix => fix.category === category.id).reduce((n, fix) => n + fix.points, 0),
  }));
  return { score: categories.reduce((n, category) => n + category.score, 0), categories, fixes, targets, hints };
}
