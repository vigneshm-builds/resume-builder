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
  expect(groups.map(g => g.text)).toEqual([...left, ...right]);
  expect(() => assemble(groups)).toThrow(/Please check/);
});
