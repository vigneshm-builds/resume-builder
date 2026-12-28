import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as js from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../src/data/samples';
import { store } from '../src/data/store';
import { layout } from '../src/engine/layout';
import { makePdf } from '../src/engine/pdf';
import { TEMPLATES, templateById } from '../src/engine/templates';
import { isDot, sections } from '../src/pdf/entries';
import { CannotEdit, readPage } from '../src/pdf/read';
import { spareWith } from '../src/pdf/spare';
import { noEdits, writePage } from '../src/pdf/write';
import { fromPage } from '../src/score/fromPage';
import { fromResume, type ScoreInput } from '../src/score/input';
import { scoreResume } from '../src/score/strength';
import { extract, fontsFor, readFont } from './helpers';

const load = async (file: string) => readPage(new Uint8Array(await readFile('tests/files/' + file + '.pdf')), js);
const bullets = (input: ScoreInput) => input.lines.filter(line => line.kind === 'bullet');
const spare = spareWith(readFont);

function total(input: ScoreInput) {
  const result = scoreResume(input, 'pdf');
  expect(result.fixes.reduce((sum, fix) => sum + fix.points, 0)).toBe(100 - result.score);
  for (const { id, max, score } of result.categories) {
    expect(result.fixes.filter(fix => fix.category === id).reduce((sum, fix) => sum + fix.points, 0)).toBe(max - score);
  }
  return result.score;
}

const kartBullets = [
  ['Designed a go-kart chassis for a student racing event using SolidWorks and ANSYS, reducing the weight by 12% while keeping a safety factor of 2.1 under full load', 'bullet 1 under “Go-kart Chassis”'],
  ['Led a team of 6 students and built the frame in 5 weeks', 'bullet 2 under “Go-kart Chassis”'],
  ['Built a soil sensor unit with Arduino that waters 40 plants automatically', 'bullet 1 under “Smart Irrigation Controller”'],
];

describe('uploaded PDFs', () => {
  it.each(['word-calibri', 'word-times'])('finds contact, education, skills and all three bullets in %s', async file => {
    const input = fromPage(await load(file));
    expect(input).toMatchObject({
      name: 'Karthik Raman', email: 'karthik@example.com', phone: '98765 43210',
      education: [{ degree: 'B.E. Mechanical Engineering', school: 'City College' }],
      skills: ['SolidWorks', 'ANSYS', 'AutoCAD', 'MATLAB', 'English', 'Tamil', 'Hindi'],
      reading: { hasTable: false },
    });
    expect(bullets(input)).toEqual(kartBullets.map(([text, location]) => ({ text, location, kind: 'bullet' })));
    expect(input.text.split('\n').slice(0, 4)).toEqual([
      'Karthik Raman', '98765 43210 | karthik@example.com | github.com/karthikr', 'Education',
      'B.E. Mechanical Engineering, City College | 2022 – 2026',
    ]);
    expect(input.spellingIgnore).toEqual(expect.arrayContaining(['Karthik Raman', 'City College', 'SolidWorks', 'Go-kart Chassis']));
    expect(total(input)).toBe(100);
  });

  it('finds contact, education, skills and both survey bullets in the browser PDF', async () => {
    const input = fromPage(await load('browser'));
    expect(input).toMatchObject({
      name: 'Neha Pillai', email: 'neha@example.com', phone: '98765 43210',
      education: [{ degree: 'B.Com.', school: 'City College, Kochi' }],
      skills: ['Excel', 'Tally Prime', 'Word', 'English', 'Malayalam', 'Hindi'],
      reading: { hasTable: false },
    });
    expect(bullets(input)).toEqual([
      { text: 'Surveyed 60 shop owners about digital payments and compared the results by shop size, area and the age of the owner to find what stops them',
        location: 'bullet 1 under “UPI Use in Small Shops”', kind: 'bullet' },
      { text: 'Presented the findings to the department', location: 'bullet 2 under “UPI Use in Small Shops”', kind: 'bullet' },
    ]);
    expect(total(input)).toBe(95);
  });

  it('reads contact links if the page does not show the email address or phone number', async () => {
    const page = await load('browser');
    const email = page.links.find(link => link.url.startsWith('mailto:'))!;
    const blocks = page.blocks.filter(block => !block.text.includes('neha@example.com'));
    const input = fromPage({ ...page, blocks, links: [
      { ...email, url: 'mailto:neha%40example.com?subject=CV' }, { ...email, url: 'tel:+919876543210' },
    ] });
    expect(input.email).toBe('neha@example.com');
    expect(input.phone).toBe('+919876543210');
    expect(input.text).not.toContain(input.email);
    expect(input.text).not.toContain(input.phone);
    total(input);
  });

  it('reads a renamed Academic Background heading in the edited download', async () => {
    const page = await load('browser');
    const before = fromPage(page);
    const head = sections(page).find(s => s.kind === 'education')?.head;
    expect(head?.text).toBe('Education');
    const download = await writePage(page, { ...noEdits(), text: { [head!.id]: 'Academic Background' } }, spare);
    const reopened = await readPage(download.bytes, js);
    expect(sections(reopened).find(s => s.kind === 'education')?.head?.text).toBe('Academic Background');
    const after = fromPage(reopened);
    expect(after.education).toEqual(before.education);
    expect(total(after)).toBe(total(before));
  });

  it('reads Technical Strengths as a skills section', async () => {
    const doc = await PDFDocument.create(), page = doc.addPage(), font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('Technical Strengths', { font, x: 45, y: 720, size: 14 });
    page.drawText('Languages: Python, SQL', { font, x: 45, y: 695, size: 11 });
    page.drawText('Tools: Git, Excel', { font, x: 45, y: 678, size: 11 });
    const input = fromPage(await readPage(await doc.save(), js));
    expect(input.skills).toEqual(['Python', 'SQL', 'Git', 'Excel']);
    expect(scoreResume(input, 'pdf').fixes.some(fix => fix.message.includes('a Skills list'))).toBe(false);
  });

  it('leaves missing fields empty and describes the uncertainty in the fixes', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage(), font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('A plain document with some text and no structured sections.', { font, x: 45, y: 720, size: 12 });
    const input = fromPage(await readPage(await doc.save(), js));
    expect(input).toMatchObject({ name: '', email: '', phone: '', education: [], skills: [], lines: [] });
    expect(input.text).toBe('A plain document with some text and no structured sections.');
    expect(scoreResume(input, 'pdf').fixes).toContainEqual(expect.objectContaining({
      message: 'We could not find a phone number. Check that your phone number is visible near your name.',
    }));
    total(input);
  });

  it('flags a listed typo in a summary while keeping local spelling and names', async () => {
    const doc = await PDFDocument.create(), page = doc.addPage(), font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('Anu Teh', { font, x: 45, y: 740, size: 21 });
    page.drawText('Professional Summary', { font, x: 45, y: 705, size: 13 });
    page.drawText('Anu teh organised a colour modelling workshop and checked the equiptment.', { font, x: 45, y: 683, size: 11 });
    const input = fromPage(await readPage(await doc.save(), js));
    expect(input.name).toBe('Anu Teh');
    expect(input.lines).toEqual([{
      text: 'Anu teh organised a colour modelling workshop and checked the equiptment.',
      location: 'the Professional Summary', kind: 'prose',
    }]);
    expect(scoreResume(input, 'pdf').fixes.filter(fix => fix.message.startsWith('Change'))).toEqual([
      { category: 'length', points: 1, message: 'Change “equiptment” to “equipment” in the Professional Summary.' },
    ]);
    total(input);
  });
});

describe('exporting samples to PDF and reading them back', () => {
  it('has one sample per design and the right mix of columns', () => {
    expect(TEMPLATES).toHaveLength(50);
    expect(TEMPLATES.filter(t => t.columns)).toHaveLength(8);
    expect(TEMPLATES.map(t => t.id).sort()).toEqual(Object.keys(SAMPLES).sort());
  });

  it('opens a resume saved in the retired template with Even selected', () => {
    const saved = { ...SAMPLES.even, template: 'pandoc', templateChosen: true };
    expect(store.parse(JSON.stringify(saved))).toEqual({ ...saved, template: 'even' });
    expect(templateById(saved.template)).toBe(templateById('even'));
  });

  it('prints every word and bullet on the Rows grey bands with at least 4.5:1 contrast', async () => {
    const style = templateById('latexrows'), fonts = await fontsFor(style);
    const { pages } = layout(SAMPLES.latexrows, style, fonts);
    const luminance = (color: string) => [1, 3, 5].reduce((sum, i, channel) => {
      const n = parseInt(color.slice(i, i + 2), 16) / 255;
      const linear = n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][channel];
    }, 0);
    const grey = new Set([style.header.banner, ...Object.values(style.sectionFill!)]);
    let checked = 0;
    for (const { ops } of pages) {
      const bands = ops.filter(op => op.t === 'rect').filter(op => grey.has(op.color));
      for (const text of ops) {
        if (text.t !== 'text') continue;
        const band = bands.find(op => text.x >= op.x && text.x < op.x + op.w && text.y >= op.y && text.y <= op.y + op.h);
        if (!band) continue;
        const a = luminance(text.color) + 0.05, b = luminance(band.color) + 0.05;
        expect(Math.max(a, b) / Math.min(a, b), text.text).toBeGreaterThanOrEqual(4.5);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  const batchFive = TEMPLATES.slice(36, 50);
  const previewFonts = readFile('src/ui/fonts.css', 'utf8');
  it.each(Object.entries(SAMPLES))('%s', async (id, resume) => {
    const r = { ...resume, template: id }, style = templateById(id), fonts = await fontsFor(style);
    const drawing = layout(r, style, fonts), bytes = await makePdf(r, drawing, fonts);
    if (batchFive.includes(style)) {
      expect(style.credit).toBeTruthy();
      expect(drawing.pages).toHaveLength(1);
      expect(drawing.missing).toEqual([]);
      const files = new Set(drawing.pages[0].ops.flatMap(op => op.t === 'text' ? [op.file] : []));
      for (const file of files) expect(await previewFonts).toContain(`"rb-${file}"`);
    }
    const original = fromResume(r, drawing), originalScore = scoreResume(original).score;
    if (style.columns) {
      expect(original.reading.singleColumn).toBe(false);
      expect(scoreResume(original).fixes).toContainEqual(expect.objectContaining({
        category: 'readable', points: 10, message: expect.stringContaining('Two columns are riskier for ATS'),
      }));
      const uploaded = readPage(bytes, js).then(() => 'opened');
      await expect(uploaded).rejects.toBeInstanceOf(CannotEdit);
      await expect(uploaded).rejects.toMatchObject({ why: 'columns' });
      return;
    }
    expect(original.reading.singleColumn).toBe(true);
    const page = await readPage(bytes, js);
    const input = fromPage(page);
    expect(input.name.toLowerCase()).toBe(original.name.toLowerCase());
    expect(input.email).toBe(original.email);
    expect(input.phone.replace(/\D/g, '')).toBe(original.phone.replace(/\D/g, ''));
    expect(input.text).not.toMatch(/[\p{Co}\ufffd]/u);
    expect(input.reading.hasTable).toBe(original.reading.hasTable);
    const pdfScore = total(input);

    expect(input.education.map(entry => entry.degree)).toEqual(original.education.map(entry => entry.degree));
    expect(input.education).toHaveLength(original.education.length);
    input.education.forEach((entry, i) => expect(entry.school.toLowerCase()).toContain(original.education[i].school.toLowerCase()));
    expect(input.skills).toEqual(original.skills);
    expect(bullets(input).map(line => line.text).sort()).toEqual(bullets(original).map(line => line.text).sort());
    expect(pdfScore).toBe(originalScore);
    if (id === 'spacious') expect(input.lines.find(line => line.kind === 'prose')?.text).toBe(original.lines.find(line => line.kind === 'prose')?.text);
    if (id === 'classic') expect(input.spellingIgnore).toEqual(expect.arrayContaining(['Example Software Pvt. Ltd.', 'Flutter, Firebase']));
  }, 20_000);

  it.each(['side', 'simple', 'margin'])('edits %s and reopens the downloadable PDF', async id => {
    const resume = { ...SAMPLES[id], template: id }, style = templateById(id), fonts = await fontsFor(style);
    const bytes = await makePdf(resume, layout(resume, style, fonts), fonts);
    const page = await readPage(bytes, js);
    const areas = sections(page), project = areas.find(s => s.kind === 'project');
    const bullet = project?.rows.flat().find(isDot);
    expect(bullet).toBeDefined();
    expect(areas.find(s => s.kind === 'education')?.head?.text).toMatch(/^education$/i);
    const text = 'Checked the design with the project team';
    const edited = await writePage(page, { ...noEdits(), text: { [bullet!.id]: text } }, spare);
    expect(edited.over).toBe(0);
    const download = await extract(edited.bytes);
    expect(download.pages).toBe(1);
    expect(download.text).toContain(text);
    const result = await readPage(edited.bytes, js);
    const before = fromPage(page), after = fromPage(result);
    expect(after.education).toEqual(before.education);
    expect(after.skills).toEqual(before.skills);
    expect(bullets(after)).toHaveLength(bullets(before).length);
    expect(bullets(after)).toContainEqual(expect.objectContaining({ text, location: expect.stringMatching(/^bullet 1 under “/) }));
    total(after);
  }, 20_000);
});
