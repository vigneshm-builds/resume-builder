import { afterEach, describe, expect, it, vi } from 'vitest';
import { arrange } from '../src/code/arrange';
import { gather, type CodeFile } from '../src/code/project';
import { scan } from '../src/code/scan';
import { heldBack, mainScript, quietScreen, replacesController } from '../src/data/fresh';
import { BEFORE_UPDATE } from '../src/data/storage';
import { TEMPLATES } from '../src/engine/templates';
import { GROUPS, groupOf } from '../src/ui/templateGroups';

const file = (path: string, text: string, other = false): CodeFile => {
  const spots = scan(path, text);
  return { path, text, saved: text, spots, was: spots.map(s => s.value), ...(other ? { other } : {}) } as CodeFile;
};
const said = (files: CodeFile[], g: ReturnType<typeof arrange>[number]) => g.rows.map(r => files.find(f => f.path === r.path)!.spots[r.index].value);

describe('the list beside a website', () => {
  const page = file('src/Page.tsx', 'export default () => <main><footer><p>Say hello</p></footer><h1>Asha</h1><p>I make maps</p><p>Read more</p><p>Read more</p></main>;');
  const notes = file('NOTES.md', '# Asha\n\nI make maps\n');
  const parts = [{ title: 'Asha', words: ['Asha', 'I  make maps', 'Read more'] }, { title: 'Footer', words: ['Say hello', 'Not in the code'] }];

  it('follows the page, not the order of the code', () => {
    const files = [notes, page], groups = arrange(files, parts);
    expect(groups.filter(g => g.kind === 'part').map(g => [g.title, said(files, g)])).toEqual([['Asha', ['Asha', 'I make maps', 'Read more']], ['Footer', ['Say hello']]]);
  });
  it('shows every place once and loses none', () => {
    const files = [notes, page], rows = arrange(files, parts).flatMap(g => g.rows.map(r => `${r.path} ${r.index}`));
    expect(new Set(rows).size).toBe(rows.length);
    expect(rows.length).toBe(notes.spots.length + page.spots.length);
  });
  it('never takes words from notes while the page has them', () => {
    expect(arrange([notes, page], parts).filter(g => g.kind === 'part').flatMap(g => g.rows).every(r => r.path === 'src/Page.tsx')).toBe(true);
  });
  it('says when the same words are elsewhere in the code', () => {
    const row = arrange([page], parts)[0].rows[2];
    expect(row.twins).toHaveLength(1);
    expect(row.nth).toBe(0);
  });
  it('keeps changed words in their part, whichever words the page shows', () => {
    const changed = { ...page, spots: page.spots.map(s => (s.value === 'I make maps' ? { ...s, value: 'I draw maps' } : s)) };
    for (const words of ['I make maps', 'I draw maps']) expect(said([changed], arrange([changed], [{ title: 'Asha', words: ['Asha', words] }])[0])).toEqual(['Asha', 'I draw maps']);
  });
  it('takes the heading, not the name on the browser tab', () => {
    const html = file('index.html', '<title>Asha</title><h1>Asha</h1>'), row = arrange([html], [{ title: 'Asha', words: ['Asha'] }])[0].rows[0];
    expect(html.spots[row.index].name).toBe('h1');
    expect(row.twins).toHaveLength(1);
  });
  it('counts every page of a plain website as part of it', async () => {
    const site: Record<string, string> = { 'index.html': '<h1>Asha</h1><script src="a.js"></script>', 'about.html': '<h1>About me</h1>', 'a.js': 'document.title = "Asha Example";', 'NOTES.md': '# Do this later' };
    const { files } = await gather(Object.keys(site).map(path => ({ path, size: site[path].length })), async p => (site[p] === undefined ? null : new TextEncoder().encode(site[p])));
    expect(files.filter(f => f.other).map(f => f.path)).toEqual(['NOTES.md']);
  });
  it('goes by file when there is no page', () => {
    expect(arrange([notes, page], []).map(g => [g.title, g.kind])).toEqual([['src/Page.tsx', 'part'], ['NOTES.md', 'file']]);
    expect(arrange([notes], [])[0].kind).toBe('part');
  });
});

describe('moving to a new version', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('ignores the first worker even when WebKit already reports it as the controller', () => {
    const first = {} as ServiceWorker, next = {} as ServiceWorker;
    expect(replacesController(first, null)).toBe(false);
    expect(replacesController(first, first)).toBe(false);
    expect(replacesController(null, first)).toBe(false);
    expect(replacesController(next, first)).toBe(true);
  });

  it('only refreshes by itself where nothing is half done', () => {
    for (const h of ['', '#/', '#/templates', '#/templates/jake', '#/portfolio', '#/portfolio?resume=abc', '#/portfolio/look/code-editor?pdf=abc', '#/licences']) expect(quietScreen(h), h).toBe(true);
    for (const h of ['#/edit/abc/1', '#/portfolio/abc123', '#/file/abc', '#/code', '#/portfolio?source=upload', '#/portfolio/look/code-editor?source=upload']) expect(quietScreen(h), h).toBe(false);
  });
  it('finds the main script of a page', () => {
    expect(mainScript('<script type="module" crossorigin src="./assets/index-Ab_1.js"></script>')).toBe('index-Ab_1.js');
    expect(mainScript('<p>Offline</p>')).toBeUndefined();
  });
  it('waits for a screen that is busy', () => {
    const target = new EventTarget();
    vi.stubGlobal('dispatchEvent', (e: Event) => target.dispatchEvent(e));
    expect(heldBack()).toBe('');
    target.addEventListener(BEFORE_UPDATE, e => { e.preventDefault(); (e as CustomEvent).detail.reason = 'Reading a PDF'; });
    expect(heldBack()).toBe('Reading a PDF');
  });
});

it('puts every template in one group', () => {
  for (const t of TEMPLATES) expect(Object.keys(GROUPS), t.id).toContain(groupOf(t.id));
});
