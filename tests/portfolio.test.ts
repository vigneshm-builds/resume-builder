import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { newResume, newWork, type Resume } from '../src/data/model';
import { SAMPLES } from '../src/data/samples';
import { DESIGNS, designById, localFontPaths, previewPath } from '../src/portfolio/designs';
import { readDesignLibrary } from '../tools/portfolio-library';
import { renderImported } from '../src/portfolio/imported';
import { addItem, addPoint, changeDesign, fromResume, getText, moveItem, newItem, newPortfolio, readPortfolio, refill, removeItem, setImage, setText, type Portfolio } from '../src/portfolio/model';
import { renderSite } from '../src/portfolio/render';
import { buildSite, zipSite } from '../src/portfolio/site';

import { canUseWebsiteWords, existingWebsite, forDesign } from '../src/portfolio/resumeSource';

const sample = Object.values(SAMPLES)[0], load = async (path: string) => new Uint8Array(await readFile(`public/portfolio/${path}`));
const dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const say = (b: Uint8Array) => new TextDecoder().decode(b);

describe('filling a portfolio from a resume', () => {
  const p = fromResume(sample);
  it('identifies an existing website by the source, not by name or design', () => {
    const saved = forDesign(p, 'bento', 'ink');
    const different = fromResume({ ...sample, id: 'different' });
    expect(existingWebsite(p, [different, saved])).toBe(saved);
    expect(existingWebsite(different, [saved])).toBeUndefined();
    expect(saved.id).not.toBe(p.id);
    expect(saved.name).toBe(p.name);
  });
  it('keeps uploaded PDFs linked after reopening a saved website', () => {
    const fromFile = { ...p, resume: '', pdfSource: 'same-pdf' };
    const saved = readPortfolio(forDesign(fromFile, 'bento', 'ink'))!;
    expect(existingWebsite(fromFile, [saved])).toBe(saved);
    expect(existingWebsite({ ...fromFile, pdfSource: 'different-pdf' }, [saved])).toBeUndefined();
  });
  it('rejects a missing name for resume sources', () => {
    expect(canUseWebsiteWords(fromResume(newResume()))).toBe(false);
    expect(canUseWebsiteWords(p)).toBe(true);
  });
  it('uses each design’s default section order and preserves a custom order', () => {
    const design = designById('hugo-profile');
    const next = changeDesign(p, design.id, design.colours[0].id);
    expect(next.order).toEqual(['experience', 'education', 'projects', 'awards', 'skills']);
    const custom = { ...p, order: [...p.order].reverse() };
    expect(changeDesign(custom, design.id, design.colours[0].id).order).toEqual(custom.order);
  });
  it('can render a thumbnail without motion scripts', () => {
    expect(renderSite(p, { root: '/portfolio/', still: true })).not.toContain('three.js');
  });
  it('uses the resume’s own words', () => {
    expect(p.name).toBe(sample.basics.name);
    expect(p.projects.map(i => i.title)).toEqual(sample.projects.map(w => w.title));
    expect(p.projects[0].points).toEqual(sample.projects[0].bullets);
    expect(p.skills.flatMap(i => i.points)).toEqual(sample.skills.flatMap(g => g.items));
    expect(p.awards).toHaveLength(sample.achievements.length + sample.positions.length + sample.certifications.length);
  });
  it('never puts the phone number on a public page by itself', () => {
    expect(sample.basics.phone).not.toBe('');
    expect(p.phone).toBe('');
    expect(renderSite(p, { root: '' })).not.toContain(sample.basics.phone);
  });
  it('leaves out what the resume does not say', () => {
    const r: Resume = { ...newResume(), basics: { ...newResume().basics, name: 'Asha' }, projects: [newWork()] }, q = fromResume(r), html = renderSite(q, { root: '' });
    expect(q.projects).toEqual([]);
    expect(html).not.toMatch(/id="(projects|experience|skills|education|awards)"/);
    expect(html).toContain('Asha');
  });
  it('can be filled again without losing pictures', () => {
    const withPicture = setImage(p, p.projects[0].id, dot), changed = { ...sample, projects: [{ ...sample.projects[1] }, { ...sample.projects[0], bullets: ['New line'] }] };
    const again = refill({ ...withPicture, phone: '123' }, changed);
    expect(again.projects[1]).toMatchObject({ title: sample.projects[0].title, image: dot, points: ['New line'] });
    expect(again.projects[0].image).toBe('');
    expect(again.phone).toBe('123');
    expect(again.id).toBe(p.id);
  });
});

describe('changing a portfolio', () => {
  const p: Portfolio = { ...newPortfolio(), projects: [newItem({ id: 'a', title: 'A', points: ['one', 'two'] }), newItem({ id: 'b', title: 'B' })] };
  it('changes any piece of text by its place', () => {
    for (const path of ['name', 'role', 'about', 'closing', 'titles.projects', 'projects.a.title', 'projects.a.points.1', 'projects.b.link']) expect(getText(setText(p, path, '  New \n words '), path)).toBe('New words');
    expect(setText(p, 'projects.a.points.1', 'x').projects[0].points).toEqual(['one', 'x']);
    expect(setText(p, 'titles.projects', '').titles.projects).toBe('Projects');
  });
  it('ignores places that do not exist', () => {
    for (const path of ['id', 'version', 'projects.zzz.title', 'projects.a.id', 'projects.a.image', '__proto__.x']) expect(setText(p, path, 'bad')).toEqual(p);
  });
  it('adds, moves and removes entries', () => {
    expect(addItem(p, 'projects').projects).toHaveLength(3);
    expect(addPoint(p, 'projects', 'b').projects[1].points).toEqual(['']);
    expect(moveItem(p, 'projects', 'b', -1).projects.map(i => i.id)).toEqual(['b', 'a']);
    expect(moveItem(p, 'projects', 'a', -1).projects.map(i => i.id)).toEqual(['a', 'b']);
    expect(removeItem(p, 'projects', 'a').projects.map(i => i.id)).toEqual(['b']);
  });
  it('opens again after being saved, and survives damaged data', () => {
    const full = setImage(fromResume(sample), 'photo', dot);
    expect(readPortfolio(JSON.parse(JSON.stringify(full)))).toEqual(full);
    for (const bad of [null, 1, {}, { version: 2, id: 'x' }]) expect(readPortfolio(bad)).toBeNull();
    const odd = readPortfolio({ version: 1, id: 'x', design: 'gone', order: ['skills', 'nope', 'skills'], photo: 'javascript:alert(1)', projects: [null, { title: 4, points: 'no' }] })!;
    expect(odd.design).toBe(DESIGNS[0].id);
    expect(odd.order).toEqual(['skills', 'projects', 'experience', 'education', 'awards']);
    expect(odd.photo).toBe('');
    expect(odd.projects[0]).toMatchObject({ title: '', points: [] });
  });
});

describe('the page', () => {
  it('never lets typed words become code', () => {
    const bad = '</script><img src=x onerror=alert(1)>"\'&';
    let p = fromResume(sample);
    for (const path of ['name', 'role', 'about', 'closing', 'titles.projects', `projects.${p.projects[0].id}.title`, `projects.${p.projects[0].id}.points.0`]) p = setText(p, path, bad);
    p = { ...p, email: 'a@b.c"><script>', linkedin: 'javascript:alert(1)', github: '"><script>alert(1)</script>' };
    for (const edit of [true, false]) {
      const html = renderSite(p, { root: './', edit });
      expect(html).not.toContain('<img src=x');
      expect(html).not.toMatch(/href="javascript:/i);
      expect(html.match(/<script/g)).toHaveLength(4);
    }
  });
  it('marks text for editing only while editing', () => {
    const p = fromResume(sample);
    expect(renderSite(p, { root: './', edit: true })).toContain('data-edit="name"');
    expect(renderSite(p, { root: '' })).not.toMatch(/data-edit|data-hint|data-item|data-add|edit-/);
  });
  it('hides a part and follows the chosen order', () => {
    const p: Portfolio = { ...fromResume(sample), hidden: ['education'], order: ['skills', 'projects', 'experience', 'education', 'awards'] }, html = renderSite(p, { root: '' });
    expect(html).not.toContain('id="education"');
    expect(html.indexOf('id="skills"')).toBeLessThan(html.indexOf('id="projects"'));
  });
});

it('resolves every source stylesheet font path to a file', async () => {
  const designs = (await readdir('public/portfolio/designs')).filter(name => name.endsWith('.css'));
  for (const sheet of ['base.css', ...designs.map(name => `designs/${name}`)]) {
    const css = say(await load(sheet));
    const urls = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)]
      .flatMap(([, block]) => [...block.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g)].map(([, , url]) => url.trim()));
    expect(urls, sheet).not.toHaveLength(0);
    for (const url of urls) {
      const asset = await stat(resolve('public/portfolio', dirname(sheet), url)).catch(() => undefined);
      expect(asset?.isFile(), `${sheet} references ${url}`).toBe(true);
    }
  }
});

describe.each(DESIGNS.filter(d => !d.upstream))('the downloaded $name website', design => {
  it('has every file it asks for, in every colour', async () => {
    let p: Portfolio = { ...fromResume(sample), design: design.id };
    p = setImage(setImage(p, 'photo', dot), p.projects[0].id, dot);
    p = { ...p, projects: [...p.projects, { ...p.projects[0], id: 'same' }] };
    const files = await buildSite(p, load), html = say(files['index.html']), css = say(files['style.css']);
    expect(say(files['LICENSES.txt'])).toBe(say(await readFile('node_modules/three/LICENSE')));
    const asked = [...html.matchAll(/(?:src|href)="(?!https?:|mailto:|tel:|data:|#)([^"]+)"/g), ...css.matchAll(/url\((?!data:)([^)]+)\)/g)].map(m => m[1]);
    expect(asked.length).toBeGreaterThan(6);
    expect((await load(`previews/${design.id}.webp`)).length).toBeLessThan(60_000);
    for (const f of asked) expect(files, f).toHaveProperty([f]);
    expect(Object.keys(files).filter(f => f.startsWith('images/'))).toHaveLength(3);
    expect(`${html}${css}`).not.toMatch(/localhost|\.\.\//);
    expect(new Set(design.colours.map(c => Object.keys(c.set).sort().join())).size).toBe(1);
    for (const v of new Set([...css.matchAll(/var\(--(\w+)[,)]/g)].map(m => m[1]))) if (v !== 'edge') expect(css.includes(`--${v}:`) || v in design.colours[0].set, `--${v}`).toBe(true);
  });
  it('has readable words on its cards and buttons', () => {
    const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    for (const { name, set } of design.colours) {
      expect(contrast(set.ink, set.card), `${name} words`).toBeGreaterThan(7);
      expect(contrast(set.onkey, set.key), `${name} button`).toBeGreaterThan(4.5);
    }
  });
});

const newDesigns = ['al-folio', 'astro-sphere', 'astrofy', 'ayush-folio', 'developer-portfolio-v2', 'hugo-profile'];
describe.each(newDesigns)('%s portfolio words and navigation', id => {
  const read = async () => say(await load('imported/' + id + '/template.html'));
  const words = forDesign({ ...fromResume(sample), about: 'I make useful software.' }, id, designById(id).colours[0].id);
  it('exposes its personal copy in the editor and saves changes for the finished page', async () => {
    const template = await read();
    const edit = renderImported(words, template, { root: '', edit: true });
    const fields = [['intro', 'Here is what I build'], ['aboutTitle', 'My work & interests'], ['workLink', 'See what I built']] as const;
    for (const [field, value] of fields) {
      if (field === 'intro' && id === 'al-folio') continue;
      if (field === 'aboutTitle' && !['astro-sphere', 'developer-portfolio-v2', 'hugo-profile'].includes(id)) continue;
      if (field === 'workLink' && id !== 'astro-sphere') continue;
      expect(edit).toContain('data-edit="' + field + '"');
      const saved = readPortfolio(setText(words, field, value))!;
      const html = renderImported(saved, template, { root: '' });
      expect(html).toContain(value.replace('&', '&#38;'));
      expect(html).not.toContain('data-edit');
      if (field === 'intro') expect(renderImported(readPortfolio(setText(words, field, ''))!, template, { root: '' })).toMatch(/<p[^>]* hidden><\/p>/);
    }
  });
  it('links to existing sections once per navigation on full and empty pages', async () => {
    const template = await read();
    for (const p of [words, { ...words, about: '', projects: [], experience: [], education: [], skills: [], awards: [] }]) {
      const html = renderImported(p, template, { root: '' });
      const targets = [...html.matchAll(/\sid="([\w-]+)"/g)].map(([, target]) => target);
      for (const [, href] of html.matchAll(/href="#([\w-]+)"/g)) expect(targets).toContain(href);
      for (const [nav] of html.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/g)) {
        const links = [...nav.matchAll(/href="#([\w-]+)"/g)].map(([, href]) => href);
        expect(new Set(links).size).toBe(links.length);
        if (id === 'al-folio') {
          expect(links.filter(href => href === 'about')).toEqual(['about']);
          expect(links).not.toContain('top');
        }
      }
    }
  });
});

const copied = DESIGNS.filter(d => d.upstream);
it('loads every folder in the copied design catalogue', async () => {
  const folders = (await readdir('public/portfolio/imported', { withFileTypes: true }))
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  expect(copied.map(design => design.id).sort()).toEqual(folders);
  expect(copied).toEqual(readDesignLibrary('public').map(entry => entry.design));
});

it('rejects an unlicensed design font and lists its files once licensed', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'resume-local-font-test-'));
  try {
    const demo = join(temp, 'portfolio', 'imported', 'font-demo');
    await mkdir(dirname(demo), { recursive: true });
    await cp(join('public', 'portfolio', 'imported', copied[0].id), demo, { recursive: true });
    const fontDir = join(demo, 'fonts');
    await mkdir(fontDir, { recursive: true });
    const metadata = JSON.parse(await readFile(join(demo, 'design.json'), 'utf8'));
    await writeFile(join(demo, 'design.json'), JSON.stringify({ ...metadata, fonts: [] }));
    await writeFile(join(fontDir, 'sample.woff2'), 'test bytes');
    expect(() => readDesignLibrary(temp)).toThrow(/missing fonts\/sample\.LICENSE\.txt/);
    await writeFile(join(fontDir, 'sample.LICENSE.txt'), 'Test notice for fixture bytes.');
    expect(localFontPaths(readDesignLibrary(temp)[0].design)).toContain('fonts/sample.LICENSE.txt');
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

describe.each(copied)('the copied $name website', design => {
  it('has a licence and small local thumbnail', async () => {
    const preview = await load(previewPath(design));
    expect(say(await load(`imported/${design.id}/LICENSE.txt`)).trim()).not.toBe('');
    expect(say(preview.subarray(8, 12))).toBe('WEBP');
    expect(preview.length).toBeLessThan(60_000);
  });

  it.each([0, 2, 8])('uses the model and exports a self-contained site with %i projects', async count => {
    const name = 'Alex'.repeat(25) + ' <Example>', palette = design.colours.at(-1)!;
    const p = { ...fromResume(sample), design: design.id, colours: palette.id, name, photo: '',
        projects: Array.from({ length: count }, (_, i) => newItem({ title: `Project ${i + 1}`, points: [`Student-made detail ${i + 1}`] })) };
    const template = say(await load(`imported/${design.id}/template.html`)), before = renderImported(p, template, { root: '/portfolio/', edit: true });
    expect(before).toContain('data-edit="name"');
    // The editor waits for this element before it makes the words editable
    expect(before.match(/\sid="main"/g)).toHaveLength(1);
    expect(before).toContain('data-add="projects"');
    expect([...before.matchAll(/data-item="projects\./g)]).toHaveLength(count);
    for (const project of p.projects) expect(before).toContain(`data-edit="projects.${project.id}.title"`);
    expect(before).toContain(`href="/portfolio/imported/${design.id}/style.css"`);
    expect(before).toContain(`--key:${palette.set.key}`);
    expect(readPortfolio(JSON.parse(JSON.stringify(p)))).toMatchObject({ design: design.id, colours: palette.id });
    expect(before).not.toMatch(/\{\{/);
    expect(before).toContain('&#60;Example&#62;');

    const requests: string[] = [], files = await buildSite(p, async path => { requests.push(path); return load(path); });
    const html = say(files['index.html']), css = say(files['style.css']), zip = zipSite(p, files), inside = unzipSync(zip.bytes);
    const folder = zip.name.replace('.zip', '');
    expect(say(inside[`${folder}/LICENSES.txt`])).toContain(design.upstream!.revision);
    const licence = say(files['LICENSES.txt']);
    expect(licence).toContain(say(await load(`imported/${design.id}/LICENSE.txt`)).trim());
    expect(licence).toContain(design.upstream!.repo);
    expect(licence).toContain(design.upstream!.author);
    expect(html.includes('id="projects"')).toBe(count > 0);
    expect(html).toContain('&#60;Example&#62;');
    expect(html).not.toMatch(/<(?:script|img|iframe|object|embed|base)\b|\son\w+=|data-edit|\{\{|http-equiv\s*=|(?:src|srcset|poster)\s*=|<(?:link|use)\b[^>]*(?:https?:|\/\/)/i);
    const links = [...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["']/gi)].map(match => match[1]);
    for (const path of links) expect(files, path).toHaveProperty([path]);
    expect(css).not.toMatch(/@import|url\(\s*['"]?(?:https?:|\/\/)/i);
    expect(Object.keys(inside).some(f => /\/(?:scene|three|pictures)\.js$/.test(f))).toBe(false);
    expect(requests.filter(f => f.startsWith('imported/'))).toEqual([
      `imported/${design.id}/template.html`, `imported/${design.id}/style.css`, `imported/${design.id}/LICENSE.txt`,
      ...localFontPaths(design).map(path => `imported/${design.id}/${path}`),
    ]);
    for (const path of localFontPaths(design)) {
      expect(inside[`${folder}/${path}`]).toEqual(await load(`imported/${design.id}/${path}`));
    }
    for (const [, file] of css.matchAll(/url\(\s*["']?([^)"']+)["']?\s*\)/g)) expect(files, file).toHaveProperty([file.trim()]);
    for (const project of p.projects) expect(html).toContain(project.points[0]);
  });
});

it('shows each DevPortfolio tool on its own chip and keeps the tools field editable', async () => {
  const project = newItem({ title: 'Water monitor', tools: 'Python, KiCad; C++ | <Rust>' });
  const experience = newItem({ title: 'Lab assistant', tools: 'Excel; MATLAB' });
  const p = { ...newPortfolio(), design: 'devportfolio', projects: [project], experience: [experience] };
  const template = say(await load('imported/devportfolio/template.html'));
  const preview = renderImported(p, template, { root: '/portfolio/' });
  const html = say((await buildSite(p, load))['index.html']);
  const chips = (markup: string) => [...markup.matchAll(/<li class="tool-chip [^"]+">([^<]+)<\/li>/g)].map(([, tool]) => tool);
  for (const markup of [preview, html]) {
    expect(chips(markup)).toEqual(['Python', 'KiCad', 'C++', '&#60;Rust&#62;', 'Excel', 'MATLAB']);
  }
  const edit = renderImported(p, template, { root: '/portfolio/', edit: true });
  expect(edit).toContain(`data-edit="projects.${project.id}.tools"`);
  expect(edit).toContain('Python, KiCad; C++ | &#60;Rust&#62;');
  expect(chips(edit)).toEqual([]);
});

it('keeps featured and remaining projects editable and exported once each', async () => {
  const projects = Array.from({ length: 5 }, (_, index) => newItem({ title: 'Project ' + (index + 1) }));
  const p = { ...newPortfolio(), design: 'navy', projects };
  const template = say(await load('imported/navy/template.html'));
  const html = renderImported(p, template, { root: '' });
  const featured = html.match(/<ol class="featured-projects">([\s\S]*?)<\/ol>/)?.[1] ?? '';
  const remaining = html.match(/<ul class="projects-grid">([\s\S]*?)<\/ul>\s*<\/div>/)?.[1] ?? '';
  expect(featured.match(/<h3 class="project-title">[^<]+<\/h3>/g)).toEqual(
    ['Project 1', 'Project 2', 'Project 3'].map(title => '<h3 class="project-title">' + title + '</h3>'),
  );
  expect(remaining).toContain('Project 4');
  expect(remaining).toContain('Project 5');
  expect(html.match(/<h3 class="project-title">/g)).toHaveLength(5);
  expect(html).not.toContain('href="#contact"');
  const edit = renderImported(p, template, { root: '', edit: true });
  expect(edit.match(/data-item="projects\./g)).toHaveLength(5);
  expect(edit).toContain('href="#contact"');
});

it('puts the sections a design names in its side column, once each', async () => {
  const p = {
    ...newPortfolio(), design: 'reactfolio', name: 'Aswin Raj Kumar',
    skills: [newItem({ title: 'Languages', points: ['Python'] })],
    experience: [newItem({ title: 'Lab assistant' })],
    education: [newItem({ title: 'B.E. Mechanical' })],
  };
  const html = renderImported(p, say(await load('imported/reactfolio/template.html')), { root: '' });
  const [main, side] = html.split('<div class="homepage-works">');
  expect(side).toContain('id="skills"');
  expect(side).toContain('id="experience"');
  expect(main).toContain('id="education"');
  for (const s of ['skills', 'experience', 'education']) expect(html.split(`id="${s}"`)).toHaveLength(2);
});

it('makes initials from the name and leaves the greeting out without one', async () => {
  const template = say(await load('imported/cleanfolio/template.html'));
  const page = (name: string) => renderImported({ ...newPortfolio(), design: 'cleanfolio', name }, template, { root: '' });
  expect(page('Aswin Raj Kumar')).toContain('<p class="monogram">AK.</p>');
  expect(page('vignesh')).toContain('<p class="monogram">V.</p>');
  expect(page('<b> x')).toContain('<p class="monogram">&#60;X.</p>');
  expect(page('')).toContain('<p class="monogram" hidden>');
  expect(page('')).toContain('<span class="about__greeting" hidden>');
});

it('packs the website into one zip', async () => {
  const p = fromResume(sample), zip = zipSite(p, await buildSite(p, load)), inside = unzipSync(zip.bytes);
  expect(zip.name).toMatch(/^[a-z-]+-portfolio\.zip$/);
  const folder = zip.name.replace('.zip', '');
  expect(Object.keys(inside)).toEqual(expect.arrayContaining([`${folder}/index.html`, `${folder}/README.txt`, `${folder}/scene.js`, `${folder}/three.js`]));
  expect(say(inside[`${folder}/three.js`])).toContain('MIT License');
  expect(zipSite(newPortfolio(), {}).name).toBe('my-portfolio.zip');
});
