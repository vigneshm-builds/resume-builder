import { z } from 'zod';
import { TEMPLATES } from '../engine/templates';
import { DESIGNS } from '../portfolio/designs';
import { SECTION_KEYS, type Portfolio } from '../portfolio/model';
import { portfolios } from '../portfolio/store';
import { files, type SavedFile } from './files';
import { uid, type Resume } from './model';
import { store } from './store';

export type Work = { resumes: Resume[]; pdfs: SavedFile[]; sites: Portfolio[] };
const LIMIT = 50_000_000;
const invalid = 'This backup is damaged or is a different kind of file. Choose a backup saved by Resume Builder.';
const large = 'This backup is over 50 MB. Choose a smaller backup.';
const text = z.string().max(100_000), id = z.string().regex(/^\w{1,80}$/), index = z.int().nonnegative();
const list = <T extends z.ZodType>(item: T) => z.array(item).max(1000);
const words = list(text), record = z.strictObject, version = z.literal(1);
const unique = <T>(values: T[]) => new Set(values).size === values.length;
const distinct = (rows: { id: string }[]) => unique(rows.map(row => row.id));
const work = record({ id, title: text, org: text, place: text, start: text, end: text, tools: text, link: text, bullets: words, kind: text.optional() });
const resume = record({
  job: record({ name: text, advert: text }).optional(),
  id, version, updatedAt: index, step: index, branch: text, goal: z.enum(['', 'campus', 'internship', 'online']),
  hasInternship: z.boolean().nullable(), template: text.refine(x => TEMPLATES.some(t => t.id === x)), templateChosen: z.boolean(),
  order: list(z.enum(['objective','education','skills','experience','projects','achievements','certifications','positions'])).refine(unique).nullable(),
  basics: record({ name: text, role: text, phone: text, email: text, linkedin: text, github: text, site: text }), objective: text,
  education: list(record({ id, degree: text, school: text, place: text, start: text, end: text, score: text, bullets: words.optional() })).refine(distinct),
  skills: list(record({ id, label: text, items: words })).refine(distinct),
  projects: list(work).refine(distinct), experience: list(work).refine(distinct), positions: words, achievements: words, certifications: words,
});
const lines = z.record(z.string().regex(/^\d{1,8}$/), text);
const entry = record({ id, after: index, like: index, texts: lines, bullets: words, head: record({ like: index, text }).optional(), within: id.optional(), instead: index.optional() });
const pdf = record({
  id, updatedAt: index, name: text, bytes: z.string().max(13_333_336), was: lines.optional(),
  edits: record({ text: lines, gone: list(index), added: list(record({ id, after: index, text })).refine(distinct), links: lines, entries: list(entry).refine(distinct) }),
});
const picture = z.string().max(6_000_000).refine(v => !v || /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v));
const items = list(record({ id, title: text, org: text, when: text, tools: text, link: text, points: words, image: picture })).refine(distinct);
const keys = list(z.enum(SECTION_KEYS)).refine(unique);
const site = record({
  id, version, updatedAt: index, resume: z.union([id, z.literal('')]), pdfSource: text.optional(), design: text, colours: text,
  name: text, role: text, about: text, photo: picture, intro: text.optional(), aboutTitle: text.optional(), workLink: text.optional(),
  email: text, phone: text, linkedin: text, github: text, site: text, closing: text,
  titles: z.record(z.enum(SECTION_KEYS), text), order: keys.refine(x => x.length === SECTION_KEYS.length), hidden: keys,
  projects: items, experience: items, skills: items, education: items, awards: items,
}).refine(p => DESIGNS.find(d => d.id === p.design)?.colours.some(c => c.id === p.colours));
const schema = record({ version, resumes: list(resume).refine(distinct), pdfs: list(pdf).refine(distinct), sites: list(site).refine(distinct) });

function encode(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 24576) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  return s;
}
const digest = async (data: string) => encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))));
const header = 'Resume Builder backup 1\n';

export async function currentWork(): Promise<Work> {
  const [pdfs, sites] = await Promise.all([files.list(true), portfolios.list(true)]);
  return { resumes: store.list(true), pdfs, sites };
}

export async function pack(work: Work) {
  if (work.pdfs.reduce((n, f) => n + f.bytes.length, 0) * 4 / 3 > LIMIT) throw Error(large);
  const pdfs = work.pdfs.map(f => ({ ...f, bytes: encode(f.bytes) }));
  const body = JSON.stringify(schema.parse({ version: 1, ...work, pdfs }));
  const file = new File([header, await digest(body), '\n', body], 'resume-builder.backup', { type: 'application/octet-stream' });
  if (file.size > LIMIT) throw Error(large);
  return file;
}

export async function unpack(file: Blob): Promise<Work> {
  if (file.size > LIMIT) throw Error(large);
  try {
    const data = await file.text(), end = data.indexOf('\n', header.length);
    const body = data.slice(end + 1);
    if (!data.startsWith(header) || end < 0 || data.slice(header.length, end) !== await digest(body)) throw Error();
    const checked = schema.parse(JSON.parse(body));
    const pdfs: SavedFile[] = [];
    for (const f of checked.pdfs) {
      const bytes = Uint8Array.from(atob(f.bytes), c => c.charCodeAt(0));
      if (bytes.length > 10_000_000 || (await (await import('../pdf/open')).openPdf(bytes)).kind !== 'other') throw Error();
      pdfs.push({ ...f, bytes });
    }
    for (const p of checked.sites) {
      for (const image of [p.photo, ...SECTION_KEYS.flatMap(k => p[k].map(i => i.image))]) {
        if (!image) continue;
        const blob = new Blob([Uint8Array.from(atob(image.split(',')[1]), c => c.charCodeAt(0))]);
        const bitmap = await createImageBitmap(blob);
        bitmap.close();
      }
    }
    return { resumes: checked.resumes, sites: checked.sites, pdfs };
  } catch { throw Error(invalid); }
}

export function plan(incoming: Work, saved: Work) {
  const additions: Work = { resumes: [], pdfs: [], sites: [] };
  const names: string[] = [], mapped = new Map<string, string>();
  let skipped = 0, copies = 0;
  function group<T extends { id: string; updatedAt: number }>(source: T[], existing: T[], target: T[], label: (row: T) => string, remap?: Map<string, string>) {
    const ids = new Set([...existing, ...source].map(x => x.id));
    for (const item of source) {
      const old = existing.find(x => x.id === item.id);
      if (old) {
        // A previous restore may already have kept this exact version under a fresh ID.
        const match = equal(old, item) ? old : existing.find(x => equal({ ...x, id: item.id }, item));
        if (match) {
          remap?.set(item.id, match.id);
          skipped++;
          continue;
        }
      }
      let key = item.id;
      if (old) {
        do { key = uid(); } while (ids.has(key));
        copies++;
        ids.add(key);
        remap?.set(item.id, key);
      }
      target.push({ ...item, id: key });
      names.push(label(item) + (old ? ' — keep both' : ''));
    }
  }
  group(incoming.resumes, saved.resumes, additions.resumes, r => 'Resume · ' + (r.basics.name || 'Unnamed'), mapped);
  group(incoming.pdfs, saved.pdfs, additions.pdfs, f => 'PDF · ' + f.name);
  group(incoming.sites.map(p => ({ ...p, resume: mapped.get(p.resume) ?? p.resume })), saved.sites, additions.sites, p => 'Portfolio · ' + (p.name || 'Unnamed'));
  return { additions, names, skipped, copies };
}

function equal(a: unknown, b: unknown, root = true): boolean {
  if (a === b) return true;
  if (a instanceof Uint8Array && b instanceof Uint8Array) return a.length === b.length && a.every((v, i) => b[i] === v);
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k =>
    (root && k === 'updatedAt') || equal(Reflect.get(a, k), Reflect.get(b, k), false));
}

// Insert only. An item created in another tab after review is never replaced.
export async function restore({ resumes, pdfs, sites }: Work) {
  const undo: (() => unknown)[] = [];
  try {
    for (const f of pdfs) {
      await files.insert(f);
      undo.push(() => files.remove(f.id));
    }
    for (const p of sites) {
      await portfolios.insert(p);
      undo.push(() => portfolios.remove(p.id));
    }
    for (const r of resumes) {
      if (store.get(r.id) || localStorage.getItem(store.key(r.id)) !== null) throw Error();
      localStorage.setItem(store.key(r.id), JSON.stringify(r));
      undo.push(() => store.remove(r.id));
    }
  } catch {
    await Promise.allSettled(undo.reverse().map(fn => Promise.resolve().then(fn)));
    throw Error('Could not add the backup. Check free space and close other tabs of Resume Builder, then try again.');
  }
}
