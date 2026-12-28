import { readFile } from 'node:fs/promises';
import * as js from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../src/data/samples';
import { layout } from '../src/engine/layout';
import { makePdf } from '../src/engine/pdf';
import { TEMPLATES, templateById } from '../src/engine/templates';
import { readPage } from '../src/pdf/read';
import { fromPdf } from '../src/portfolio/fromPage';
import { fromResume, newPortfolio } from '../src/portfolio/model';
import { fontsFor } from './helpers';

const load = async (f: string) => readPage(new Uint8Array(await readFile(`tests/files/${f}.pdf`)), js);

describe('a portfolio filled from a PDF', () => {
  it.each(['word-calibri', 'word-times'])('sorts the words of %s into the right parts', async file => {
    const p = fromPdf(await load(file));
    expect(p).toMatchObject({ name: 'Karthik Raman', email: 'karthik@example.com', github: 'https://github.com/karthikr', phone: '', resume: '' });
    expect(p.projects.map(i => [i.title, i.when, i.points.length])).toEqual([['Go-kart Chassis', 'Jan 2026', 2], ['Smart Irrigation Controller', 'Aug 2025', 1]]);
    expect(p.skills.map(g => [g.title, g.points])).toEqual([['Software', ['SolidWorks', 'ANSYS', 'AutoCAD', 'MATLAB']], ['Languages', ['English', 'Tamil', 'Hindi']]]);
    expect(p.education).toMatchObject([{ title: 'B.E. Mechanical Engineering', org: 'City College', when: '2022 – 2026', points: ['CGPA: 8.4/10'] }]);
  });
  it('keeps the chosen design', async () => {
    expect(fromPdf(await load('browser'), { ...newPortfolio(), design: 'summit', colours: 'winter' })).toMatchObject({ name: 'Neha Pillai', design: 'summit', colours: 'winter', projects: [{ title: 'UPI Use in Small Shops' }] });
  });
  // The PDF is read by its printed words, not by the resume stored inside it
  it.each(TEMPLATES.filter(t => !/two|side|column/i.test(JSON.stringify(t))).slice(0, 6).map((t, i) => [t.id, i] as const))('matches the resume behind the %s design', async (id, i) => {
    const samples = Object.values(SAMPLES), resume = { ...samples[i % samples.length], template: id }, style = templateById(id), fonts = await fontsFor(style);
    const got = fromPdf(await readPage(await makePdf(resume, layout(resume, style, fonts), fonts), js)), want = fromResume(resume);
    const seen = (list: typeof got.projects) => list.map(e => [e.title, e.when, e.points.length]);
    expect(seen(got.projects)).toEqual(seen(want.projects));
    expect(seen(got.experience)).toEqual(seen(want.experience));
    expect(got.projects.map(e => e.tools)).toEqual(want.projects.map(e => e.tools));
    expect(got.skills.map(e => [e.title, e.points])).toEqual(want.skills.map(e => [e.title, e.points]));
    expect(got.education.map(e => e.title)).toEqual(want.education.map(e => e.title));
    expect(got.awards).toHaveLength(want.awards.length);
  });
});
