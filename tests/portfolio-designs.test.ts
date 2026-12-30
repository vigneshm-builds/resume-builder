import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { DESIGNS, designById } from '../src/portfolio/designs';
import { matchingDesigns, rack } from '../src/portfolio/designRack';
import { renderImported } from '../src/portfolio/imported';
import { changeDesign, fromResume, newItem, newPortfolio } from '../src/portfolio/model';
import { students } from './student-cases';

const designs = ['paradigm-shift', 'stellar', 'strata', 'forty'];

it('features new designs without losing, duplicating or changing the default design', () => {
  expect(rack[0]).toBe(DESIGNS[0]);
  expect(rack.map(d => d.id).sort()).toEqual(DESIGNS.map(d => d.id).sort());
  expect(rack.slice(0, 8).filter(d => designs.includes(d.id)).length).toBeGreaterThanOrEqual(2);
});

it('filters across styles for non-programmers and combines with search', () => {
  const ids = matchingDesigns('general', '').map(d => d.id);
  expect(ids).toEqual(expect.arrayContaining([...designs, 'gallery', 'folio-resume', 'al-folio', 'vcard']));
  for (const id of ['code-editor', 'circuit', 'gitprofile', 'developer-portfolio-v2', 'astrofy']) expect(ids).not.toContain(id);
  expect(matchingDesigns('general', '  STraTa ')).toEqual([designById('strata')]);
  expect(matchingDesigns('general', 'code editor')).toEqual([]);
  for (const kind of ['3d', 'dark', 'light', 'simple'] as const) {
    expect(matchingDesigns(kind, '')).toEqual(rack.filter(d => (d.kind ?? '3d') === kind));
  }
});

it('keeps programming labels out of general portfolios with non-technical projects', async () => {
  for (const design of matchingDesigns('general', '').filter(d => d.upstream)) {
    const template = await readFile(`public/portfolio/imported/${design.id}/template.html`, 'utf8');
    const p = changeDesign(fromResume(students.long), design.id, design.colours[0].id);
    const text = renderImported(p, template, { root: '' }).replace(/<[^>]*>/g, ' ');
    expect(text, design.name).not.toMatch(/&lt;\/&gt;|\b(?:repositories|tech stack|code)\b/i);
    expect(text, design.name).toContain('Café furniture');
  }
});

describe.each(designs)('%s portfolio', id => {
  const source = readFile(`public/portfolio/imported/${id}/template.html`, 'utf8');
  const design = designById(id);
  const blank = changeDesign(newPortfolio(), id, design.colours[0].id);

  it('keeps text and links readable across the colour choices', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * r + .7152 * g + .0722 * b;
    };
    for (const { set: c, name } of design.colours) {
      const surfaces = [[c.ink, c.card], [c.onkey, c.key]];
      if (id !== 'forty') surfaces.push([c.key, c.card]);
      surfaces.push([id === 'paradigm-shift' ? c.ink : '#ffffff', c.sky]);
      if (id === 'strata' || id === 'forty') surfaces.push(['#ffffff', c.other]);
      for (const pair of surfaces) {
        const [dark, light] = pair.map(luminance).sort((a, b) => a - b);
        expect((light + .05) / (dark + .05), name).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps credit visible and omits empty sections and broken links', async () => {
    const template = await source;
    const html = renderImported(blank, template, { root: '' });
    expect(html).toContain(`href="https://html5up.net/${id}">Design by HTML5 UP`);
    expect(html).not.toMatch(/id="(?:projects|skills|experience|awards|education)"/);
    expect(html).not.toMatch(/\b(?:repositories|code|tech stack)\b/i);
    for (const [, hash] of html.matchAll(/href="#([\w-]+)"/g)) expect(html).toContain(`id="${hash}"`);
  });

  it('lets students change the headings, words, pictures and link addresses', async () => {
    const project = newItem({ title: 'Field notes', link: 'https://example.org/project', image: 'notes.webp', points: ['A visit'] });
    const p = { ...blank, name: 'Jane Bell', role: 'Teacher', about: 'I teach.', photo: 'photo.webp',
      email: 'jane@example.org', projects: [project] };
    const template = await source;
    const edit = renderImported(p, template, { root: '', edit: true });
    for (const key of ['name', 'role', 'about', 'closing', 'titles.projects', ...['title', 'org', 'when', 'tools', 'link', 'points.0'].map(k => `projects.${project.id}.${k}`)]) {
      expect(edit).toContain(`data-edit="${key}"`);
    }
    const html = renderImported(p, template, { root: '' });
    for (const url of ['photo.webp', 'notes.webp', 'mailto:jane@example.org', project.link]) expect(html).toContain(`="${url}"`);
  });

  it.each(Object.values(students))('preserves student details in every palette', async student => {
    for (const palette of design.colours) {
      const p = changeDesign(fromResume(student), id, palette.id);
      const html = renderImported(p, await source, { root: '' });
      expect(html).toContain(p.name);
      expect(html).toContain('--key:' + palette.set.key);
      expect(html).not.toContain('tel:');
      for (const project of p.projects) expect(html).toContain(project.title);
    }
  });
});

it('writes a college score the way the resume does', () => {
  const scores = ['8.4', '82', '9.1 CGPA'].map(score => fromResume({ ...students.lots, education: [{ ...students.lots.education[0], score }] }).education[0].points[0]);
  expect(scores).toEqual(['CGPA: 8.4/10', '82%', '9.1 CGPA']);
});
