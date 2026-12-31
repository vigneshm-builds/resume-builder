import { expect, it } from 'vitest';
import { assemble, classify, ordered, splitGroup } from '../src/pdf/importWords';
import { store } from '../src/data/store';
import { headingKind } from '../src/pdf/headings';

it('keeps dates, marks, links and bullet text through a save', () => {
  const groups = classify(['Jane Miller','https://example.org/a?q=1','Education','B.Sc.','College 8.30 May 2022 - Jul 2025','Projects','Map 01/25','• Made maps.']);
  const r = store.parse(JSON.stringify(assemble(groups)))!;
  expect(r.education[0]).toMatchObject({ degree: 'B.Sc.', school: 'College 8.30', start: '2022-05', end: '2025-07' });
  expect(r.basics.site).toBe('https://example.org/a?q=1');
  expect(r.projects[0]).toMatchObject({title:'Map 01/25', bullets:['Made maps.']});
});
it('requires an explicit decision on uncertain text', () => {
  const groups = classify(['Aswin','References','On request']);
  expect(() => assemble(groups)).toThrow(/Please check/);
  groups[1].target = 'omit';
  expect(assemble(groups).basics.name).toBe('Aswin');
});
it('reads separate columns downwards or refuses ambiguous order', () => {
  const col = (x:number, labels:string[]) => labels.map((text,i) => ({x,y:100-i*15,end:x+80,size:10,text}));
  const left = col(25,['Skills','Excel','Word']);
  expect(ordered([...left,...col(270,['Projects','Map','Notes'])],500,true)).toEqual(['Skills','Excel','Word','','Projects','Map','Notes']);
  expect(() => ordered(left,500,true)).toThrow(/together/);
});
it('splits a mixed block without guessing where the second part belongs', () => {
  const group = classify(['Education','College 8.50','May 2026','Worked at Example'])[0];
  const parts = splitGroup(group,group.text.indexOf('Worked'));
  expect(parts.map(p => p.text).join('\n')).toBe(group.text);
  expect(parts[1].target).toBe('check');
  expect(classify(['Projects','Map','COMMUNITY SERVICE','Mentored students']).at(-1)?.target).toBe('check');
});
it('retains repeated skill sections and flags duplicate contacts', () => {
  expect(assemble(classify(['Skills','SQL','Skills','Excel'])).skills[0].items).toEqual(['SQL','Excel']);
  expect(classify(['one@example.com','two@example.com'])[1].target).toBe('check');
});

/** Lines of a page: x, y, words and where they end */
const page = (rows: [number, number, string, number?][], size = 10) => rows.map(([x, y, text, end]) => ({ x, y, text, size, end: end ?? x + text.length * 5 }));
const imported = (rows: [number, number, string, number?][]) => assemble(classify(ordered(page(rows), 600, false)));

it('keeps a wrapped bullet, a job and its date together', () => {
  const r = imported([
    [40, 700, 'Experience'],
    [40, 685, 'Example Labs, Chennai'], [470, 685, 'May - July 2026', 560],
    [48, 670, '•'], [57, 670, 'Checked sensor readings from two test boards and wrote down every value for the', 560],
    [57, 658, 'final report.'],
    [48, 646, '•'], [57, 646, 'Repaired a test bench.'],
    [40, 630, 'Example Motors'], [470, 630, 'Sep. 2025', 560],
    [48, 615, '•'], [57, 615, 'Wired a control panel.'],
  ]);
  expect(r.experience).toMatchObject([
    { title: 'Example Labs, Chennai', start: '2026-05', end: '2026-07', bullets: ['Checked sensor readings from two test boards and wrote down every value for the final report.', 'Repaired a test bench.'] },
    { title: 'Example Motors', end: '2025-09', bullets: ['Wired a control panel.'] },
  ]);
});
it('reads long lines set in from the title as bullets when their symbol has no letter', () => {
  const r = imported([
    [35, 700, 'Projects'], [35, 685, 'Museum tickets'],
    [60, 670, 'Built a page where visitors choose a time and a language.'], [60, 655, 'Tested it with twelve visitors at the front desk.'],
    [35, 640, 'Bank ledger'], [60, 625, 'Wrote a small program that records each payment.'],
  ]);
  expect(r.projects.map(p => [p.title, p.bullets.length])).toEqual([['Museum tickets', 2], ['Bank ledger', 1]]);
});
it('makes one entry for each college and school', () => {
  const r = assemble(classify(['Education', 'Example College of Nursing   Madurai', 'B.Sc. Nursing   2022 - 2026', '• CGPA: 8.4 / 10', 'Hill View School', 'Class XII: 91%   June 2022']));
  expect(r.education).toMatchObject([
    { school: 'Example College of Nursing', place: 'Madurai', degree: 'B.Sc. Nursing', start: '2022', end: '2026', score: 'CGPA: 8.4 / 10' },
    { school: 'Hill View School', degree: 'Class XII: 91%', end: '2022-06' },
  ]);
});
it('leaves a date in the words when storing it would change it', () => {
  const [p] = assemble(classify(['Projects', 'Map 01/25', 'Aug 2023 – Aug 2027 (Expected)', 'Hackathon 2025', '• Made maps.'])).projects;
  expect(JSON.stringify(p)).toMatch(/Map 01\/25.*Aug 2023 – Aug 2027 \(Expected\).*Hackathon 2025/);
  expect(p.end).toBe('');
});
it('takes a symbol-font code as a bullet', () => {
  expect(assemble(classify(['Projects', 'Map', '\u0088 Made maps.', '\uf0b7Checked them.'])).projects[0].bullets).toEqual(['Made maps.', 'Checked them.']);
});
it('sorts a row of contact details and skill labels', () => {
  const groups = classify(['Vignesh Kumar', '(+91) 90000 00000 | vignesh@example.com | linkedin.com/in/vignesh-example', 'Skills', 'Languages: C, Python (NumPy, Pandas)', 'Tools: Git']);
  expect(groups.some(g => g.target === 'check')).toBe(false);
  const r = assemble(groups);
  expect(r.basics).toMatchObject({ phone: '(+91) 90000 00000', email: 'vignesh@example.com', linkedin: 'linkedin.com/in/vignesh-example' });
  expect(r.skills).toMatchObject([{ label: 'Languages', items: ['C', 'Python (NumPy, Pandas)'] }, { label: 'Tools', items: ['Git'] }]);
});
it('carries a section over the page and sets the page number aside', () => {
  const first = classify(['Jane Miller', 'Projects', 'Garden plan', '• Measured the site.']);
  const second = classify(['• Drew the beds.', 'Page 2 of 2'], first);
  expect(assemble(first).projects[0].bullets).toEqual(['Measured the site.', 'Drew the beds.']);
  expect(second.map(g => g.target)).toEqual(['check']);
});
it('still sees a heading that joins certificates with something else', () => {
  expect(headingKind('Certifications & Presentations')).toBe('credentials');
  expect(headingKind('Awards and Scholarships')).toBe('activities');
  expect(headingKind('Training and Placement Cell')).toBeUndefined();
});
