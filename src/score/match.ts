import { CASE_SENSITIVE_TERMS, KEYWORDS, qualifications, titles } from './keywords';

const WORD_EDGE = String.raw`[\p{L}\p{N}\p{M}_+#]`;
// Compile Unicode boundaries once, not once per alias.
const leftEdge = new RegExp(WORD_EDGE + '$', 'u');
const rightEdge = new RegExp('^' + WORD_EDGE, 'u');
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function variantPattern(variant: string) {
  const phrase = variant.split(/[\s\p{Pd}]+/u).map(escaped).join(String.raw`[ \p{Pd}]+`);
  const short = variant.length <= 2 ? String.raw`(?<![\p{L}\p{N}]\.)` : '';
  const suffix = variant === 'Go' ? String.raw`(?![ \p{Pd}](?:[Kk]arts?|[Tt]o|[Aa]head|[Ll]ive|[Tt]hrough|[Oo]ver)\b)` : variant === 'R' ? String.raw`(?! *& *D\b)` : '';
  const prefix = variant === 'ML' ? String.raw`(?<!\d )` : '';
  return new RegExp(`${short}${prefix}${phrase}${suffix}`, CASE_SENSITIVE_TERMS.has(variant) ? 'gu' : 'giu');
}

const token = /[\p{L}\p{N}\p{M}_+#]+/gu;
function lazyPattern(name: string) {
  let compiled: RegExp | undefined;
  return () => compiled ??= variantPattern(name);
}
const patterns = KEYWORDS.map(([word, ...variants]) => ({
  word, variants: [word, ...variants].map(name => ({
    name, first: name.toLowerCase().match(token)![0], pattern: lazyPattern(name),
  })),
}));

type Entry = typeof patterns[number];
const index = new Map<string, (Entry & { variant: Entry['variants'][number] })[]>();
for (const { word, variants } of patterns) for (const variant of variants) {
  const bucket = index.get(variant.first) ?? [];
  bucket.push({ word, variants, variant });
  index.set(variant.first, bucket);
}

const technicalCue = /\b(?:skills?|languages?|tools?|software|programming|proficiency|experience|competency|knowledge|grasp|develop\w*|code\w*|familiar\w*|train\w*|reports?|spreadsheets?|documents?|analysis|data)\b|\b(?:using|worked with|know|must know)$/i;
const shortContext = /\b(?:vitamin|grade|section|plan|option|form|category|type|class|schedule|phase|level|figure|part|group|project|Annexure)\s*$/i;
const canPeers = /\b(?:SPI|I2C|UART|LIN|Modbus|OBD|automotive|microcontrollers?|embedded|vehicle|protocols?|bus|transceivers?|frames?|J1939|CANopen)\b/i;

function meansSkill(variant: string, text: string, start: number, end: number) {
  if (variant === 'C' || variant === 'R') {
    return !shortContext.test(text.slice(Math.max(0, start - 20), start)) && !/[°]\s*$/.test(text.slice(Math.max(0, start - 3), start));
  }
  if (!['Go', 'CAN', 'Excel', 'Word', 'Node'].includes(variant)) return true;

  const left = text.slice(Math.max(0, start - 55), start);
  const right = text.slice(end, end + 55);
  const separateLeft = !left.trim() || /[,;\/|:•(]\s*$/.test(left);
  const separateRight = !right.trim() || /^\s*[,;\/|•)]/.test(right) || /^\.\s*$/.test(right);
  if (variant === 'Node') {
    if (/^\s+(?:(?:software|back[ -]?end|full[ -]?stack)\s+)?(?:developers?|engineers?|programmers?)\b/i.test(right)) return true;
    if (/\b(?:a|an|the|each|every|child|leaf|parent|root|sensor|graph|network|cluster|compute|tree|worker)\s+$/i.test(left)
      || /^\s+(?:ID|object|address|voltage|label|in the tree)\b/i.test(right)) return false;
    return (separateLeft && separateRight)
      || /\b(?:JavaScript|TypeScript|JS|React|Express|npm|backend|API|MERN|NestJS)\b/i.test(left + ' ' + right)
      || /\b(?:skills?|stack|tools?|languages?|using|in|with|know|knowledge of|experience in|experience with)\s*:?\s*$/i.test(left);
  }
  if (separateLeft && separateRight) return true;
  // A subject and verb after CAN or Go are common in job ad instructions.
  if (variant === 'CAN') return canPeers.test(left + ' ' + right)
    && !/^\s+(?:you|we|they|I|be|work|meet|help|handle|use|manage|support|do)\b/i.test(right);
  if (variant === 'Go') return (technicalCue.test(left) || /^\s+(?:language|programming|developer|engineer|code)\b/i.test(right))
    && !/^\s+(?:the|a|an|home|back|out|into|for|and\s+(?:get|find|look|see)|to)\b/i.test(right);
  if (variant === 'Excel' && /^\s+(?:at|in|by|as)\b/i.test(right)) return false;
  if (variant === 'Word' && (/\b(?:a|the|your|my|our|every|final|single|one)\s+$/i.test(left) || /^\s+(?:has it|of mouth|for word)\b/i.test(right))) return false;
  return technicalCue.test(left) || technicalCue.test(right)
    || /\b(?:with|in|use|used|learn|know|advanced|basic|intermediate)\s*$/i.test(left)
    || /^\s+(?:files?|skills?|formulas?|macros?|templates?|pivot tables|processing)\b/i.test(right)
    || /\b(?:Excel|Word|PowerPoint|Outlook|Microsoft Office)\b/i.test(left + ' ' + right);
}

function hits(text: string, variant: { name: string; pattern: () => RegExp }) {
  // matchAll uses its own search position, so repeating the same comparison gives the same result.
  return [...text.matchAll(variant.pattern())].filter(match => {
    const start = match.index, end = start + match[0].length;
    // Include both halves of a possible supplementary character.
    return !leftEdge.test(text.slice(Math.max(0, start - 2), start)) &&
      !rightEdge.test(text.slice(end, end + 2)) && meansSkill(variant.name, text, start, end);
  });
}

function normalise(text: string) {
  return text.normalize('NFKC').replace(/\S*(?:https?:\/\/|www\.|@)\S*/gi, ' ').replace(/\s+/g, ' ');
}

/** Compare the job description against the resume text using a fixed keyword list. */
function compare(resumeText: string, description: string, spans: Span[] = []): { matched: string[]; missing: string[] } {
  const job = normalise(description), resume = normalise(resumeText);
  const tokens = new Set(job.toLowerCase().match(token));
  const resumeTokens = new Set(resume.toLowerCase().match(token));
  const mentions = [...tokens].flatMap(key => (index.get(key) ?? []).flatMap(entry =>
    hits(job, entry.variant).map(m => ({ entry, start: m.index, end: m.index + m[0].length })),
  ));
  mentions.sort((a, b) => a.start - b.start || b.end - a.end);
  const matched: string[] = [], missing: string[] = [], seen = new Set<string>();
  let end = -1;
  for (const mention of mentions) {
    if (mention.start < end) continue;
    end = mention.end;
    const { word, variants } = mention.entry;
    if (degrees.has(word)) spans.push({ word, start: mention.start, end });
    if (seen.has(word)) continue;
    seen.add(word);
    const found = variants.some(variant => resumeTokens.has(variant.first) && hits(resume, variant).length > 0);
    (found ? matched : missing).push(word);
  }
  return { matched, missing };
}

export function matchJob(resume: string, description: string) {
  return compare(resume, description);
}

type Span = { word: string; start: number; end: number };
function alternatives(line: string, spans: Span[]) {
  const groups: string[][] = [];
  spans.forEach(({ word, start }, i) => {
    const gap = i ? line.slice(spans[i - 1].end, start) : '';
    if (!i || !/^\s*\.?\s*(?:\/|or)\s*$/i.test(gap)) groups.push([]);
    groups[groups.length - 1].push(word);
  });
  return groups;
}

const degrees = new Set<string>(qualifications.map(([word]) => word));
const cue = /\b(required|essential|must(?: have)?|mandatory|preferred|desirable|optional|nice[ -]to[ -]have|a plus)\b/i;

const duty = /^(?:must |should |to )*(?:be|build|write|take|prepare|maintain|handle|assist|ensure|develop|manage|create|coordinate|conduct|perform|provide|help|lead|participate|collaborate|join|willing|able|ability|work (?:with|on|in|as|under|closely))\b/i;
const terms = /\b(?:insurance|lunch|bonus|allowance|accommodation|perks|incentives?|degree|diploma|graduates?|salary|lpa|ctc|shifts?|years?|location|batch|freshers?|apply|immediate(?:ly)?)\b/i;

export function assessJob(resume: string, description: string, education: string) {
  const skills = new Map<string, { found: boolean; priority: number }>();
  const roles = new Set<string>(), credentials = new Set<string>(), other = new Set<string>();
  const groups: string[][] = [];
  let section = 1;
  const parts = description.split(/\n|;|,?\s+(?=(?:required|essential|preferred|optional|nice[ -]to[ -]have)\s*:)/i)
    // One "must" speaks for its own sentence. "Required:" speaks for the rest of its line.
    .flatMap(row => row.split(/(?<=\p{Ll}{3}|%)\.\s+(?=\p{Lu})/u).map((line, i) => ({ line, starts: i === 0 })));
  let current = section;
  for (const { line, starts } of parts) {
    if (starts) current = section;
    const marker = line.match(cue);
    const priority = !marker ? current : /preferred|desirable|optional|nice|plus/i.test(marker[0]) ? 2 : 0;
    if (marker && /^\s*:/.test(line.slice(marker.index! + marker[0].length))) current = priority;
    if (marker && /^\s*:?\s*$/.test(line.replace(cue, ''))) section = priority;
    const spans: Span[] = [];
    const { matched, missing } = compare(resume, line, spans);
    groups.push(...alternatives(normalise(line), spans));
    for (const word of [...matched, ...missing]) {
      // "Contact HR" is who to call. Illustrator beside other design tools is the software.
      if (word === 'HR' && /\b(?:contact|call|whats ?app|email|mail|send|to|our|with) (?:the )?HR\b/i.test(line)) continue;
      const software = word === 'Illustrator' && /\b(?:adobe|photoshop|indesign|figma|canva|corel ?draw)\b/i.test(line);
      if (titles.has(word) && !software) roles.add(word);
      else if (degrees.has(word)) credentials.add(word);
      else if (!skills.has(word) || priority < skills.get(word)!.priority) {
        skills.set(word, { found: matched.includes(word), priority });
      }
    }
    const named = line.match(/(?:experience (?:with|in)|knowledge of)\s+((?:[^.;]|\.(?!\s|$))+)/i)?.[1];
    const point = line.match(/^\s*[-*•]\s*((?:[^.;]|\.(?!\s|$))+)/)?.[1];
    // A bullet that starts with a verb is a duty, and its pieces are not skills.
    const list = line.replace(/^\s*(?:(?:required|preferred|key|technical)\s+)?(?:skills?|tools?|requirements?|required|preferred)\s*(?::|\s[-–])\s*/i, '').trim();
    const plain = list.includes(',') && !duty.test(list) && !spans.length &&
      (matched.length + missing.length > 0 || /^(?:skills|tools)\s*:/i.test(line) || list.split(',').length >= 3);
    const candidate = named ?? (point && !duty.test(point) ? point : plain ? list : undefined);
    for (const phrase of candidate?.split(/,|\band\b/i) ?? []) {
      const value = phrase.replace(cue, '').trim().replace(/\.$/, '').trim();
      if (duty.test(value) || /\b(?:with|of|or|in|on|from|for|the|to|at|by|per|must|should|able|join|remote|hybrid|onsite|office based|work from home|full[ -]time|part[ -]time|contract basis|permanent|rotational|week|notice period|experience|salary|benefits|hiring|vacancy|available|near|across|flexible|working|preferred|excellent|good|strong|interested|send|call|visit|support the|report to|update|perform|willing|responsible|apply|plus|etc|weekends?|relocate|travel|days?|months?|hours?|pay|stipend|INR|USD|based|only|preferred|Chennai|Pune|Mumbai|Bangalore|Bengaluru|Delhi|Noida|Hyderabad|Kochi|India|Coimbatore|Kolkata|Jaipur|Indore|Ahmedabad|Trichy|Madurai|Tamil Nadu|Kerala|Karnataka|Gurgaon|Gurugram)\b|[₹$:@=]|\d{3}|^\d|[^\p{L}\p{N}+. #&/()-]/iu.test(value)
        || value.split(/\s+/).length > 5 || (plain && !named && !point && !/\s|[a-z][A-Z]|^[A-Z]{2,}|\d|(?:ing|ics|ware|tion|metry|graphy|js|CAD)$/u.test(value))) continue;
      if (value.length > 2 && value.length <= 70 && !terms.test(value) && !matchJob('', value).missing.length) other.add(value);
    }
  }
  const ordered = [...skills].sort((a, b) => a[1].priority - b[1].priority);
  const select = (found: boolean) => ordered.filter(([, item]) => item.found === found).map(([word]) => word);
  const qualifications = [...credentials].map(word => ({ word, found: matchJob(education, word).matched.includes(word) }));
  const satisfied = new Set(qualifications.filter(q => q.found).map(q => q.word));
  const educationChecks = qualifications.filter(q => q.found ||
    groups.some(group => group.includes(q.word) && !group.some(word => satisfied.has(word))));
  return {
    matched: select(true), missing: select(false), roles: [...roles], other: [...other],
    required: ordered.filter(([, item]) => item.priority === 0).map(([word]) => word),
    optional: ordered.filter(([, item]) => item.priority === 2).map(([word]) => word),
    qualifications, educationChecks,
  };
}
