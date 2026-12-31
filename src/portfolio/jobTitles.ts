import { BRANCHES } from '../data/branches';

export const jobSuggestions = (course: string | undefined) => course === 'other' ? undefined : BRANCHES.find(branch => branch.id === course)?.roles.slice(0, 3);

const normal = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const degrees = BRANCHES.flatMap(branch => branch.degrees.map(degree => ({ course: branch.id, degree: normal(degree) })))
  .sort((a, b) => b.degree.length - a.degree.length);

export function courseFromDegrees(printed: string[]): string | undefined {
  for (const degree of printed.map(normal)) {
    const match = degrees.find(d => ` ${degree} `.includes(` ${d.degree} `));
    if (match) return match.course;
  }
}

const explicit = /^(?:target (?:role|job)|job title|desired (?:position|role|job)|applying for)\s*:\s*/i;
const occupation = /\b(?:administrator|advocate|analyst|architect|assistant|associate|attorney|audiologist|chemist|clerk|consultant|coordinator|counsellor|counselor|developer|dietitian|draftsperson|educator|engineer|editor|graduate|illustrator|instructor|intern|journalist|lawyer|lecturer|librarian|manager|midwife|nurse|nutritionist|occupational therapist|operator|optometrist|paralegal|pharmacist|phlebotomist|photographer|physiotherapist|planner|programmer|psychologist|radiographer|researcher|scientist|scribe|specialist|statistician|student|surveyor|teacher|technician|technologist|tester|trainee|translator|writer|designer|dentist|doctor|receptionist|chef|worker|accountant|actuary|agronomist|bookkeeper|auditor|officer)\b(?:\s*\([\p{L} .-]{2,20}\))?$/iu;
const titleWords = new Set(BRANCHES.flatMap(branch => branch.roles).map(normal));

/** Return only a short line printed in the header. Course examples never populate this field. */
export function printedTitle(line: string): string {
  const value = line.replace(explicit, '').trim();
  if (!value || value.length > 72 || value.split(/\s+/).length > 8 || !/^[\p{L}\p{M} .&'’()\/-]+$/u.test(value)
    || /^(?:i am|i have|seeking|looking for|interested in|work at|about me)\b/i.test(value)
    || /\b(?:college|university|school of|institute|my|your|our)\b/i.test(value)) return '';
  return explicit.test(line) || occupation.test(value) || titleWords.has(normal(value)) ? value : '';
}
