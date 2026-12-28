import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { change, findWords, openZip, pack } from '../src/code/project';
import { hasPlainIndex, pagesOf } from '../src/code/preview';
import { CannotChange, replace, scan } from '../src/code/scan';
import { buildSnapshot } from '../src/code/snapshot';
import { studioPreview } from '../tools/studio-preview';

const nasty = `It's "50%" \`tick\` \${x} <b> & &amp; {y} \\n back\\slash தமிழ் 🎉`;
const main = (p: string, t: string) => scan(p, t).filter(s => s.main).map(s => s.value);
const zipped = (files: Record<string, string>) => openZip('portfolio.zip', zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)]))));
const FILES: Record<string, string> = {
  'index.html': '\ufeff<!doctype html>\r\n<html lang="en"><head><title>Asha &amp; co</title><meta name="description" content="My work"></head>\r\n<body class="dark flex">\r\n  <h1>\r\n    Hello,\r\n    I am <span>Asha</span>\r\n  </h1>\r\n  <img src=me.png alt=Portrait>\r\n  <a href=\'https://github.com/asha\'>GitHub</a><button>Say hi</button>\r\n<script>const words = "Loading my work"; document.title = words;</script></body></html>\r\n',
  'src/App.jsx': `import React from 'react';\nimport './app.css';\nconst projects = [{ title: "River map", description: 'Maps 40 rivers.', image: "/img/river.png", color: '#ff0000' }];\nexport default function App() {\n  return (\n    <main className="flex items-center gap-4" id="top">\n      <h1>Hi, I&apos;m\n        Asha</h1>\n      <p>{\`I build \${projects.length} things.\`}</p>\n      <img src="/a.png" alt="A river" />\n      <a href="mailto:asha@example.com">Email me</a>\n      {open === 'Very Open' && <Card label={"See more"} />}\n    </main>\n  );\n}\n`,
  'src/data.ts': `type Tone = 'Loud Tone' | 'Soft Tone';\nexport const about: string = 'I like maps.';\nexport const skills: string[] = ['Python', 'React'];\nexport const cast = <Tone>'x';\n`,
  'data/me.json': '{\r\n  "name": "Asha",\r\n  "bio": "Line one\\nLine \\"two\\"",\r\n  "logo": "/logo.svg"\r\n}\r\n',
  'README.md': '---\ntitle: My site\n---\n# Hello there\n\n- One thing\n\n```js\nconst no = "Not This One";\n```\nLast words.\n',
};

describe('finding the words in code', () => {
  it('finds what visitors read and leaves out the plumbing', () => {
    expect(main('index.html', FILES['index.html'])).toEqual(['Asha & co', 'My work', 'Hello, I am', 'Asha', 'Portrait', 'https://github.com/asha', 'GitHub', 'Say hi', 'Loading my work']);
    expect(main('src/App.jsx', FILES['src/App.jsx'])).toEqual(['River map', 'Maps 40 rivers.', "Hi, I'm Asha", 'I build', 'things.', 'A river', 'mailto:asha@example.com', 'Email me', 'See more']);
    expect(main('src/data.ts', FILES['src/data.ts'])).toEqual(['I like maps.', 'Python', 'React']);
    expect(main('data/me.json', FILES['data/me.json'])).toEqual(['Asha', 'Line one\nLine "two"']);
    expect(main('README.md', FILES['README.md'])).toEqual(['My site', 'Hello there', 'One thing', 'Last words.']);
  });
  it('keeps class names and other strings available', () => expect(scan('src/App.jsx', FILES['src/App.jsx']).find(s => s.value.startsWith('flex'))?.main).toBe(false));
  it('knows the line and the role', () => {
    expect(scan('src/App.jsx', FILES['src/App.jsx']).find(s => s.value === 'Email me')).toMatchObject({ line: 11, role: 'link' });
    expect(scan('index.html', FILES['index.html']).find(s => s.value === 'Say hi')?.role).toBe('button');
  });
  it('copes with escapes at the edge of a template', () => {
    const code = 'const a = `\\r\\n`, b = `Dear all\\n`;', s = scan('a.js', code);
    expect(s.map(x => x.value)).toEqual(['\r\n', 'Dear all\n']);
    expect(replace('a.js', code, s[1], 'Dear you\n')).toContain('`Dear you');
  });
  it('refuses code it cannot understand', () => expect(() => scan('a.js', 'const = ;')).toThrow());
});

describe.each(Object.entries(FILES))('changing words in %s', (path, text) => {
  const spots = scan(path, text);
  it('changes nothing when the words are the same', () => { for (const s of spots) expect(replace(path, text, s, s.value)).toBe(text); });
  it('keeps awkward characters, and every other byte', () => {
    let tried = 0;
    for (const s of spots) {
      let next: string;
      try { next = replace(path, text, s, nasty); } catch (e) { expect(e).toBeInstanceOf(CannotChange); expect(s.kind).toBe('md'); continue; }
      tried++;
      expect(next.startsWith(text.slice(0, s.start))).toBe(true); expect(next.endsWith(text.slice(s.end))).toBe(true);
      expect(scan(path, next).find(x => x.start === s.start || x.start === s.start + 1)?.value).toBe(nasty);
    }
    expect(tried).toBeGreaterThan(path.endsWith('.md') ? -1 : 2);
  });
  it('can go back to exactly the file it was', () => {
    for (const s of spots.filter(x => x.main)) {
      const next = replace(path, text, s, 'Other words'), now = scan(path, next).find(x => x.value === 'Other words')!;
      expect(scan(path, replace(path, next, now, s.value)).map(x => x.value)).toEqual(spots.map(x => x.value));
    }
  });
});
it('will not touch a file that changed underneath', () => {
  const s = scan('a.json', '{"name":"Asha"}')[0];
  expect(() => replace('a.json', '{ "name":"Asha"}', s, 'B')).toThrow(CannotChange);
});

describe('a whole project', () => {
  const make = async () => {
    const files: Record<string, string> = { 'site/index.html': '<h1>Hi <b>Asha</b></h1><p>Maps for farmers.</p>', 'site/data.js': "export const jobs = [{ title: 'Intern' }, { title: 'Intern' }];", 'site/bad.js': 'const = ;', 'site/Card.vue': '<p>Hi</p>', 'site/node_modules/x/index.js': "const a = 'Do Not Read';", 'site/.env': 'KEY=1' };
    return { files, source: await openZip('asha.zip', zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))) };
  };
  it('reads what it can and names what it cannot', async () => {
    const { source } = await make();
    expect(source.files.map(f => f.path)).toEqual(['index.html', 'data.js']);
    expect(source.unread.sort()).toEqual(['Card.vue', 'bad.js']);
  });
  it('packs the whole project with only the new words changed', async () => {
    const { source, files } = await make(), f = source.files[0], next = change(f, f.spots.findIndex(s => s.value === 'Asha'), 'Vignesh');
    expect(next.was).toContain('Asha');
    const out = unzipSync(pack(source, [next, source.files[1]]));
    expect(strFromU8(out['site/index.html'])).toBe(files['site/index.html'].replace('Asha', 'Vignesh'));
    expect(strFromU8(out['site/data.js'])).toBe(files['site/data.js']);
  });
  it('finds clicked words, all places they are in, and joined words', async () => {
    const { source } = await make();
    expect(findWords(source.files, ['Maps for\n farmers.'])).toHaveLength(1);
    expect(findWords(source.files, ['Intern'])).toHaveLength(2);
    expect(findWords(source.files, ['Hi Asha']).map(p => source.files[0].spots[p.index].value)).toEqual(['Asha']);
    expect(findWords(source.files, ['Not there at all'])).toEqual([]);
  });
});

describe('a Next.js portfolio with a finished export', () => {
  const project = {
    'package.json': '{"dependencies":{"next":"16.0.0"},"scripts":{"dev":"next dev"}}',
    'tsconfig.json': '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}',
    'src/app/page.tsx': `import { Dashboard } from '@/components/Dashboard'; export default function Home() { return <main><h1>Sensor lab</h1><Dashboard /></main>; }`,
    'src/components/Dashboard.tsx': `import { metrics } from '../data/metrics'; export const Dashboard = () => <>{metrics.map(report => <article key={report.id}>{report.stat}</article>)}</>;`,
    'src/data/metrics.ts': `export const metrics = [{title:'Secondary', stat:'94%', id:'MACRO', className:'bg-red-400', color:'#fff', img:'/icons/lab.svg'}, {stat:'97.6%'}, {stat:'7.7'}, {short:'CRM',tools:['PyQt5','SQL','BERT','TF-IDF','Node.js','SQLAlchemy']}];`,
    'screens/Sample.tsx': `export const Sample = () => <h1>Example words which are unused</h1>;`,
    'out/index.html': `<!doctype html><head><link rel="stylesheet" href="/_next/static/page.css"><script src="/_next/main.js"></script></head>
      <body><div id="loader">Loading</div><h1>Sensor lab</h1><p>Accuracy <strong>94%</strong></p>
      <img src="/plot.svg" srcset="/plot.svg 1x" onload="bad()"><script>document.body.append('never run');</script>
      <iframe src="https://example.com/"></iframe></body>`,
    'out/_next/static/page.css': `@import 'extra.css'; #loader{position:fixed;inset:0} h1{background-image:url('../../plot.svg')}`,
    'out/_next/static/extra.css': 'h1{color:rgb(20, 30, 40)}',
    'out/plot.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32"/></svg>',
  };
  const open = (files: Record<string, string> = project) => openZip('sensor-lab.zip', zipSync(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, strToU8(t)]))));

  it('displays a self-contained still preview while leaving the build out of the editable files', async () => {
    for (const dir of ['out', 'dist', 'build']) {
      const source = await open(Object.fromEntries(Object.entries(project).map(([p, t]) => [p.replace(/^out\//, `${dir}/`), t])));
      expect(source.build).toBe(`${dir}/index.html`);
      expect(source.files.every(f => !f.path.startsWith(`${dir}/`))).toBe(true);
      const preview = await buildSnapshot(source.read, source.build!);
      expect(preview).toContain('<strong>94%</strong>');
      expect(preview).toContain('color:rgb(20, 30, 40)');
      expect(preview.match(/data:image\/svg\+xml;base64,/g)).toHaveLength(2);
      expect(preview).toContain("getComputedStyle(e).position !== 'fixed'");
      expect(preview).not.toMatch(/never run|main\.js|srcset|onload=|<iframe/);
      const edited = change(source.files[0], source.files[0].spots.findIndex(s => s.value === 'Sensor lab'), 'New name');
      expect(strFromU8(unzipSync(pack(source, [edited]))[`${dir}/index.html`])).toBe(project['out/index.html']);
    }
  });

  it('opens a built Next.js project in Studio even when its packages are missing', async () => {
    const source = await open();
    expect(pagesOf(source.files)).toEqual([]);
    expect(await studioPreview(JSON.parse(project['package.json']), false, async () => hasPlainIndex(source.files), async () => source.build))
      .toMatchObject({ kind: 'still', build: 'out/index.html', reason: /packages are not installed/ });
  });

  it('puts the Next page and its imported data ahead of an unused sample', async () => {
    const { files } = await open();
    expect(files.filter(f => f.spots.some(s => s.main)).map(f => [f.path, f.other])).toEqual([
      ['src/app/page.tsx', false], ['src/data/metrics.ts', false], ['screens/Sample.tsx', true],
    ]);
  });

  it('exposes stats and tool names and keeps plumbing out of the default view', () => {
    const path = 'src/data/metrics.ts', before = project[path], spots = scan(path, before);
    expect(spots.filter(s => s.main).map(s => s.value)).toEqual([
      'Secondary', '94%', '97.6%', '7.7', 'CRM', 'PyQt5', 'SQL', 'BERT', 'TF-IDF', 'Node.js', 'SQLAlchemy',
    ]);
    expect(replace(path, before, spots.find(s => s.value === '94%')!, '95%')).toBe(before.replace('94%', '95%'));
  });

  it('uses only a sure match to the clicked words in Studio', async () => {
    const { files } = await open();
    const exact = findWords(files, ['94%', 'Secondary 94%', 'Secondary'], true);
    expect(exact).toHaveLength(1);
    expect(files.find(f => f.path === exact[0].path)?.spots[exact[0].index].value).toBe('94%');
    expect(findWords(files, ['93%', 'Secondary 93%', 'Secondary'], true)).toEqual([]);
    expect(findWords(files, ['Example words which are unused'], true)).toEqual([]);
  });
});

describe('choosing between current files and an older build', () => {
  const oldBuild = '<h1>Old export</h1>';

  it('previews and edits a plain site’s current index.html with an old dist folder', async () => {
    const source = await zipped({ 'index.html': '<h1>Current garden</h1>', 'dist/index.html': oldBuild });
    expect(pagesOf(source.files)).toEqual(['index.html']);
    expect(source.build).toBeUndefined();
    const index = source.files.find(f => f.path === 'index.html')!;
    const updated = change(index, 0, 'Spring garden');
    expect(updated.text).toBe('<h1>Spring garden</h1>');
    expect(strFromU8(unzipSync(pack(source, [updated]))['dist/index.html'])).toBe(oldBuild);
    const findBuild = vi.fn(async () => 'dist/index.html');
    expect(await studioPreview({}, false, async () => hasPlainIndex(source.files), findBuild)).toEqual({ kind: 'plain' });
    expect(findBuild).not.toHaveBeenCalled();
  });

  it('keeps the built Vite preview available when the source needs Vite', async () => {
    const manifest = { scripts: { dev: 'vite' }, devDependencies: { vite: '^8' } };
    const source = await zipped({
      'index.html': '<title>Current Vite project</title><div id="app"></div><script type="module" src="/src/main.js"></script>',
      'src/main.js': 'document.querySelector("#app").textContent = "Hello from Vite";',
      'package.json': JSON.stringify(manifest),
      'dist/index.html': oldBuild,
    });
    expect(pagesOf(source.files)).toEqual([]);
    expect(source.build).toBe('dist/index.html');
    expect(await buildSnapshot(source.read, source.build!)).toContain(oldBuild);
    const canServeIndex = async () => hasPlainIndex(source.files);
    const findBuild = async () => source.build;
    expect(await studioPreview(manifest, false, canServeIndex, findBuild)).toMatchObject({ kind: 'still', build: 'dist/index.html' });
    expect(await studioPreview(manifest, true, canServeIndex, findBuild)).toEqual({ kind: 'live', script: 'dev' });
  });
});

describe('Studio preview selection', () => {
  const noPlainIndex = async () => false;
  it('prefers a runnable script to an existing build', async () => {
    const oldBuild = vi.fn(async () => 'out/index.html');
    const scripts = { dev: 'vite', start: 'next start' };
    expect(await studioPreview({ scripts, devDependencies: { vite: '^8' } }, true, noPlainIndex, oldBuild)).toEqual({ kind: 'live', script: 'dev' });
    expect(await studioPreview({ scripts: { start: 'node server.js' } }, false, noPlainIndex, oldBuild)).toEqual({ kind: 'live', script: 'start' });
    expect(oldBuild).not.toHaveBeenCalled();
  });

  it('explains why it falls back to the build', async () => {
    const oldBuild = async () => 'dist/index.html';
    expect(await studioPreview({}, false, noPlainIndex, oldBuild)).toMatchObject({ kind: 'still', build: 'dist/index.html', reason: /no script/ });
    expect(await studioPreview({ scripts: { dev: 'next dev' }, dependencies: { next: '^16' } }, false, noPlainIndex, oldBuild)).toMatchObject({ kind: 'still', reason: /packages are not installed/ });
  });
});
