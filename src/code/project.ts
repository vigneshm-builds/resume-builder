import { unzipSync, zipSync, type Zippable } from 'fflate';
import { canScan, CannotChange, replace, scan, type Spot } from './scan';

export interface CodeFile { path: string; text: string; /** as it is on disk */ saved: string; spots: Spot[]; /** the saved words of each spot */ was: string[] }
export interface Source { name: string; kind: 'folder' | 'zip' | 'copy' | 'studio'; files: CodeFile[]; /** Files whose words we cannot reach */ unread: string[]; read(path: string): Promise<Uint8Array | null>; write?(f: CodeFile): Promise<void> }

const SKIP = /(?:^|\/)(?:node_modules|bower_components|vendor|dist|build|out|coverage|__MACOSX|\.[^/]+)\//, SKIP_FILE = /(?:^|\/)\.[^/]+$|\.min\.\w+$|(?:^|\/)(?:package-lock|npm-shrinkwrap|composer)\.json$/;
const OTHER = /\.(?:vue|svelte|astro|php|mdx|pug|hbs|ejs)$/i, MOST = 1_000_000, LIBRARY = 150_000;
export const skipped = (path: string) => SKIP.test(path) || SKIP_FILE.test(path);
const decode = (b: Uint8Array) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b);

export function openFile(path: string, text: string): CodeFile { const spots = scan(path, text); return { path, text, saved: text, spots, was: spots.map(s => s.value) }; }
export const changed = (f: CodeFile) => f.text !== f.saved;

/** Reads every file that has words in it. `all` lists the paths, `read` gives the bytes. */
export async function gather(all: { path: string; size: number }[], read: Source['read']) {
  const files: CodeFile[] = [], unread: string[] = [];
  for (const { path, size } of all) {
    if (skipped(path)) continue;
    if (OTHER.test(path)) { unread.push(path); continue; }
    if (!canScan(path)) continue;
    // A script this long is a library, such as three.js, and not something a person wrote
    if (size > (/\.[mc]?js$/i.test(path) ? LIBRARY : MOST)) { unread.push(path); continue; }
    try { const b = await read(path); if (b) { const f = openFile(path, decode(b)); if (f.spots.length) files.push(f); } } catch { unread.push(path); }
  }
  // Start with the file that says the most
  const weight = (f: CodeFile) => f.spots.filter(s => s.main).length - (/readme|\.md$|config|test/i.test(f.path) ? 1e6 : 0) + (/(?:^|\/)index\.html?$/i.test(f.path) && f.spots.some(s => s.kind === 'html' && s.name === 'h1') ? 1e5 : 0);
  return { files: files.sort((a, b) => weight(b) - weight(a)), unread };
}

export function change(f: CodeFile, i: number, value: string): CodeFile {
  const text = replace(f.path, f.text, f.spots[i], value);
  if (text === f.text) return f;
  const spots = scan(f.path, text);
  return { ...f, text, spots, was: spots.length < f.spots.length ? f.was.filter((_, k) => k !== i) : f.was };
}

type Dir = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle> };
export const canOpenFolder = () => 'showDirectoryPicker' in window;
export async function openFolder(): Promise<Source> {
  const root = await (window as unknown as { showDirectoryPicker(o: object): Promise<Dir> }).showDirectoryPicker({ id: 'portfolio-code', mode: 'readwrite' }), handles = new Map<string, FileSystemFileHandle>(), all: { path: string; size: number }[] = [];
  const look = async (dir: Dir, at: string) => { for await (const h of dir.values()) { const path = at + h.name; if (h.kind === 'directory') { if (!skipped(`${path}/`)) await look(h as Dir, `${path}/`); } else { handles.set(path, h as FileSystemFileHandle); all.push({ path, size: canScan(path) ? (await (h as FileSystemFileHandle).getFile()).size : 0 }); } } };
  await look(root, '');
  // The website may need files we do not look for words in, so those are fetched when asked for
  const find = async (path: string) => { const known = handles.get(path); if (known) return known; let dir: FileSystemDirectoryHandle = root; const parts = path.split('/'), file = parts.pop()!; try { for (const p of parts) dir = await dir.getDirectoryHandle(p); return await dir.getFileHandle(file); } catch { return null; } };
  const read = async (path: string) => { const h = await find(path); return h ? new Uint8Array(await (await h.getFile()).arrayBuffer()) : null; };
  return { name: root.name, kind: 'folder', read, ...await gather(all, read), async write(f) {
    const now = await read(f.path);
    if (!now || decode(now) !== f.saved) throw new CannotChange(`${f.path} was changed in another program.`);
    const w = await handles.get(f.path)!.createWritable(); await w.write(f.text); await w.close();
  } };
}
/** A project opened by tools/studio.ts, which runs it and saves every change at once */
export async function openStudio(key: string): Promise<Source & { site: string; reload: boolean }> {
  const headers = { 'x-studio-key': key }, r = await fetch('/studio-api/project', { headers });
  if (!r.ok) throw new CannotChange('Open the address shown in the terminal.');
  const got = await r.json() as { name: string; site: string; reload: boolean; unread: string[]; files: { path: string; text: string }[] };
  return { ...got, kind: 'studio', files: got.files.map(f => openFile(f.path, f.text)), read: async () => null, async write(f) {
    const a = await fetch('/studio-api/file', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ path: f.path, was: f.saved, text: f.text }) }).catch(() => null);
    if (!a?.ok) throw new CannotChange(a ? (await a.json() as { problem: string }).problem : 'The terminal window that runs your project is closed, so nothing was saved. Start it again.');
  } };
}
/** A folder in browsers that can only read it. The changed copy is downloaded. */
export async function openCopy(list: FileList): Promise<Source> {
  const all = [...list].map(file => ({ file, path: file.webkitRelativePath.split('/').slice(1).join('/'), size: file.size })), by = new Map(all.map(a => [a.path, a.file]));
  const read = async (path: string) => { const f = by.get(path); return f ? new Uint8Array(await f.arrayBuffer()) : null; };
  return { name: list[0]?.webkitRelativePath.split('/')[0] || 'portfolio', kind: 'copy', read, ...await gather(all, read) };
}
export async function openZip(name: string, bytes: Uint8Array): Promise<Source & { all: Record<string, Uint8Array>; top: string }> {
  let room = 300_000_000;
  const all = unzipSync(bytes, { filter: f => { if (/(?:^|\/)(?:node_modules|\.git)\//.test(f.name)) return false; room -= f.originalSize; if (room < 0) throw new CannotChange('This zip is too large. Take out videos and node_modules, then try again.'); return !f.name.endsWith('/'); } });
  const names = Object.keys(all), first = names.find(n => !n.startsWith('__MACOSX'))?.split('/')[0] ?? '', top = first && names.every(n => n.startsWith(`${first}/`) || n.startsWith('__MACOSX')) ? `${first}/` : '';
  const read = async (path: string) => all[top + path] ?? null;
  return { name: name.replace(/\.zip$/i, ''), kind: 'zip', all, top, read, ...await gather(names.filter(n => n.startsWith(top)).map(n => ({ path: n.slice(top.length), size: all[n].length })), read) };
}
/** Everything in a zip project, or only the changed files of a folder */
export function pack(s: Source, files: CodeFile[]): Uint8Array<ArrayBuffer> {
  const { all, top = '' } = s as Partial<{ all: Record<string, Uint8Array>; top: string }>, inside: Zippable = {}, text = new TextEncoder();
  for (const [n, b] of Object.entries(all ?? {})) inside[n] = [b, { level: /\.(?:png|jpe?g|webp|woff2?|mp4|glb|pdf)$/i.test(n) ? 0 : 6 }];
  for (const f of files) if (changed(f)) inside[top + f.path] = text.encode(f.text);
  return zipSync(inside) as Uint8Array<ArrayBuffer>;
}

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
export interface Place { path: string; index: number }
/** The places in the code behind words clicked on a page. `texts` goes from the clicked element outwards. */
export function findWords(files: CodeFile[], texts: string[]): Place[] {
  const every = files.flatMap(f => f.spots.map((s, index) => ({ path: f.path, index, s, v: flat(s.value) }))).filter(x => x.v && x.s.main && !/\.md$/i.test(x.path));
  const strip = ({ path, index }: Place) => ({ path, index });
  for (const t of texts.map(flat).filter(Boolean)) {
    const exact = every.filter(x => x.v === t);
    if (exact.length) return exact.map(strip);
    // Words joined on the page from several places in the code
    const parts = every.filter(x => x.v.length > 2 && t.includes(x.v) && x.v.length > t.length * 0.25);
    if (parts.length) return parts.sort((a, b) => b.v.length - a.v.length).slice(0, 8).map(strip);
  }
  return [];
}
