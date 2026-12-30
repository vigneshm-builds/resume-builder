import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { fitAdvice } from '../src/data/advice';
import { layout, PAGE } from '../src/engine/layout';
import { makePdf } from '../src/engine/pdf';
import { TEMPLATES } from '../src/engine/templates';
import { DESIGNS } from '../src/portfolio/designs';
import { fromResume, changeDesign } from '../src/portfolio/model';
import { buildSite } from '../src/portfolio/site';
import { students } from './student-cases';
import { extract, fontsFor } from './helpers';

const flat = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');
describe.each(Object.entries(students))('student %s', (kind, data) => {
  it.each(TEMPLATES)('$id preserves visible, selectable text', async style => {
    const r = { ...data, template: style.id };
    const fonts = await fontsFor(style), drawing = layout(r, style, fonts);
    expect(drawing.missing).toEqual([]);
    expect(drawing.fontSize).toBeGreaterThanOrEqual(style.minBase);
    if (drawing.state === 'over') {
      expect(kind).toBe('lots');
      expect(fitAdvice(r, drawing).tips.length).toBeGreaterThan(0);
    } else expect(drawing.pages).toHaveLength(1);
    for (const page of drawing.pages) {
      const runs = page.ops.filter(op => op.t === 'text').filter(op => op.text.trim());
      for (const a of runs) {
        if (a.x < 0 || a.x + a.w > PAGE.w || a.y < 0 || a.y > PAGE.h) throw Error('Outside page: ' + a.text);
        const overlap = runs.find(b => b !== a && Math.abs(a.y - b.y) < Math.min(a.size, b.size) * .72 &&
          Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > .6);
        if (overlap) throw Error('Overlap: ' + a.text + ' / ' + overlap.text);
      }
    }
    const got = await extract(await makePdf(r, drawing, fonts));
    expect(got.pages).toBe(drawing.pages.length);
    const text = flat(got.text);
    for (const phrase of [r.basics.name, r.basics.email, ...r.certifications, ...r.skills.flatMap(g => g.items),
      ...[...r.projects, ...r.experience].flatMap(e => [e.title, ...e.bullets])]) {
      if (!text.includes(flat(phrase))) throw Error('Text missing or out of order: ' + phrase);
    }
    for (const group of [r.projects, r.experience]) {
      const positions = group.map(i => text.indexOf(flat(i.title)));
      expect(positions).toEqual([...positions].sort((a,b) => a-b));
    }
  });
  it.each(DESIGNS)('$id exports the student’s own words', async design => {
    const p = changeDesign(fromResume(data), design.id, design.colours[0].id);
    const files = await buildSite(p, path => readFile('public/portfolio/' + path));
    const html = new TextDecoder().decode(files['index.html']);
    expect(html).toContain(data.basics.name);
    if (design.upstream) {
      expect(html).toContain('<link rel="icon" href="icon.svg">');
      expect(new TextDecoder().decode(files['icon.svg'])).toContain(data.basics.name[0]);
    } else expect(html).toContain('<link rel="icon" href="data:image/svg+xml,');
    expect(html).toContain('<title>' + data.basics.name);
    expect(html).toContain('<meta name="description" content="');
    expect(html).toContain(data.basics.email);
    expect(files['LICENSES.txt'].length).toBeGreaterThan(500);
    if (process.env.CHECK_PORTFOLIOS) {
      const dir = '.cache/qa/sites/' + kind + '-' + design.id;
      for (const [path, bytes] of Object.entries(files)) {
        await mkdir(dir + '/' + path.slice(0, path.lastIndexOf('/') + 1), { recursive: true });
        await writeFile(dir + '/' + path, bytes);
      }
    }
  });
});
