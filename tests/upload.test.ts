import { readFile } from 'node:fs/promises';
import * as js from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { SAMPLES } from '../src/data/samples';
import { layout } from '../src/engine/layout';
import { makePdf } from '../src/engine/pdf';
import { templateById } from '../src/engine/templates';
import * as open from '../src/pdf/open';
import { existingWebsite, fromUploadedResume } from '../src/portfolio/resumeSource';
import { model, sections, titles, type NewEntry } from '../src/pdf/entries';
import { CannotEdit, latin, readPage, type Page } from '../src/pdf/read';
import { spareWith } from '../src/pdf/spare';
import { matchEdits, remember } from '../src/pdf/match';
import { followLink, noEdits, safeLink, writePage, type Edits } from '../src/pdf/write';
import { extract, fontsFor, readFont } from './helpers';
import { type3Resume } from './type3-fixture';

const spare = spareWith(readFont), load = async (f: string) => readPage(new Uint8Array(await readFile(`tests/files/${f}.pdf`)), js);
const save = (p: Page, e: Partial<Edits>, redraw?: number[], how?: 'letters' | 'wrap') => writePage(p, { ...noEdits(), ...e }, spare, redraw, how);
const find = (p: Page, s: string) => p.blocks.find(b => b.text.includes(s))!;
/** Every letter with its place, read back from the finished file */
const places = (p: Page) => p.blocks.flatMap(b => b.rows.flatMap(r => r.gl.map(g => ({ u: g.u, x: g.x, y: g.y }))));
const everything = async (bytes: Uint8Array) => {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  return doc.context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFRawStream ? (() => { try { return latin(decodePDFRawStream(o).decode()); } catch { return ''; } })() : o.toString())).join('\n');
};

it('waits for fonts that arrive after the PDF drawing instructions', async () => {
  const bytes = new Uint8Array(await readFile('tests/files/browser.pdf'));
  const task = js.getDocument({ data: bytes.slice(), verbosity: 0, fontExtraProperties: true });
  const page = await (await task.promise).getPage(1);
  const get = page.commonObjs.get.bind(page.commonObjs);
  // Firefox may deliver the font after getOperatorList has already resolved.
  const delayed = vi.spyOn(page.commonObjs, 'get').mockImplementation((id, ready, failed) => {
    if (!ready) throw Error('Font is still loading');
    return get(id, (font: unknown) => queueMicrotask(() => ready(font)), failed);
  });
  const api = { ...js, getDocument: () => ({
    promise: Promise.resolve({ getPage: async () => page }), destroy: () => task.destroy(),
  }) } as unknown as typeof js;
  const result = await readPage(bytes, api);
  expect(delayed).toHaveBeenCalled();
  expect(result.fonts.size).toBeGreaterThan(0);
});

describe('our own PDFs', () => {
  it('open again as a new resume that prints the same', async () => {
    const id = Object.keys(SAMPLES)[0], r = { ...SAMPLES[id], template: id }, fonts = await fontsFor(templateById(id)), pdf = await makePdf(r, layout(r, templateById(id), fonts), fonts);
    const back = (await open.ourResume(pdf))!;
    expect(back.id).not.toBe(r.id);
    const again = await makePdf(back, layout(back, templateById(back.template), fonts), fonts);
    expect(await extract(again)).toEqual(await extract(pdf));
  });
  it('are told apart from other PDFs', async () => { expect(await open.ourResume(new Uint8Array(await readFile('tests/files/browser.pdf')))).toBeNull(); });
});

it('recognizes an uploaded PDF again without secure-context cryptography', async () => {
  const page = await load('browser');
  const opened = vi.spyOn(open, 'openPdf').mockResolvedValue({ kind: 'other', page });
  const crypto = globalThis.crypto;
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  try {
    const bytes = page.bytes.slice();
    const saved = await fromUploadedResume(bytes.buffer);
    expect(saved.pdfSource).toBeTruthy();
    expect(existingWebsite(await fromUploadedResume(bytes.buffer), [saved])).toBe(saved);
    bytes[bytes.length - 1] ^= 1;
    expect(existingWebsite(await fromUploadedResume(bytes.buffer), [saved])).toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
    opened.mockRestore();
  }
});

describe.each(['word-calibri', 'word-times', 'browser'])('an uploaded PDF: %s', f => {
  it('is unchanged without edits', async () => { const p = await load(f); expect((await save(p, {})).bytes).toBe(p.bytes); });
  it('keeps every letter in place when all lines are written again', async () => {
    const p = await load(f), q = await readPage((await save(p, {}, p.blocks.map(b => b.id))).bytes, js), a = places(p), b = places(q);
    expect(q.blocks.map(x => x.text)).toEqual(p.blocks.map(x => x.text));
    expect(Math.max(...a.map((g, i) => Math.abs(g.x - b[i].x) + Math.abs(g.y - b[i].y)))).toBeLessThan(0.7);
  });
  it.each(['letters', 'wrap'] as const)('looks the same when every letter is typed again: %s', async how => {
    const p = await load(f), q = await readPage((await save(p, {}, p.blocks.map(b => b.id), how)).bytes, js), a = places(p), b = places(q);
    expect(q.blocks.map(x => [x.text, x.rows.length])).toEqual(p.blocks.map(x => [x.text, x.rows.length]));
    expect(Math.max(...a.map((g, i) => Math.abs(g.x - b[i].x) + Math.abs(g.y - b[i].y)))).toBeLessThan(1.5);
  });
  it('keeps a renamed label bold and drops a cleared bullet whole', async () => {
    const p = await load(f), b = find(p, 'Software:'), dot = p.blocks.filter(x => x.bullet.length || x.dot)[1];
    const q = await readPage((await save(p, { text: { [b.id]: 'Programming Languages: C, Java', [dot.id]: ' ' } })).bytes, js), n = find(q, 'Programming');
    const bold = n.words.map(w => /bold/i.test(q.fonts.get(w.gl[0].font)!.name)); expect(bold).toEqual([true, true, false, false]);
    expect(q.blocks).toHaveLength(p.blocks.length - 1); expect(q.blocks.filter(x => x.bullet.length || x.dot)).toHaveLength(p.blocks.filter(x => x.bullet.length || x.dot).length - 1);
  });
  it('puts saved edits back on the right line', async () => {
    const p = await load(f), b = find(p, 'CGPA'), e = { ...noEdits(), text: { [b.id]: 'CGPA: 9' } }, was = remember(p, e);
    const moved = { ...p, blocks: p.blocks.map(x => ({ ...x, id: x.id + 1 })) };
    expect(matchEdits(moved, e, was)).toEqual({ lost: 0, edits: { ...e, text: { [b.id + 1]: 'CGPA: 9' } } });
    expect(matchEdits({ ...p, blocks: [] }, e, was).lost).toBe(1);
  });
  it('wraps a longer line and moves only what is below it', async () => {
    const p = await load(f), b = p.blocks.filter(x => x.bullet.length || x.dot)[1], text = `${b.text} and showed the complete work to the whole class during the final review of the year`;
    const q = await readPage((await save(p, { text: { [b.id]: text } })).bytes, js), n = q.blocks[b.id];
    expect(n.text).toBe(text); expect(n.rows.length).toBe(2);
    p.blocks.forEach(o => { if (o.id !== b.id) expect(q.blocks[o.id].rows[0].y - o.rows[0].y).toBeCloseTo(o.id < b.id ? 0 : -b.lead, 1); });
  });
  it('removes the old email everywhere and updates its link', async () => {
    const p = await load(f), b = find(p, '@'), old = /[\w.]+@[\w.]+/.exec(b.text)![0], { bytes } = await save(p, { text: { [b.id]: b.text.replace(old, 'zoya.quill77@jmail.org') } }), out = await extract(bytes);
    expect(out.text).toContain('zoya.quill77@jmail.org'); expect(out.text).not.toContain(old);
    expect(out.links).toContain('mailto:zoya.quill77@jmail.org'); expect(out.links.join()).not.toContain(old); expect(out.links).toHaveLength(2);
    expect(await everything(bytes)).not.toContain(old);
    const before = await PDFDocument.load(p.bytes), after = await PDFDocument.load(bytes), key = PDFName.of('Contents'), c = before.getPage(0).node.get(key), refs = c instanceof PDFRef ? [c] : (c as PDFArray).asArray();
    for (const r of refs) expect(after.context.lookup(r)).toBeUndefined();
  });
  it('deletes and adds bullets with the same look', async () => {
    const p = await load(f), b = p.blocks.filter(x => x.bullet.length || x.dot)[1];
    const less = await readPage((await save(p, { gone: [b.id] })).bytes, js);
    expect(less.blocks.map(x => x.text)).toEqual(p.blocks.filter(x => x !== b).map(x => x.text));
    const more = await readPage((await save(p, { added: [{ id: 'a', after: b.id, text: 'Won first prize among 45 teams' }] })).bytes, js), n = find(more, 'Won first');
    expect(!!(n.bullet.length || n.dot)).toBe(true); expect(n.x0).toBeCloseTo(b.x0, 1); expect(more.blocks).toHaveLength(p.blocks.length + 1);
  });
  it('can be uploaded and edited again', async () => {
    const p = await load(f), b = find(p, 'CGPA'), q = await readPage((await save(p, { text: { [b.id]: 'CGPA: 9.71/10 (Rank 3)' } })).bytes, js), c = find(q, 'CGPA');
    const out = await extract((await save(q, { text: { [c.id]: 'CGPA: 9.75/10' } })).bytes);
    expect(out.text).toContain('CGPA: 9.75/10'); expect(out.text).not.toContain('Rank');
  });
  it('prints the rupee sign and accents', async () => {
    const p = await load(f), b = find(p, 'CGPA'), r = await save(p, { text: { [b.id]: 'Raised ₹5 lakh for a café' } });
    expect(r.missing).toEqual([]); expect((await extract(r.bytes)).text).toContain('₹5 lakh for a café');
  });
  it('says when the page is overfull', async () => {
    const p = await load(f), b = p.blocks.at(-1)!;
    expect((await save(p, { text: { [b.id]: `${b.text} ${'more words here '.repeat(400)}` } })).over).toBeGreaterThan(3);
  });
});

describe.each(['word-calibri', 'word-times', 'browser'])('whole entries: %s', f => {
  const setup = async () => {
    const p = await load(f), s = sections(p).find(x => x.kind === 'project')!, like = model(s.entries)!, flat = titles(like).flat();
    const n: NewEntry = { id: 'n', after: s.entries.at(-1)!.last.id, like: like.id, texts: { [flat[0].id]: 'Placement Portal', [flat[1].id]: 'Mar 2026' }, bullets: ['Rebuilt the college portal for 400 students', '', 'Trained 12 volunteers'] };
    return { p, s, like, n };
  };
  const again = async (p: Page, entries: NewEntry[], e: Partial<Edits> = {}) => { const r = await save(p, { ...e, entries }); return { r, q: await readPage(r.bytes, js) }; };
  it('adds a project that looks like the others and moves only what is below', async () => {
    const { p, s, like, n } = await setup(), { r, q } = await again(p, [n]), t = sections(q).find(x => x.kind === 'project')!, e = t.entries.at(-1)!;
    expect(r.missing).toEqual([]); expect(t.entries).toHaveLength(s.entries.length + 1);
    expect(e.rows.map(x => x.map(b => b.text))).toEqual([['Placement Portal', 'Mar 2026'], ['Rebuilt the college portal for 400 students'], ['Trained 12 volunteers']]);
    e.rows[0].forEach((b, i) => { const o = like.rows[0][i]; expect(b.align).toBe(o.align); expect(b.rows[0].em).toBeCloseTo(o.rows[0].em, 1); if (b.align === 'right') expect(b.x1).toBeCloseTo(o.x1, 0); else expect(b.x0).toBeCloseTo(o.x0, 1); });
    p.blocks.filter(b => b.id <= n.after).forEach(b => expect(q.blocks[b.id].rows[0].y).toBeCloseTo(b.rows[0].y, 1));
    const moved = p.blocks.filter(b => b.id > n.after).map(b => b.rows[0].y - q.blocks[b.id + 4].rows[0].y); expect(Math.max(...moved) - Math.min(...moved)).toBeLessThan(0.1);
  });
  it('replaces a project in its own place', async () => {
    const { p, s, n } = await setup(), old = s.entries[0], { q } = await again(p, [{ ...n, instead: old.id }]), e = sections(q).find(x => x.kind === 'project')!.entries;
    expect(e).toHaveLength(s.entries.length); expect(e[0].rows[0][0].text).toBe('Placement Portal'); expect(e[0].rows[0][0].rows[0].y).toBeCloseTo(old.rows[0][0].rows[0].y, 1);
    expect(q.blocks.map(b => b.text).join()).not.toContain(old.rows[0][0].text);
  });
  it('adds a new section with two internships after a new project', async () => {
    const { p, n } = await setup(), head = p.blocks.find(b => b.heading)!, name = Object.keys(n.texts)[0];
    const { q } = await again(p, [{ ...n, id: 'h', head: { like: head.id, text: 'Internships' }, texts: { [name]: 'First Company' } }, { ...n, id: 'w', within: 'h', texts: { [name]: 'Second Company' } }, n]), all = sections(q);
    expect(all.find(x => x.head?.text === 'Internships')!.entries.map(e => e.rows[0][0].text)).toEqual(['First Company', 'Second Company']);
    expect(all.find(x => x.kind === 'project')!.entries.at(-1)!.rows[0][0].text).toBe('Placement Portal');
  });
  it('leaves no trace of an empty entry and keeps saved ones on the right line', async () => {
    const { p, n } = await setup(), { q } = await again(p, [{ ...n, texts: {}, bullets: [''] }]); expect(q.blocks.map(b => b.text)).toEqual(p.blocks.map(b => b.text));
    const e = { ...noEdits(), entries: [n] }, was = remember(p, e), moved = matchEdits({ ...p, blocks: p.blocks.map(x => ({ ...x, id: x.id + 1 })) }, e, was);
    expect(moved.lost).toBe(0); expect(moved.edits.entries[0].after).toBe(n.after + 1);
    const { entries: _, ...older } = noEdits(); expect(matchEdits(p, older as Edits, {}).edits.entries).toEqual([]);
  });
});

describe('column detection', () => {
  it('opens entries with repeated right-aligned dates and places', async () => {
    const doc = await PDFDocument.create(), page = doc.addPage([595, 842]);
    const font = await doc.embedFont('Helvetica'), bold = await doc.embedFont('Helvetica-Bold');
    const right = (text: string, y: number) => page.drawText(text, { x: 557 - font.widthOfTextAtSize(text, 11), y, size: 11, font });
    page.drawText('Work Experience', { x: 35, y: 782, size: 14, font: bold });
    for (let i = 0; i < 6; i++) {
      const y = 742 - i * 89;
      page.drawText('Workshop coordinator ' + (i + 1), { x: 35, y, size: 11, font: bold });
      right('08/2023 to 05/2024', y);
      page.drawText('Student design society', { x: 35, y: y - 16, size: 11, font });
      right('Chennai, Tamil Nadu', y - 16);
      page.drawText('Checked schedules and prepared the equipment for each group.', { x: 47, y: y - 32, size: 11, font });
    }
    const parsed = await readPage(await doc.save(), js);
    const work = sections(parsed).find(s => s.kind === 'work');
    expect(work?.entries).toHaveLength(6);
    expect(work?.entries.map(entry => entry.rows[1][1].text)).toEqual(Array(6).fill('Chennai, Tamil Nadu'));
  });

  it('opens six entries with long repeated right-aligned dates and places', async () => {
    const doc = await PDFDocument.create(), page = doc.addPage([595, 842]);
    const font = await doc.embedFont('Helvetica'), bold = await doc.embedFont('Helvetica-Bold');
    const place = 'Thiruvananthapuram, Kerala, India', months = 'September 2024 to December 2025';
    const right = (text: string, y: number) => page.drawText(text, { x: 557 - font.widthOfTextAtSize(text, 11), y, size: 11, font });
    page.drawText('Work Experience', { x: 35, y: 782, size: 14, font: bold });
    for (let i = 0; i < 6; i++) {
      const y = 742 - i * 79;
      page.drawText('Lab assistant ' + (i + 1), { x: 35, y, size: 11, font: bold });
      right(months, y);
      page.drawText('Community science centre', { x: 35, y: y - 14, size: 11, font });
      right(place, y - 14);
      page.drawText('Recorded measurements and prepared samples for the team.', { x: 47, y: y - 28, size: 11, font });
    }
    const parsed = await readPage(await doc.save(), js);
    const work = sections(parsed).find(s => s.kind === 'work');
    expect(work?.entries).toHaveLength(6);
    expect(work?.entries.map(entry => entry.rows.slice(0, 2).map(row => row[1].text)))
      .toEqual(Array.from({ length: 6 }, () => [months, place]));
  });

  it.each(['offset', 'aligned'])('refuses a left sidebar of five short items with %s rows', async alignment => {
    const doc = await PDFDocument.create(), page = doc.addPage([595, 842]), font = await doc.embedFont('Helvetica');
    page.drawText('Skills', { x: 35, y: 750, size: 14, font });
    page.drawText('Projects', { x: 205, y: 750, size: 14, font });
    for (const [i, text] of ['R', 'Java', 'Git', 'Excel', 'Linux'].entries()) {
      const y = 718 - i * 27;
      page.drawText(text, { x: 35, y, size: 11, font });
      page.drawText('Recorded the test logs and checked the readings.', {
        x: 205, y: y - (alignment === 'offset' ? 6 : 0), size: 11, font,
      });
    }
    const opened = readPage(await doc.save(), js).then(() => 'opened');
    await expect(opened).rejects.toBeInstanceOf(CannotEdit);
    await expect(opened).rejects.toMatchObject({ why: 'columns' });
  });

  it.each(['centred', 'left-aligned'])('refuses a %s sidebar made of short items', async align => {
    const doc = await PDFDocument.create(), page = doc.addPage([595, 842]), font = await doc.embedFont('Helvetica');
    const labels = ['Tools', 'R', 'SQL', 'Python', 'Git', 'Linux', 'Docker', 'Excel', 'Tableau', 'RStudio'];
    page.drawText('Projects', { x: 35, y: 755, size: 14, font });
    labels.forEach((label, i) => {
      const y = 725 - i * 26;
      page.drawText('Checked the project logs and recorded any missing fields.', { x: 35, y, size: 11, font });
      const x = align === 'centred' ? 500 - font.widthOfTextAtSize(label, 11) / 2 : 465;
      page.drawText(label, { x, y: y - (align === 'centred' ? 7 : 0), size: 11, font });
    });
    const opened = readPage(await doc.save(), js).then(() => 'opened');
    await expect(opened).rejects.toBeInstanceOf(CannotEdit);
    await expect(opened).rejects.toMatchObject({ why: 'columns' });
  });
});

describe('Type 3 fonts', () => {
  it('reads the original dot and uses its font matrix to place the text', async () => {
    const p = await readPage(await type3Resume(), js);
    const b = find(p, 'Built a seed tracker');
    expect(b.text).toBe('Built a seed tracker for the garden.');
    expect(b.bullet).toHaveLength(1);
    expect(b.bullet[0].code).toBe(136);
    expect(b.bullet[0].x1 - b.bullet[0].x).toBeCloseTo(5.76, 3);
    expect(b.x0).toBeCloseTo(56, 3);
    const bullets = p.blocks.filter(b => b.bullet.length);
    expect(bullets).toHaveLength(3);
    expect(bullets.every(b => b.rows.length === 1)).toBe(true);
  });

  it('keeps the original dot when editing, adding, deleting and moving bullet text', async () => {
    const p = await readPage(await type3Resume(), js);
    const [first, second, third] = p.blocks.filter(b => b.bullet.length);
    const changed = 'Built a seed tracker and wrote a longer guide so volunteers could check the garden stock twice each week.';
    const added = 'Posted new signs beside the seed boxes.';
    const edited = await readPage((await save(p, { text: { [first.id]: changed }, added: [{ id: 'extra', after: second.id, text: added }] })).bytes, js);
    const after = edited.blocks.filter(b => b.bullet.length);
    expect(after.map(b => b.text)).toEqual([changed, second.text, added, third.text]);
    expect(after[0].rows.length).toBeGreaterThan(1);
    expect(after[3].rows[0].y).toBeLessThan(third.rows[0].y);
    for (const b of after) {
      const [dot] = b.bullet;
      expect(dot.code).toBe(136);
      expect(dot.x).toBeCloseTo(first.bullet[0].x, 3);
      expect(dot.y - b.rows[0].y).toBeCloseTo(first.bullet[0].y - first.rows[0].y, 3);
      expect(dot.x1 - dot.x).toBeCloseTo(5.76, 3);
      expect(b.rows.flatMap(r => r.gl).some(g => g.font === dot.font)).toBe(false);
    }
    const deleted = await readPage((await save(edited, { gone: [after[1].id] })).bytes, js);
    expect(deleted.blocks.filter(b => b.bullet.length).map(b => b.text)).toEqual([changed, added, third.text]);
    expect(deleted.glyphs.flat().filter(g => g.code === 136)).toHaveLength(3);
  });

  it('keeps a small Type 3 symbol with an ordinary text line', async () => {
    const p = await readPage(await type3Resume('symbols'), js);
    expect(p.blocks.some(b => b.rows.some(r => r.gl.some(g => g.code === 136)))).toBe(true);
  });

  it('still refuses Type 3 body text and vertical fonts', async () => {
    await expect(readPage(await type3Resume('body'), js)).rejects.toMatchObject({ why: 'unusual', detail: 'type3-text' });
    await expect(readPage(await type3Resume('vertical'), js)).rejects.toMatchObject({ why: 'unusual', detail: undefined });
  });
});

describe('files that cannot be edited', () => {
  const why = (b: Uint8Array) => readPage(b, js).then(() => 'opened', e => (e instanceof CannotEdit ? e.why : String(e)));
  it('are refused with the reason', async () => {
    expect(await why(new TextEncoder().encode('hello'))).toBe('notpdf');
    expect(await why(new TextEncoder().encode('%PDF-1.7 broken'))).toBe('notpdf');
    const blank = await PDFDocument.create(); blank.addPage(); expect(await why(await blank.save())).toBe('scan');
    blank.addPage(); expect(await why(await blank.save())).toBe('pages');
    const two = await PDFDocument.create(), pg = two.addPage(); const font = await two.embedFont('Helvetica');
    for (let i = 0; i < 12; i++) { pg.drawText('Left column words here', { x: 40, y: 700 - i * 20, size: 10, font }); pg.drawText('Right column has words too', { x: 320, y: 700 - i * 20, size: 10, font }); }
    expect(await why(await two.save())).toBe('columns');
  });
});

it('stores typed links safely', () => {
  expect(safeLink('github.com/a b')).toBe('https://github.com/a%20b'); expect(safeLink('https://x.in/50%/a%2Fb')).toBe('https://x.in/50%/a%2Fb'); expect(safeLink('a@b.in')).toBe('mailto:a@b.in');
});
it('changes a link only when the words show the address', () => {
  expect(followLink('https://www.linkedin.com/in/asha/', 'linkedin.com/in/asha', 'linkedin.com/in/asha-r')).toBe('https://www.linkedin.com/in/asha-r/');
  expect(followLink('https://github.com/x', 'GitHub', 'My GitHub')).toBe('https://github.com/x');
  expect(followLink('tel:+919876543210', '+91 98765 43210', '+91 90000 11111')).toBe('tel:+919000011111');
});
