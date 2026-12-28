import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { change, findWords, openZip, pack } from '../src/code/project';
import { CannotChange, replace, scan } from '../src/code/scan';

const nasty = `It's "50%" \`tick\` \${x} <b> & &amp; {y} \\n back\\slash தமிழ் 🎉`;
const main = (p: string, t: string) => scan(p, t).filter(s => s.main).map(s => s.value);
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
