import { missingBasics } from '../src/data/advice';
import { students } from './student-cases';
import { fromResume } from '../src/score/input';
import { expect, it } from 'vitest';
import type { ScoreInput } from '../src/score/input';
import { scoreResume } from '../src/score/strength';

// Expected order before calibration, weakest first. Ties within a band are fine.
const cases = [
  ['Arts', 'Writing'],
  ['Commerce', 'Excel', 'Worked on stuff'],
  ['Civil', 'AutoCAD', 'Responsible for bridge drawings'],
  ['Nursing', 'Patient care', 'Recorded patient observations'],
  ['Law', 'Research', 'Drafted case briefs using court records'],
  ['Teaching', 'Lesson planning', 'Prepared lesson plans for primary pupils'],
  ['Design', 'Figma', 'Designed posters using Figma', 'Worked on stuff'],
  ['Physics', 'Excel', 'Recorded readings using Excel', 'Compared voltage readings'],
  ['Accounting', 'Excel', 'Reconciled invoices using Excel', 'Checked ledger balances'],
  ['Mechanical', 'CAD', 'Designed a chassis using CAD', 'Checked frame joints against drawings'],
  ['Computing', 'Python', 'Built an index using Python', 'Reduced search delays for librarians'],
  ['Journalism', 'Editing', 'Reviewed 12 articles for publication', 'Prepared an editing guide for reporters'],
];
function fixture([degree, skill, ...lines]: string[]): ScoreInput {
  return { name: 'Alex', email: 'alex@example.org', phone: '0000000000', education: [{ degree, school: 'Example College' }],
    skills: [skill], lines: lines.map((text, i) => ({ kind: 'bullet', text, location: 'line ' + (i + 1) })),
    text: lines.join('\n'), reading: { singleColumn: true, selectableText: true, hasTable: false } };
}
it('ranks first attempts through supported outcomes', () => {
  const scores = cases.map(row => scoreResume(fixture(row)).score);
  expect(scores).toEqual([68, 69, 79, 79, 84, 84, 85, 95, 95, 100, 100, 100]);
  expect(scores).toEqual([...scores].sort((a,b) => a-b));
});

it('never rewards an extra copy, even when there is just one strong bullet', () => {
  for (const row of cases) {
    const input = fixture(row);
    for (const line of input.lines) {
      const repeated = { ...input, lines: [...input.lines, line] };
      expect(scoreResume(repeated).score).toBeLessThanOrEqual(scoreResume(input).score);
    }
  }
});

it('flags a near copy and repeated verbs without demanding a number', () => {
  const input = fixture(['Design', 'CAD', 'Designed a steel chassis using CAD',
    'Designed a steel chassis using CAD tools', 'Designed brackets with slots for adjustment',
    'Designed a jig for checking bends']);
  const result = scoreResume(input);
  expect(result.fixes.map(f => f.message)).toEqual([
    expect.stringContaining('Replace line 2'), expect.stringContaining('verb for line 4'),
  ]);
  expect(result.score).toBe(96);
});

it('distinguishes concurrent study and work from conflicts within a section', () => {
  const input = fixture(cases[9]);
  const job = { group: 'experience', label: 'Workshop', start: '2024-03', end: '2024-08' };
  input.periods = [job, { ...job, group: 'education' }, { ...job, label: 'Factory' },
    { ...job, label: 'Training', end: '2023-12' }];
  expect(scoreResume(input).fixes.map(f => f.message)).toEqual([
    expect.stringContaining('Factory'), expect.stringContaining('Training'),
  ]);
});

it('does not mistake six copies of the same project for six examples', () => {
  const result = scoreResume(fromResume(students.lots));
  expect(result.categories.find(c => c.id === 'bullets')?.score).toBe(0);
  expect(result.fixes.some(f => f.message.includes('repeats another line'))).toBe(true);
  expect(result.fixes.reduce((sum, f) => sum + f.points, result.score)).toBe(100);
});

it('gives a first-year student a starting point', () => {
  const result = scoreResume(fromResume(students.first));
  expect(result.score).toBeLessThan(70);
  expect(result.fixes.some(f => f.message.includes('Class or volunteer work counts'))).toBe(true);
});

it('does not find short skill names inside longer words', () => {
  const input = fixture(['Computing', 'C', 'Designed a steel chassis using CAD', 'Checked components with a ruler']);
  input.skills = ['C', 'R', 'C++'];
  expect(scoreResume(input).fixes.map(f => f.category)).toEqual(['complete', 'complete', 'complete']);
  input.tools = ['C++, R'];
  expect(scoreResume(input).fixes.map(f => f.message)).toEqual([expect.stringContaining('“C”')]);
});

it('does not insist on a project when the student already describes volunteer work', () => {
  expect(missingBasics(students.first)).toContainEqual({ text: 'Describe a class task', step: 5 });
  expect(missingBasics({ ...students.first, positions: ['Organised a book drive for the library'] }).some(t => t.step === 5)).toBe(false);
});

it('does not ask for proof of spoken languages', () => {
  const input = fixture(['Computing', 'English', 'Designed a steel chassis using CAD', 'Checked components with a ruler']);
  input.skills = ['English', 'Tamil (native)', 'Hindi'];
  expect(scoreResume(input).fixes.filter(f => f.message.startsWith('Skills lists'))).toEqual([]);
});

// Ordered before changing the rules. Give every case the same documented tool.
const trustCases = [
  ['asdf qwer zxcv 5 things', 'lorem ipsum dolor sit amet 10 items'],
  ['Increased revenue by 500% by synergising innovative solutions', 'Spearheaded dynamic results-driven initiatives across the organisation'],
  ['Good at Excel', 'Hardworking and honest'],
  ['Trained two juniors to record sales correctly', 'Checked sales records against receipts'],
  ['Created a checklist so that trainees could verify orders', 'Sorted receipts by date to help auditors'],
  ['Grouped orders by date which let staff find duplicates', 'Recorded deliveries for the warehouse team'],
];
function trustInput(lines: string[]) {
  return { ...fixture(['Commerce', 'Excel', ...lines]), tools: ['Excel'] };
}
it('ranks honest work above placeholders, jargon and personal qualities', () => {
  const results = trustCases.map(lines => scoreResume(trustInput(lines)));
  const scores = results.map(r => r.score);
  console.log('Ordered scores', scores);
  expect(Math.max(...scores.slice(0, 3))).toBeLessThan(Math.min(...scores.slice(3)));
  expect(scores).toEqual([70, 70, 70, 100, 100, 100]);
  for (const result of results) expect(result.fixes.reduce((n, fix) => n + fix.points, result.score)).toBe(100);
});

it('offers guidance without charging for soft skills or unusually large percentages', () => {
  const input = trustInput(['Reduced waiting times for patients', 'Increased bookings by 500% using a new form']);
  input.skills = [...input.skills, 'Teamwork', 'Communication'];
  const result = scoreResume(input);
  expect(result.score).toBe(100);
  expect(result.hints).toEqual([expect.stringContaining('explain'), expect.stringContaining('people skill')]);
});
it('leaves unfamiliar names, tools and languages alone', () => {
  for (const name of ['Aswin', 'Tiruchirappalli', 'NaHCO3', 'XeLaTeX', 'தமிழ்', 'വിദ്യ', 'नमस्ते']) {
    const result = scoreResume(trustInput(['Recorded notes about ' + name + ' for classmates', 'Reviewed the notes with students']));
    expect(result.fixes).toEqual([]);
  }
});

it('gives empty lines no credit, whatever the wording', () => {
  for (const line of ['kjhkjh sdfsdf dsfsdf 3 sdfsdf', 'aaaa bbbb cccc 10 dddd', 'test test test 5 test', 'xyz abc def 10 items',
    'Team player with good communication skills', 'Leveraged cutting-edge paradigms to maximise holistic value',
    'Drove impactful transformation through strategic excellence', 'Gained good knowledge and experience']) {
    expect(scoreResume(fixture(['Computing', 'Excel', line, 'Checked components with a ruler'])).fixes.some(f => f.points === 15), line).toBe(true);
  }
});

it('accepts the verbs and names of every trade', () => {
  for (const line of ['Titrated KMnO4 against FeSO4 to find its strength', 'Cooked sambar and rasam for 200 guests',
    'Tested HTML and CSS pages for broken links', 'Drafted BBS and BOQ sheets for a G+2 house',
    'Designed a dynamic load rig for the innovative materials lab', 'Honest Tea stall survey with 40 students']) {
    const own = scoreResume(fixture(['Computing', 'Excel', line, 'Checked components with a ruler'])).fixes.filter(f => f.category === 'bullets');
    expect(own.every(f => f.points <= 5), line).toBe(true);
    if (!line.startsWith('Honest')) expect(own, line).toEqual([]);
  }
});
