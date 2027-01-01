import { PDFDocument } from 'pdf-lib';
import { expect, it, vi } from 'vitest';
import { readPdfData } from '../src/engine/pdf-data';
import { assemble, readWords } from '../src/pdf/importWords';
import { openPdf } from '../src/pdf/open';
import { store } from '../src/data/store';
import { fixture, jobs, projects, schools, layouts } from './two-column-fixtures';

vi.mock('../src/pdf/pdfjs', () => ({ loadPdfJs: () => import('pdfjs-dist/legacy/build/pdf.mjs') }));

it.each(layouts)('keeps whole entries and dates in a PDF with $name', async option => {
  const bytes = await fixture(option);
  expect(await readPdfData(bytes)).toBeNull();
  if (option.split) await expect(openPdf(bytes)).rejects.toMatchObject({ why: option.pages ? 'pages' : 'columns' });
  else expect((await openPdf(bytes)).kind).toBe('other');
  const groups = await readWords(bytes, !!option.split && !option.pages);
  const checks = groups.filter(g => g.target === 'check').map(g => g.text);
  expect(checks).toEqual(option.pages ? ['Aswin Walker', 'Page 2 of 2'] : []);
  const resume = assemble(groups.filter(g => g.target !== 'check'));
  expect(resume.basics).toMatchObject({ name: 'Aswin Walker', email: 'aswin@example.com', phone: '+1 202 555 0123', linkedin: 'linkedin.com/in/aswin-example' });
  expect(resume.experience.map(({ id, ...entry }) => entry)).toEqual(jobs.map(entry => ({ ...entry, place: '', tools: '', link: '' })));
  expect(resume.projects.map(({ id, ...entry }) => entry)).toEqual(projects.map(entry => ({ ...entry, org: '', place: '', link: '' })));
  expect(resume.education.map(({ id, ...entry }) => entry)).toEqual(schools.map(entry => ({ ...entry, place: '', score: '' })));
  expect(store.parse(JSON.stringify(resume))?.education).toEqual(resume.education);
  expect(resume.skills).toMatchObject([{ label: 'Languages', items: ['Python', 'Java'] }, { label: 'Tools', items: ['Excel', 'Git'] }]);
  expect(resume.achievements).toEqual(option.footer ? ['Won a team prize for explaining the design of a five-room greenhouse to visitors.'] : []);
}, 15_000);

it('sends ambiguous column text to review without combining it into entries', async () => {
  const doc = await PDFDocument.create(), page = doc.addPage();
  const left = ['Notes', 'Took attendance', 'Compiled the report'], right = ['Other work', 'Checked the boards', 'Repaired the switch'];
  for (const [i, text] of left.entries()) page.drawText(text, { x: 48, y: 730 - 17 * i, size: 11 });
  for (const [i, text] of right.entries()) page.drawText(text, { x: 322, y: 730 - 17 * i, size: 11 });
  const groups = await readWords(await doc.save(), true);
  expect(groups.every(g => g.target === 'check')).toBe(true);
  expect(groups.map(g => g.text)).toEqual([left.join('\n'), right.join('\n')]);
  expect(() => assemble(groups)).toThrow(/Please check/);
});

it('joins single words into lines before asking, and never across a gap', async () => {
  const doc = await PDFDocument.create(), page = doc.addPage();
  const put = (line: string, x: number, y: number) => { for (const word of line.split(' ')) { page.drawText(word, { x, y, size: 11 }); x += word.length * 6.4 + 3; } };
  ['Notes about work', 'Took attendance daily'].forEach((line, i) => put(line, 48, 730 - 17 * i));
  ['Other small jobs', 'Checked the boards'].forEach((line, i) => put(line, 322, 730 - 17 * i));
  const groups = await readWords(await doc.save(), true);
  expect(groups.map(g => g.text)).toEqual(['Notes about work\nTook attendance daily', 'Other small jobs\nChecked the boards']);
});

it('still edits a one-column PDF whose skills sit side by side', async () => {
  const doc = await PDFDocument.create(), page = doc.addPage([595, 842]);
  const put = (text: string, x: number, y: number, size = 10) => page.drawText(text, { x, y, size });
  put('Aswin Walker', 230, 790, 18); put('aswin@example.com', 245, 770);
  put('EDUCATION', 47, 730, 12); put('B.Tech in Information Technology, Example College of Engineering', 47, 714);
  put('PROJECTS', 47, 680, 12); put('Built a small web page that lists the books in the college library', 47, 664);
  put('Wrote the search box and tested it with twenty students in one week', 47, 650);
  put('SKILLS', 47, 616, 12); put('Technical Skills:', 47, 598); put('Soft Skills:', 304, 598);
  put('Programming Languages: Java, Python', 47, 582); put('Problem Solving', 304, 582);
  put('Web Development: HTML and CSS', 47, 568); put('Team Collaboration', 304, 568);
  put('Tools: GitHub and VS Code', 47, 554); put('Effective Communication', 304, 554);
  expect((await openPdf(await doc.save())).kind).toBe('other');
});
