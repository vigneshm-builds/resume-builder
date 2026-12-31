import * as js from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { sections } from '../src/pdf/entries';
import { matchEdits } from '../src/pdf/match';
import { readPage } from '../src/pdf/read';
import { noEdits } from '../src/pdf/write';
import { fromPdf } from '../src/portfolio/fromPage';
import { fromPage } from '../src/score/fromPage';
import { matchJob } from '../src/score/match';
import { early, fictionalPdf, late } from './section-pdfs';

describe('fictional PDFs with different section names', () => {
  const corpus = [...early, ...late];
  it.each(corpus)('finds sections and work for %s', async (...spec) => {
    const page = await readPage(await fictionalPdf(spec, corpus.findIndex(row => row[0] === spec[0])), js);
    const headings = sections(page).filter(s => s.head).map(s => s.head!.text.toLowerCase());
    const p = fromPdf(page), score = fromPage(page);
    expect(headings).toEqual(['education', ...spec.slice(1, 4).map(h => h.toLowerCase())]);
    expect(p.experience.map(item => item.title)).toEqual([spec[4]]);
    expect(p.projects.map(item => item.title)).toEqual([spec[5]]);
    expect(score.lines.map(line => line.location)).toEqual(expect.arrayContaining([
      `bullet 1 under “${spec[4]}”`, `bullet 1 under “${spec[5]}”`,
    ]));
    expect(matchJob(score.text, 'Excel and Microsoft Word').matched).toEqual(expect.arrayContaining(['Excel', 'Word']));
  });

  it.each([['initial', early, 0], ['holdout', late, early.length]] as const)('counts expected headings and items in the %s PDFs', async (_name, cases, offset) => {
    const counts = { sections: 0, jobs: 0, projects: 0 };
    for (const [i, spec] of cases.entries()) {
      const page = await readPage(await fictionalPdf(spec, offset + i), js), p = fromPdf(page);
      const known = ['Education', ...spec.slice(1, 4)].map(h => h.toLowerCase());
      counts.sections += sections(page).filter(s => s.head && known.includes(s.head.text.toLowerCase())).length;
      counts.jobs += p.experience.filter(item => item.title === spec[4]).length;
      counts.projects += p.projects.filter(item => item.title === spec[5]).length;
    }
    expect(counts).toEqual({ sections: cases.length * 4, jobs: cases.length, projects: cases.length });
  });

  it('keeps two adjacent icon links separate in editor text', async () => {
    const page = await readPage(await fictionalPdf(early[0], 0), js);
    const block = page.blocks.find(b => b.text.includes('LinkedIn'))!;
    expect(block.text.replace(/[\ue000-\uf8ff]/g, '').trim()).toBe('LinkedIn GitHub');
    expect(page.links.map(link => link.words)).toEqual(['LinkedIn', 'GitHub']);
    const edits = { ...noEdits(), text: { [block.id]: 'LinkedInGitHub profile' } };
    expect(matchEdits(page, edits, { [block.id]: 'LinkedInGitHub' })).toEqual({ edits, lost: 0 });
  });
});
