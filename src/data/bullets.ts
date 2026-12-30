import { clean } from './model';

/** Built-in verbs in groups, so grammar never depends on what the student types: [past, -ing form] */
export const ACTION_GROUPS: [string, [string, string][]][] = [
  ['Made', [['Built', 'building'], ['Designed', 'designing'], ['Developed', 'developing'], ['Created', 'creating'], ['Assembled', 'assembling'], ['Installed', 'installing'], ['Trained', 'training'], ['Wrote', 'writing']]],
  ['Made better', [['Improved', 'improving'], ['Automated', 'automating'], ['Redesigned', 'redesigning'], ['Fixed', 'fixing'], ['Simplified', 'simplifying'], ['Updated', 'updating']]],
  ['Studied or checked', [['Analysed', 'analysing'], ['Tested', 'testing'], ['Checked', 'checking'], ['Studied', 'studying'], ['Researched', 'researching'], ['Measured', 'measuring'], ['Inspected', 'inspecting'], ['Surveyed', 'surveying'], ['Compared', 'comparing']]],
  ['Ran or led', [['Led', 'leading'], ['Organised', 'organising'], ['Managed', 'managing'], ['Planned', 'planning'], ['Conducted', 'conducting'], ['Supervised', 'supervising'], ['Coordinated', 'coordinating'], ['Operated', 'operating'], ['Maintained', 'maintaining']]],
  ['Helped or explained', [['Assisted', 'assisting'], ['Supported', 'supporting'], ['Taught', 'teaching'], ['Presented', 'presenting'], ['Prepared', 'preparing'], ['Edited', 'editing'], ['Translated', 'translating'], ['Promoted', 'promoting']]],
];
export const ACTIONS = ACTION_GROUPS.flatMap(g => g[1]);
/** `join` is how the result follows the main line; `past` starts a line of its own. `lead: false` results never go first. */
export interface ResultType { id: string; label: string; past: string; ing: string; example: string; lead?: false }
export const RESULTS: ResultType[] = [
  { id: 'reduced', label: 'Reduced something', past: 'Reduced', ing: 'reducing', example: 'the weight by 12%' },
  { id: 'increased', label: 'Increased something', past: 'Increased', ing: 'increasing', example: 'sign-ups from 40 to 90' },
  { id: 'improved', label: 'Improved something', past: 'Improved', ing: 'improving', example: 'accuracy from 78% to 91%' },
  { id: 'used', label: 'Used by people', past: 'Used by', ing: 'used by', example: '200 students', lead: false },
  { id: 'saved', label: 'Saved time or money', past: 'Saved', ing: 'saving', example: '6 hours of work each week' },
  { id: 'achieved', label: 'Reached a level', past: 'Achieved', ing: 'achieving', example: '93% accuracy in testing' },
  { id: 'faster', label: 'Made it faster', past: 'Made it faster:', ing: 'so', example: 'pages load in under 2 seconds', lead: false },
  { id: 'handled', label: 'Handled an amount', past: 'Handled', ing: 'handling', example: '300 invoices each month', lead: false },
  { id: 'found', label: 'Found something out', past: 'Found that', ing: 'finding that', example: 'evening hours suit most readers', lead: false },
  { id: 'spotted', label: 'Found faults or errors', past: 'Found', ing: 'finding', example: '14 faults before release', lead: false },
  { id: 'cost', label: 'Kept the cost low', past: 'Kept the cost to', ing: 'at a cost of', example: '₹1,800', lead: false },
  { id: 'tested', label: 'Tested it for real', past: 'Tested it for', ing: 'tested for', example: '3 weeks on site', lead: false },
  { id: 'won', label: 'Won or ranked', past: 'Won', ing: 'winning', example: 'second place among 48 teams', lead: false },
  { id: 'attended', label: 'People came', past: 'Attended by', ing: 'attended by', example: '300 people', lead: false },
  { id: 'raised', label: 'Raised money', past: 'Raised', ing: 'raising', example: '₹45,000 for the school' },
  { id: 'viewed', label: 'People watched or read it', past: 'Viewed', ing: 'viewed', example: '8,000 times on YouTube', lead: false },
  { id: 'shipped', label: 'Released it', past: 'Released on', ing: 'and released it on', example: 'the Play Store', lead: false },
  { id: 'published', label: 'Published it', past: 'Published in', ing: 'and published it in', example: 'the college journal', lead: false },
  { id: 'presented', label: 'Presented it', past: 'Presented to', ing: 'and presented it to', example: 'the plant manager', lead: false },
];
export interface Answers { action: string; what: string; link: string; purpose: string; tools: string; partAction: string; part: string; result: string; detail: string }
export const emptyAnswers = (): Answers => ({ action: 'Built', what: '', link: 'that', purpose: '', tools: '', partAction: '', part: '', result: '', detail: '' });

const UNCOUNTABLE = /\b(software|hardware|research|equipment|content|data|firmware|maths|mathematics|physics|chemistry|science|english|history|accounts|music|yoga|documentation|material|machinery|stock|work|training)$/i;
/** These can also describe a thing ("automated attendance system"), so they only go when an article or number follows */
const MAYBE = ['Automated', 'Fixed', 'Managed', 'Planned', 'Improved', 'Simplified', 'Updated', 'Trained', 'Tested', 'Installed', 'Measured', 'Supported', 'Assisted', 'Maintained', 'Supervised', 'Coordinated', 'Redesigned', 'Edited'];
const SURE = ['made', 'analyzed', 'organized', ...ACTIONS.map(x => x[0]).filter(x => x !== 'Led' && !MAYBE.includes(x))];
const VERB = new RegExp(`^(?:i|we)\\s+(?:have\\s+)?|^(?:${SURE.join('|')})\\s+|^(?:${MAYBE.join('|')})\\s+(?=(?:a|an|the|my|our|\\d\\S*)\\s)`, 'i');
const LED = /^[Ll]ed\s+/; // not "LED display"

const strip = (s: string) => clean(s).replace(/[.;,\s]+$/, '');
/** Lowercase the first letter unless the word is a name or short form, such as "AutoCAD" or "IoT" */
function lowerFirst(s: string): string {
  const w = s.split(' ')[0];
  return /^[A-Z][a-z]*$/.test(w) && /^(?:The|A|An|My|Our|Some|New|Smart|Simple|Small|Mobile|Web|Online|Website|App|Model|System|Tool|Robot|Automatic|Digital|Weekly|Daily|Monthly)$/.test(w) ? s[0].toLowerCase() + s.slice(1) : s;
}
/** "attendance app" -> "an attendance app" */
export function withArticle(input: string): string {
  let s = strip(input);
  while (VERB.test(s) || LED.test(s)) s = s.replace(VERB, '').replace(LED, '');
  s = lowerFirst(s).replace(/^(?:my|our)\s+/i, '');
  if (!s || /^(?:a|an|the|some|two|three|four|five|six|seven|eight|nine|ten|several|many|\d[\d,]*)\s/i.test(s)) return s;
  if (/^(?:effects?|costs?|impact|role|use|working|behaviour|performance|causes?|importance|history|status)\s+of\s/i.test(s)) return `the ${s}`;
  const head = s.split(/\s(?:for|of|to|that|which|with|using|in|on|from|by|at)\s/i)[0];
  if (UNCOUNTABLE.test(head) || /[^s\W]s$/i.test(head) && !/(?:bus|lens|chassis|analysis|process|status|gas|campus)$/i.test(head)) return s;
  const first = s.split(/[\s-]/)[0];
  // Go by sound: "an hour", "a user guide", "an LED", "a UART driver"
  const an = /^[A-Z]{2,}s?$/.test(first) ? /^[AEFHILMNORSX]/.test(first) : /^(?:[aeiou]|hour|honest)/i.test(first) && !/^(?:uni|use|usa|eu|one|ur[aeiou])/i.test(first);
  return `${an ? 'an' : 'a'} ${s}`;
}
const purposePhrase = (s: string, link: string) => {
  const p = lowerFirst(strip(s)).replace(/^(?:it|which|that)\s+/i, '');
  return !p ? '' : /^(?:for|to)\s/i.test(p) ? ` ${p}` : ` ${link || 'that'} ${p}`;
};
const tools = (s: string) => {
  const t = strip(s).split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean);
  return t.length > 1 ? `${t.slice(0, -1).join(', ')} and ${t.at(-1)}` : t[0] ?? '';
};

/** Write 2-3 versions from the answers. Missing answers are left out, never filled in. */
export function draftBullets(a: Answers): string[][] {
  const what = withArticle(a.what);
  if (!what) return [];
  const action = ACTIONS.find(x => x[0] === a.action) ?? ACTIONS[0];
  const res = RESULTS.find(r => r.id === a.result);
  let detail = strip(a.detail);
  if (res) detail = detail.replace(new RegExp(`^(?:it\\s+(?:was\\s+)?)?(?:${res.past}|${res.ing})\\s+`, 'i'), '');
  const hasResult = !!(res && detail);
  const t = tools(a.tools), using = t ? ` using ${t}` : '', purpose = purposePhrase(a.purpose, a.link);
  const partAction = ACTIONS.find(x => x[0] === a.partAction), partText = lowerFirst(strip(a.part)).replace(VERB, '');
  const part = partAction && partText ? [`${partAction[0]} ${partText}`] : [];

  const drafts: string[][] = [];
  // 1. Everything in one line
  drafts.push([`${action[0]} ${what}${using}${hasResult ? `, ${res!.ing} ${detail}` : ''}`, ...part]);
  // 2. One idea per bullet
  if (purpose || hasResult) drafts.push([`${action[0]} ${what}${purpose}${purpose ? '' : using}`, ...part, ...(hasResult ? [`${res!.past} ${detail}`] : [])]);
  // 3. Result first
  if (hasResult && res!.lead !== false) drafts.push([`${res!.past} ${detail} by ${action[1]} ${what}${t ? ` with ${t}` : ''}`, ...part]);
  else if (purpose && using) drafts.push([`${action[0]} ${what}${purpose}, using ${t}`, ...part, ...(hasResult ? [`${res!.past} ${detail}`] : [])]);
  const seen = new Set<string>();
  return drafts.filter(d => { const k = d.join('|'); return !seen.has(k) && seen.add(k); });
}

/** Split pasted text into bullets */
export const splitPasted = (s: string) => s.split(/\r?\n|(?<=\S)\s+[•●▪]\s+/).map(clean).filter(Boolean);
