export type HeadingKind = 'work' | 'project' | 'education' | 'skills' | 'summary' | 'activities' | 'credentials' | 'other';

const labels: [HeadingKind, RegExp][] = [
  ['work', /^(?:(?:professional|relevant|work|research|volunteer|clinical|practical|teaching) )?experiences?$|^(?:work|employment|career) history$|^(?:employment|internships?(?: experience)?|apprenticeships?|(?:industrial|practical|professional|vocational|clinical|internship) training|training|clinical (?:postings?|placements?|rotations?)|teaching practice|moot courts?|field (?:placements?|work)|professional practice|volunteer(?:ing| work| service)?)$/],
  ['project', /^(?:(?:academic|course|selected|personal|research|technical|engineering|independent|capstone|open source|key) )?projects?(?: work)?$|^(?:open source(?: contributions?)?|portfolio(?: projects?)?|capstones?)$/],
  ['education', /^(?:academic (?:background|details|record)|(?:academic )?qualifications?|academics|education(?:al)?(?: (?:background|details|history|qualifications?))?)$/],
  ['skills', /^(?:(?:(?:technical|professional|personal|key|core|relevant|soft|programming|digital|computer|areas? of) )*skills?(?: summary| set)?|tools(?: and technologies)?|technologies|technical proficiencies|competencies|languages(?: known)?|(?:technical )?strengths)$/],
  ['summary', /^(?:about(?: me)?|(?:(?:career|professional|personal|work|academic|profile) )?(?:objectives?|summary|profile))$/],
  ['activities', /^(?:(?:(?:academic|professional|personal|key|notable|other) )?(?:achievements?|awards?|honou?rs|activities|competitions?)|extra ?curricular(?: activities)?|co ?curricular(?: activities)?|leadership(?: experience| activities| roles)?|positions? of responsibility|involvement(?: and service)?)$/],
  ['credentials', /^(?:(?:professional|technical|academic|online|relevant) )?(?:certifications?|certificates?|courses|coursework|publications?|licen[cs]es?|training and certifications?|(?:paper )?presentations?|workshops?|conferences?|seminars?)$/],
  ['other', /^(?:research|(?:personal|contact|additional) details|details|declaration|references?|interests|hobbies|additional information)$/],
];

/** Match complete labels. A word such as "internship" in a title is insufficient. */
export function headingKind(text: string): HeadingKind | undefined {
  const label = text.toLowerCase().replace(/\s*:\s*$/, '').replace(/[-‐‑–]/g, ' ').replace(/\s+/g, ' ').trim();
  if (label.length > 85) return;
  const kind = (word: string) => labels.find(([, pattern]) => pattern.test(word))?.[0];
  const exact = kind(label);
  if (exact) return exact;
  const parts = label.split(/\s*(?:[\/&|]|\band\b)\s*/);
  if (parts.length < 2 || parts.length > 4) return;
  const kinds = parts.map(kind);
  // A mixed heading stays one section. Keep its first named subject unless it is generic.
  // "Awards and Scholarships" is still a list of awards.
  if ((kinds[0] === 'activities' || kinds[0] === 'credentials') && parts.every(p => p.split(' ').length < 3)) return kinds[0];
  if (kinds.every(k => k !== undefined)) return kinds.find(k => k !== 'other') ?? 'other';
}

export const boldFont = /bold|black|heavy|semi|demi|medium|cmbx|sfbx|bx\d/i;
