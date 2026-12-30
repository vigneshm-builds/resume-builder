import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { designById } from '../src/portfolio/designs';
import { renderImported } from '../src/portfolio/imported';
import { changeDesign, fromResume, newItem, newPortfolio } from '../src/portfolio/model';
import { students } from './student-cases';

const designs = ['paradigm-shift', 'stellar', 'strata', 'forty'];

describe.each(designs)('%s portfolio', id => {
  const source = readFile(`public/portfolio/imported/${id}/template.html`, 'utf8');
  const design = designById(id);
  const blank = changeDesign(newPortfolio(), id, design.colours[0].id);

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
