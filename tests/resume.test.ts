import { store } from '../src/data/store';
import { mkdir, writeFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { draftBullets, emptyAnswers, splitPasted, withArticle } from '../src/data/bullets';
import { clean, formatRange, newResume, printable } from '../src/data/model';
import { layout, PAGE } from '../src/engine/layout';
import { makePdf, readPdfData } from '../src/engine/pdf';
import { TEMPLATES } from '../src/engine/templates';
import { messy, overloaded, sparse, typical } from './fixtures';
import { extract, fontsFor } from './helpers';

const PRINTABLE_SYMBOLS = '₹ € – — “ ” ‘ ’ • é ñ ö ā ś ṛ ° ± × ÷ µ ² ½ ™ © → ≥ ≤ Ω';
const blank = newResume();
const nameOnly = { ...blank, basics: { ...blank.basics, name: 'Ira Example' } };
const noContacts = {
  ...typical,
  basics: { ...typical.basics, phone: '', email: '', linkedin: '', github: '', site: '' },
};

describe.each(TEMPLATES)('$name', style => {
  it.each([['blank', blank], ['name only', nameOnly], ['full', noContacts]] as const)('makes a %s PDF without contact details', async (kind, resume) => {
    const fonts = await fontsFor(style), drawing = layout(resume, style, fonts);
    for (const op of drawing.pages.flatMap(p => p.ops)) {
      for (const [field, value] of Object.entries(op)) {
        if (typeof value === 'number') expect(Number.isFinite(value), `${op.t}.${field}`).toBe(true);
      }
    }
    const pdf = await makePdf(resume, drawing, fonts), printed = await extract(pdf);
    expect(printed.pages).toBe(drawing.pages.length);
    const name = (resume.basics.name || 'Your Name').replace(/\s/g, '').toLowerCase();
    expect(printed.text.replace(/\s/g, '').toLowerCase()).toContain(name);

    if (kind === 'name only' && style.header.align === 'band') {
      const withEmail = { ...resume, basics: { ...resume.basics, email: 'ira@example.com' } };
      const nameBaseline = (result: typeof drawing) => result.pages[0].ops.filter(op => op.t === 'text').at(-1)!.y;
      const contactRow = style.base * (style.contact?.size ?? 1) * style.lineHeight;
      expect(nameBaseline(layout(withEmail, style, fonts)) - nameBaseline(drawing)).toBeCloseTo(contactRow + 5);
    }
  });

  it('prints the currency signs, punctuation, accents and maths symbols', async () => {
    const fonts = await fontsFor(style);
    const note = `Symbols: ${PRINTABLE_SYMBOLS}`;
    const resume = { ...typical, template: style.id, achievements: [note] };
    const drawing = layout(resume, style, fonts);
    expect(drawing.missing).toEqual([]);
    const pdf = await makePdf(resume, drawing, fonts);
    const { text } = await extract(pdf, true);
    expect(text.replace(/\s/g, '')).toContain(note.replace(/\s/g, ''));
  });

  it.each([['sparse', sparse], ['typical', typical], ['overloaded', overloaded], ['messy', messy]] as const)('%s', async (kind, resume) => {
    const fonts = await fontsFor(style), l = layout(resume, style, fonts);
    if (kind === 'overloaded') { expect(l.state).toBe('over'); expect(l.overBy).toBeGreaterThan(0); expect(l.pages.length).toBeGreaterThan(1); }
    else expect(l.pages.length).toBe(1);
    if (kind === 'sparse') expect(l.state).toBe('sparse');
    if (kind === 'typical') expect(l.state).toBe('full');
    expect(l.fontSize).toBeGreaterThanOrEqual(style.minBase);
    const m = style.marginX * 0.74;
    for (const op of l.pages.flatMap(p => p.ops)) {
      if (op.t === 'rect' && op.x === 0 && op.w === PAGE.w) continue; // a coloured band across the page
      expect(op.x).toBeGreaterThanOrEqual(m); expect(op.x + op.w).toBeLessThanOrEqual(PAGE.w - m);
      expect(op.y).toBeLessThanOrEqual(PAGE.h - style.marginY * 0.74);
    }
    const pdf = await makePdf(resume, l, fonts);
    await mkdir('node_modules/.pdfs', { recursive: true });
    await writeFile(`node_modules/.pdfs/${style.id}-${kind}.pdf`, pdf);
    const got = await extract(pdf), flat = got.text.replace(/\s+/g, ' ').toLowerCase();
    expect(got.pages).toBe(l.pages.length);
    expect(flat).toContain('education'.slice(style.academicsTable ? 9 : 0));
    // Every line of content can be read back
    const r = printable(resume);
    const lines = [r.basics.name, ...[...r.projects, ...r.experience].flatMap(w => w.bullets), ...r.achievements, ...r.positions];
    for (const s of lines) if (!/verylong|தமிழ்/.test(s)) expect(flat).toContain(clean(s).toLowerCase());
    if (kind === 'typical') {
      expect(got.links).toEqual(expect.arrayContaining(['mailto:arjun@example.com', 'https://www.linkedin.com/in/arjun/', 'https://github.com/arjun/attendance']));
      expect(flat.indexOf('campus attendance')).toBeLessThan(flat.indexOf('library search'));
    }
    if (kind === 'messy') { expect(l.missing.length).toBeGreaterThan(0); expect(flat).toContain('₹2.5 lakh'); expect(flat).toContain('finance office workflow'); }
    expect(await readPdfData(pdf)).toEqual(JSON.parse(JSON.stringify(r)));
  });
});

describe('bullet writer', () => {
  it('uses the right article', () => {
    const cases: Record<string, string> = {
      'attendance app': 'an attendance app', 'go-kart chassis': 'a go-kart chassis', 'A Mobile App': 'A Mobile App', 'I built a robot': 'a robot',
      'LED display': 'an LED display', 'UART driver': 'a UART driver', 'user guide': 'a user guide', '6 React components': '6 React components',
      'test reports for 11 kV transformers': 'test reports for 11 kV transformers', 'inventory software': 'inventory software', 'my website': 'a website', 'IoT device': 'an IoT device',
    };
    for (const [i, o] of Object.entries(cases)) expect(withArticle(i).toLowerCase()).toBe(o.toLowerCase());
  });
  it('writes the agreed example', () => {
    const d = draftBullets({ ...emptyAnswers(), action: 'Designed', what: 'go-kart chassis', tools: 'SolidWorks, ANSYS', result: 'reduced', detail: 'the weight by 12%' });
    expect(d[0]).toEqual(['Designed a go-kart chassis using SolidWorks and ANSYS, reducing the weight by 12%']);
    expect(d.length).toBeGreaterThanOrEqual(2);
  });
  it('never adds a result the student did not give', () => {
    const d = draftBullets({ ...emptyAnswers(), what: 'attendance app', tools: 'Flutter', result: 'reduced' });
    expect(d).toEqual([['Built an attendance app using Flutter']]);
    expect(draftBullets(emptyAnswers())).toEqual([]);
  });
  it('splits pasted bullets', () => expect(splitPasted('- **Built** an app\n\n2. Tested it • ')).toEqual(['Built an app', 'Tested it']));
});

it('keeps the most recent draft in the tab when browser storage is full', () => {
  let full = false;
  const kept = new Map<string, string>();
  const mocked = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new DOMException('Storage is full', 'QuotaExceededError');
      kept.set(key, value);
    },
    removeItem: (key: string) => kept.delete(key),
  };
  const id = 'storage-regression';
  vi.stubGlobal('localStorage', mocked);
  try {
    const draft = { ...typical, id };
    expect(store.save(draft)).toBe(true);
    full = true;
    const edited = { ...draft, objective: 'Most recent text' };
    store.stage(edited);
    expect(store.flush(id)).toBe(false);
    expect(store.failure(id)).toBe('full');
    expect(store.get(id)).toEqual(edited);
    full = false;
    expect(store.flush(id)).toBe(true);
    expect(store.get(id)).toEqual(edited);
  } finally {
    store.remove(id);
    vi.unstubAllGlobals();
  }
});

it('formats dates', () => {
  expect(formatRange('2026-01', '2026-04')).toBe('Jan 2026 – Apr 2026');
  expect(formatRange('2026-05', 'present')).toBe('May 2026 – Present');
  expect(formatRange('', '2023')).toBe('2023');
});

describe('saved resumes', () => {
  it('opens a damaged save instead of failing', () => {
    const r = store.parse(JSON.stringify({ id: 'x', basics: { name: 'Asha', phone: 5 }, projects: [{ name: 'old shape' }, null], skills: [{ items: ['C', 4] }], education: 'none', certifications: [null, 'NPTEL'], order: 3 }))!;
    expect(r.basics).toMatchObject({ name: 'Asha', phone: '' });
    expect(r.projects.map(p => [p.title, p.bullets])).toEqual([['', []], ['', []]]);
    expect(r.skills[0]).toMatchObject({ label: '', items: ['C'] });
    expect([r.education, r.certifications, r.order]).toEqual([[], ['NPTEL'], null]);
  });
});

it('keeps the advert out of PDF data and wraps a long link at a separator', async () => {
  const style = TEMPLATES.find(t => t.id === 'classic')!;
  const fonts = await fontsFor(style);
  const site = 'example.org/' + 'course-portfolio/'.repeat(12) + 'work';
  const r = { ...nameOnly, template: style.id, basics: { ...nameOnly.basics, site },
    job: { name: 'Private title', advert: 'Private advert' } };
  const drawing = layout(r, style, fonts);
  const pieces = drawing.pages.flatMap(p => p.ops).flatMap(op => op.t === 'text' && op.text.includes('course') ? [op.text] : []);
  expect(pieces.length).toBeGreaterThan(1);
  expect(pieces[0]).toMatch(/[/-]$/);
  const bytes = await makePdf(r, drawing, fonts);
  expect(await readPdfData(bytes)).toEqual(printable(r));
  expect((await extract(bytes)).text).not.toContain('Private');
});
