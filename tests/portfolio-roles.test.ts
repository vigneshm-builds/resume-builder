import { readFile } from 'node:fs/promises';
import * as js from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { BRANCHES } from '../src/data/branches';
import { readPage } from '../src/pdf/read';
import { DESIGNS } from '../src/portfolio/designs';
import { fromPdf } from '../src/portfolio/fromPage';
import { renderImported } from '../src/portfolio/imported';
import { courseFromDegrees, jobSuggestions, printedTitle } from '../src/portfolio/jobTitles';
import { newPortfolio } from '../src/portfolio/model';
import { renderSite } from '../src/portfolio/render';
import { early, fictionalPdf } from './section-pdfs';

describe('a job title for a portfolio', () => {
  it.each(BRANCHES)('can read a printed job title for $name', async (branch) => {
    const example = branch.roles[0];
    const pdf = await fictionalPdf(early[0], 0, example);
    expect(fromPdf(await readPage(pdf, js)).role).toBe(example);
    if (branch.degrees.length) {
      const course = courseFromDegrees([branch.degrees[0]]);
      expect(course).toBe(branch.id);
      expect(jobSuggestions(course)).toEqual(branch.roles.slice(0, 3));
    }
  });

  it('does not turn a section entry or a header sentence into a job title', async () => {
    const pdf = await fictionalPdf(early[0], 0, 'Looking for work as a mechanical engineer');
    const p = fromPdf(await readPage(pdf, js));
    expect(p.role).toBe('');
    expect(p.experience.map(job => job.title)).toEqual(['Workshop Assistant']);
    expect(p.phone).toBe('');
    expect(courseFromDegrees(['B.A. Unlisted Studies'])).toBeUndefined();
    expect(printedTitle('Target role: Sommelier')).toBe('Sommelier');
  });

  it('reads the title from its own printed row when the editor groups it with contact text', async () => {
    const pdf = await PDFDocument.create(), sheet = pdf.addPage(), font = await pdf.embedFont(StandardFonts.Helvetica);
    const lines = ['Jane Miller', 'Registered Nurse', 'jane@example.com | +1 202 555 0117', 'EDUCATION', 'B.Sc. Nursing', 'Example College'];
    lines.forEach((text, i) => sheet.drawText(text, { font, size: i ? 11 : 19, x: 45, y: 780 - 19 * i }));
    expect(fromPdf(await readPage(await pdf.save(), js)).role).toBe('Registered Nurse');
  });

  it.each(DESIGNS)('omits an empty role from the public $name design', async (d) => {
    const p = { ...newPortfolio(), name: 'Jane Miller', design: d.id, colours: d.colours[0].id };
    if (d.upstream) {
      const template = await readFile(`public/portfolio/imported/${d.id}/template.html`, 'utf8');
      expect(renderImported(p, template, { root: '' })).toContain(template.match(/<[^>]+\{\{ROLE_FIELD\}\}>\{\{ROLE\}\}<\/[^>]+>/)![0]
        .replace('{{ROLE_FIELD}}', ' hidden').replace('{{ROLE}}', ''));
    } else {
      expect(renderSite(p, { root: '' })).not.toContain('<p class="role">');
    }
  });
});
