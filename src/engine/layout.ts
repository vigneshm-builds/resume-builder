import { clean, showUrl, toHref, type Resume } from '../data/model';
import type { Face, FontSet } from './fonts';
import { ICONS, type IconName } from './icons';
import { buildSections, type Section, type Side } from './sections';
import type { Style } from './templates';

export const PAGE = { w: 595.28, h: 841.89 };

export type Op =
  | { t: 'text'; x: number; y: number; text: string; file: string; size: number; color: string; w: number }
  | { t: 'rect'; x: number; y: number; w: number; h: number; color: string }
  | { t: 'icon'; x: number; y: number; w: number; h: number; name: IconName; color: string }
  | { t: 'link'; x: number; y: number; w: number; h: number; href: string };

/** `full`: fills the page. `sparse`: too empty. `over`: does not fit even at the smallest readable size. */
export type FitState = 'full' | 'sparse' | 'over';
export interface Page { ops: Op[] }
export interface Layout { pages: Page[]; state: FitState; overBy: number; fontSize: number; missing: string[] }

interface Fit { base: number; spread: number; squeeze: number; margin: number }
interface Span { text: string; face: Face; size: number; color?: string; smallCaps?: boolean; href?: string; under?: boolean; icon?: IconName }
interface Piece { text: string; file: string; size: number; w: number; color: string; href?: string; under?: boolean; icon?: IconName }

const RULE = '#000000', FAINT = '#bbbbbb', BAR = '#ebebeb', INK = '#000000';

class Writer {
  pages: Page[] = [{ ops: [] }];
  y: number;
  /** The page being written. Two columns go back to the first one */ no = 1;
  readonly left: number; readonly width: number; readonly bottom: number;
  constructor(private fonts: FontSet, readonly style: Style, readonly fit: Fit, private paginate: boolean) {
    this.left = style.marginX * fit.margin;
    this.width = PAGE.w - 2 * this.left;
    this.y = style.marginY * fit.margin;
    this.bottom = PAGE.h - style.marginY * fit.margin;
  }
  get ops() { return this.pages[this.no - 1].ops; }
  gap(n: number) { this.y += n * this.fit.squeeze; }
  need(h: number) {
    const top = this.style.marginY * this.fit.margin;
    if (this.paginate && this.y + h > this.bottom + 0.01 && this.y > top + 0.01) { if (++this.no > this.pages.length) this.pages.push({ ops: [] }); this.y = top; }
  }

  private pieces(s: Span): Piece[] {
    const ink = s.color ?? this.style.ink ?? INK;
    if (s.icon) { const i = ICONS[s.icon], h = s.size * 0.86; return [{ text: '', file: '', size: h, w: (i.w / i.h) * h + s.size * 0.35, color: ink, icon: s.icon }]; }
    // Small capitals: lowercase letters become smaller capitals
    const parts = s.smallCaps
      ? (s.text.match(/[\p{Ll}]+|[^\p{Ll}]+/gu) ?? []).map(p => (/\p{Ll}/u.test(p) ? { text: p.toUpperCase(), size: s.size * 0.78 } : { text: p, size: s.size }))
      : [{ text: s.text, size: s.size }];
    return parts.flatMap(p => this.fonts.split(p.text, s.face).map(f => ({
      text: f.text, file: f.file, size: p.size, w: this.fonts.widthIn(f.file, f.text, p.size), color: ink, href: s.href, under: s.under,
    })));
  }
  measure(s: Span) { return this.pieces(s).reduce((a, p) => a + p.w, 0); }

  /** Break spans into lines that fit the width */
  wrap(spans: Span[], width: number): Span[][] {
    const words = spans.flatMap(s => (s.icon ? [''] : s.text.match(/\s+|\S+/g) ?? []).map(text => ({ ...s, text })));
    const lines: Span[][] = [[]];
    let used = 0;
    for (let word of words) {
      const space = /^\s/.test(word.text);
      let w = this.measure(word);
      if (used + w > width + 0.01 && !space) {
        if (used > 0) { while (lines.at(-1)!.length && /^\s+$/.test(lines.at(-1)!.at(-1)!.text)) lines.at(-1)!.pop(); lines.push([]); used = 0; }
        // A single word longer than the line, such as a long link
        while (w > width) {
          let n = [...word.text].length;
          const chars = [...word.text];
          while (n > 1 && this.measure({ ...word, text: chars.slice(0, n).join('') }) > width) n--;
          if (word.href || word.text.includes('@')) {
            const split = chars.slice(0, n).findLastIndex(c => '/@.-_?&='.includes(c));
            if (split >= 0) n = split + 1;
          }
          lines.at(-1)!.push({ ...word, text: chars.slice(0, n).join('') }); lines.push([]);
          word = { ...word, text: chars.slice(n).join('') }; w = this.measure(word);
        }
      }
      if (space && used === 0) continue;
      lines.at(-1)!.push(word); used += w;
    }
    return lines.filter((l, i) => l.length || i === 0);
  }

  /** Draw one line at the current position, without moving down */
  draw(spans: Span[], x: number, baseline: number) {
    const all = spans.flatMap(s => this.pieces(s));
    const merged: Piece[] = [];
    for (const p of all) {
      const l = merged.at(-1);
      if (l && !p.icon && !l.icon && l.file === p.file && l.size === p.size && l.color === p.color && l.href === p.href) { l.text += p.text; l.w += p.w; } else merged.push({ ...p });
    }
    for (const p of merged) {
      if (p.icon) { const i = ICONS[p.icon]; this.ops.push({ t: 'icon', x, y: baseline - p.size * 0.86, w: (i.w / i.h) * p.size, h: p.size, name: p.icon, color: p.color }); x += p.w; continue; }
      this.ops.push({ t: 'text', x, y: baseline, text: p.text, file: p.file, size: p.size, color: p.color, w: p.w });
      if (p.under) this.rect(x, baseline + p.size * 0.13, p.w, 0.5, p.color);
      if (p.href) this.ops.push({ t: 'link', x, y: baseline - p.size * 0.8, w: p.w, h: p.size * 1.05, href: p.href });
      x += p.w;
    }
  }
  lineH(size: number) { return size * this.style.lineHeight * (0.94 + 0.06 * Math.min(1, (this.fit.squeeze - 0.5) * 2)); }

  paragraph(spans: Span[], x: number, width: number, align: 'left' | 'center' | 'right' = 'left', before?: (baseline: number) => void) {
    if (!spans.length) return;
    const size = Math.max(...spans.map(s => s.size)), h = this.lineH(size);
    this.wrap(spans, width).forEach((line, i) => {
      this.need(h);
      const base = this.y + h / 2 + size * 0.33;
      if (i === 0) before?.(base);
      const w = align !== 'left' ? line.reduce((a, s) => a + this.measure(s), 0) : 0;
      this.draw(line, align === 'center' ? x + (width - w) / 2 : align === 'right' ? x + width - w : x, base);
      this.y += h;
    });
  }

  /** Text on the left, short text on the right */
  row(leftText: Span | Span[], right: Side, rightFace: Face, rightSize: number, x: number, width: number, rightColor?: string) {
    const all = [leftText].flat().filter(s => s.text || s.icon), left = all.length > 0;
    const r: Span = { text: right.text, face: rightFace, size: rightSize, href: right.href, color: rightColor };
    let rw = right.text ? this.measure(r) : 0;
    const crowded = rw > width * 0.6;
    if (!left && !right.text) return;
    if (crowded) { if (left) this.paragraph(all, x, width); this.paragraph([r], x, width); return; }
    const size = Math.max(rightSize, ...all.map(s => s.size)), h = this.lineH(size);
    const lines = left ? this.wrap(all, width - (rw ? rw + 12 : 0)) : [[]];
    lines.forEach((line, i) => {
      this.need(h);
      const base = this.y + h / 2 + size * 0.33;
      this.draw(line, x, base);
      if (i === 0 && rw) this.draw([r], x + width - rw, base);
      this.y += h;
    });
  }
  rect(x: number, y: number, w: number, h: number, color: string) { this.ops.push({ t: 'rect', x, y, w, h, color }); }
}

function write(resume: Resume, style: Style, fonts: FontSet, fit: Fit, paginate: boolean): Writer {
  const o = new Writer(fonts, style, fit, paginate);
  const { base } = fit, b = resume.basics, { header, heading, entry } = style;
  const two = style.columns, sideWidth = two ? o.width * two.w : 0, sideInset = two?.inset ?? 0;
  const mainWidth = two ? o.width - sideWidth - two.gap : o.width;
  const sideX = o.left + (two?.at === 'right' ? mainWidth + two.gap : 0);
  const mainX = o.left + (two?.at === 'left' ? sideWidth + two.gap : 0);

  // Header
  const headerInset = header.inset ?? 0, headerTop = o.y;
  const headerX = (header.inColumn === 'side' ? sideX + sideInset : header.inColumn === 'main' ? mainX : o.left) + headerInset;
  const headerW = (header.inColumn === 'side' ? sideWidth - 2 * sideInset : header.inColumn === 'main' ? mainWidth : o.width) - headerInset;
  const ink = header.banner ? '#ffffff' : undefined, contacts: Side[] = [
    { text: clean(b.phone), href: `tel:${clean(b.phone).replace(/[^\d+]/g, '')}` },
    { text: clean(b.email), href: `mailto:${clean(b.email).replace(/\s/g, '')}` },
    ...[b.linkedin, b.github, b.site].map(u => ({ text: showUrl(u), href: toHref(u) })),
  ].filter(c => c.text);
  const ct = style.contact ?? {}, cs = base * (ct.size ?? 1), cFace = ct.face ?? 'regular', banded = /strip|below|band/.test(header.align), cInk = /below|band/.test(header.align) ? ct.color : ink ?? ct.color;
  const about = (c: Side): [IconName, string] => (c.href?.startsWith('tel:') ? ['phone', 'Mobile'] : c.href?.startsWith('mailto:') ? ['mail', 'Email'] : /linkedin/i.test(c.text) ? ['linkedin', 'LinkedIn'] : /github/i.test(c.text) ? ['github', 'GitHub'] : ['link', 'Website']);
  const sep = (): Span => ({ text: ct.sep ?? '  |  ', face: 'regular', size: cs, color: cInk });
  const joined = (list: Side[]) => list.flatMap((c, i) => [...(i ? [sep()] : []), ...said(c)]);
  const said = (c: Side): Span[] => [
    ...(ct.icons ? [{ text: '', face: 'regular' as Face, size: cs, color: (banded && header.align !== 'strip' ? undefined : ink) ?? ct.iconColor ?? ct.color ?? style.accent, icon: about(c)[0] }] : []), ...(ct.labels ? [{ text: `${about(c)[1]}: `, face: /under|below/.test(header.align) ? 'bold' as Face : 'regular' as Face, size: cs, color: cInk }] : []),
    { text: c.text, href: c.href, face: cFace, size: cs, color: cInk, under: header.underline && !!c.href && !c.href.startsWith('tel:') }];
  const len = (list: Span[]) => list.reduce((a, s) => a + o.measure(s), 0);
  const wide = (list: Side[]) => Math.max(0, ...list.map(c => len(said(c))));
  const name: Span = { text: header.caps ? (clean(b.name) || 'Your Name').toUpperCase() : clean(b.name) || 'Your Name', face: header.face ?? 'name', size: header.size * Math.min(1, 0.55 + 0.45 * (base / style.base)), color: ink ?? header.colors?.[1] ?? style.accent, smallCaps: header.smallCaps };
  const words = name.text.split(' '), swap = header.heavyFirst, names: Span[] = (header.lightFirst || swap) && words.length > 1 ? [{ ...name, text: `${words.slice(0, -1).join(' ')} `, face: swap ? 'name' : 'nameLight', color: header.colors?.[0] ?? name.color }, { ...name, text: words.at(-1)!, face: swap ? 'nameLight' : 'name', color: header.colors?.[1] ?? name.color }] : [name];
  const links = contacts.filter(c => /^http/.test(c.href ?? '')), direct = contacts.filter(c => !links.includes(c)), sideW = Math.max(wide(links), wide(direct));
  const align = /center|sides|under|band/.test(header.align) ? 'center' : 'left';
  const contactSpans = joined(contacts), contactW = len(contactSpans);
  const lh = o.lineH(cs), stackH = lh * Math.max(links.length, direct.length);
  const stack = (list: Side[], right: boolean, mid: number) => list.forEach((c, i) => o.draw(said(c), right ? headerX + headerW - len(said(c)) : headerX, mid + (i - (list.length - 1) / 2) * lh + cs * 0.33));
  const role: Span = { text: header.role ? clean(b.role) : '', face: header.roleFace ?? (style.id === 'experience' || style.id === 'alta' ? 'bold' : 'regular'), smallCaps: header.roleSmallCaps, size: base * (header.roleSize ?? (style.id === 'experience' ? 1 : 1.18)), color: header.roleColor ?? ink };
  let otherColumnTop = headerTop;
  const firstW = header.align === 'contactGrid' ? wide(contacts.filter((_, i) => i % 2 === 0)) : 0;
  const gridW = firstW + (firstW ? wide(contacts.filter((_, i) => i % 2 === 1)) : 0);
  if (header.align === 'split' && contacts.length && o.measure(name) + contactW + 16 <= o.width) {
    const h = o.lineH(name.size), bl = o.y + h / 2 + name.size * 0.33;
    o.draw([name], o.left, bl);
    o.draw(contactSpans, o.left + o.width - contactW, bl);
    o.y += h;
  } else if (header.align === 'pair') {
    // Name and email on the first line, links and phone on the second
    const [email, phone] = [direct.find(c => c.text.includes('@')) ?? { text: '' }, direct.find(c => !c.text.includes('@')) ?? { text: '' }];
    o.row(name, email, cFace, cs, o.left, o.width);
    o.row(joined(links), phone, cFace, cs, o.left, o.width);
  } else if (header.align === 'sides' && contacts.length && o.measure(name) + 2 * sideW + 24 <= o.width) {
    // Contact lines on both sides of the name
    const h = Math.max(o.lineH(name.size), stackH), mid = o.y + h / 2;
    o.draw([name], o.left + (o.width - o.measure(name)) / 2, mid + name.size * 0.33);
    stack(direct, false, mid); stack(links, true, mid);
    o.y += h;
  } else if (header.align === 'stack' && contacts.length && Math.max(o.measure(name), o.measure(role)) + wide(contacts) + 16 <= headerW) {
    // Name and optional role on the left, one contact per line on the right
    const nameH = o.lineH(name.size), roleH = role.text ? o.lineH(role.size) : 0;
    const h = Math.max(nameH + roleH, lh * contacts.length), mid = o.y + h / 2;
    o.draw(names, headerX, mid - roleH / 2 + name.size * 0.33);
    if (role.text) o.draw([role], headerX, mid + nameH / 2 + role.size * 0.33);
    stack(contacts, true, mid);
    o.y += h;
  } else if (header.align === 'contactGrid' && contacts.length && o.measure(name) + gridW + 27 <= headerW) {
    // A compact grid of contact details can sit beside a short name.
    const h = Math.max(o.lineH(name.size), lh * Math.ceil(contacts.length / 2));
    const x = headerX + headerW - gridW - 11;
    o.draw(names, headerX, o.y + h / 2 + name.size * 0.33);
    contacts.forEach((c, i) => o.draw(said(c), x + (i % 2 ? firstW + 11 : 0), o.y + lh * (Math.floor(i / 2) + 0.5) + cs * 0.33));
    o.y += h;
  } else {
    const grid = () => { const half = o.width / 2; for (let i = 0; i < contacts.length; i += 2) { const y = o.y; o.paragraph(said(contacts[i]), o.left, half - 8); const end = o.y; o.y = y; if (contacts[i + 1]) o.paragraph(said(contacts[i + 1]), o.left + half, half - 8); o.y = Math.max(o.y, end); } };
    if (header.align === 'band') {
      if (contactW <= o.width) o.paragraph(contactSpans, o.left, o.width, 'center'); else grid();
      if (contacts.length) o.y += 5;
    }
    // A name band may share its background with the contacts, or start below them.
    const roleStrip = header.align === 'band' && header.stripColor;
    const bandTop = header.align === 'band' && !roleStrip ? o.y : 0;
    if (header.align === 'band') { otherColumnTop = o.y; o.y += 7; }
    if (header.inColumn && header.banner && !banded) o.y += 13;
    o.y -= name.size * 0.15;
    o.paragraph(names, headerX, headerW, align);
    if (role.text && !roleStrip) { o.paragraph([role], headerX, headerW, align); o.gap(1.5); }
    // Wrap between contacts, so a separator never starts a line
    let line: Span[] = [];
    if (banded) {
      o.y += header.align === 'band' ? 1 : 8;
      const end = o.y;
      if (header.align === 'strip' && contacts.length) { o.y += 7; grid(); o.y += 7; o.ops.unshift({ t: 'rect', x: 0, y: end, w: PAGE.w, h: o.y - end, color: header.stripColor! }); }
      const bandX = header.inColumn ? headerX : 0, bandW = header.inColumn ? headerW : PAGE.w;
      o.ops.unshift({ t: 'rect', x: bandX, y: bandTop, w: bandW, h: end - bandTop, color: header.banner! });
      if (roleStrip) {
        if (role.text) { o.gap(6); o.paragraph([role], headerX, headerW, align); o.gap(6); }
        else o.gap(4);
        o.ops.unshift({ t: 'rect', x: bandX, y: end, w: bandW, h: o.y - end, color: roleStrip });
      }
      if (header.align === 'below' && contacts.length) { o.y += 14; grid(); }
    } else if (ct.aside) o.gap(2);
    else if (header.align === 'under' && contacts.length) {
      o.gap(5);
      for (let i = 0; i < Math.max(links.length, direct.length); i++) o.row(links[i] ? said(links[i]) : { text: '', face: 'regular', size: cs }, direct[i] ?? { text: '' }, cFace, cs, o.left, o.width);
    } else contacts.forEach(c => {
      if (line.length && len([...line, sep(), ...said(c)]) > headerW) { o.paragraph(line, headerX, headerW, align); line = said(c); }
      else line = line.length ? [...line, sep(), ...said(c)] : said(c);
    });
    if (line.length) o.paragraph(line, headerX, headerW, align);
  }
  if (header.rule) { o.gap(5); o.rect(headerX, o.y, headerW, header.rule, header.ruleColor ?? RULE); o.y += header.rule; }
  if (header.bleedRule) { o.gap(5); o.rect(0, o.y, PAGE.w, 0.4, header.bleedRule); }
  if (header.banner && !banded) {
    o.y += 13;
    const box = header.inColumn ? { x: headerX, y: headerTop, w: headerW, h: o.y - headerTop } : { x: 0, y: 0, w: PAGE.w, h: o.y };
    o.ops.unshift({ t: 'rect', ...box, color: header.banner });
  }
  if (style.mastheadFill) {
    o.gap(12);
    o.ops.unshift({ t: 'rect', x: 0, y: 0, w: PAGE.w, h: o.y, color: style.mastheadFill });
  }
  o.gap(header.gap);

  if (style.edge) o.ops.unshift({ t: 'rect', x: 0, y: 0, w: PAGE.w, h: 5, color: style.edge }, { t: 'rect', x: 0, y: PAGE.h - 5, w: PAGE.w, h: 5, color: style.edge });

  // Sections
  const sections = buildSections(resume, style);
  const col = style.column?.w ?? 0, titlesAside = style.column?.holds === 'titles', datesAside = style.column?.holds === 'dates';
  const [dotX, textX] = entry.bulletX ?? [3, 12], subFace: Face = entry.subFace ?? (entry.italicSub ? 'italic' : 'regular'), dateFace: Face = entry.dateFace ?? 'regular', dateSize = base * (entry.dateSize ?? 1);
  const drawSections = (list: Section[], L: number, W: number, narrow: boolean) => {
  const bullets = (items: string[], x: number, end = L + W) => items.forEach((text, i) => {
    if (i) o.gap(entry.bulletGap);
    o.paragraph([{ text, face: 'regular', size: base }], x + textX, end - x - textX, 'left',
      bl => o.draw([{ text: entry.dot ?? '•', face: 'regular', size: base, color: entry.bulletColor ?? style.accent }], x + dotX, bl));
  });
  /** Skills as small outlined labels */
  const tags = (items: string[], x: number, width: number) => {
    const h = o.lineH(base) + 3; let at = x; o.need(h);
    items.forEach(text => {
      const s: Span = { text, face: 'regular', size: base }, w = Math.min(width, o.measure(s) + 9);
      if (at > x && at + w > x + width) { at = x; o.y += h + 3.5; o.need(h); }
      for (const [dx, dy, dw, dh] of [[0, 0, w, 0.5], [0, h, w, 0.5], [0, 0, 0.5, h], [w, 0, 0.5, h + 0.5]]) o.rect(at + dx, o.y + dy, dw, dh, style.tagFill ?? '#b5b5b5');
      if (style.tagFill) { o.rect(at, o.y, w, h, style.tagFill); s.color = '#ffffff'; }
      o.draw(o.wrap([s], width - 8)[0], at + 4.5, o.y + h / 2 + base * 0.34); at += w + 5;
    });
    o.y += h;
  };
  list.forEach(section => {
    o.gap(heading.before); o.y += fit.spread * 2;
    const size = base * heading.size, h = o.lineH(size);
    o.need(h + heading.after + o.lineH(base) * 2);
    const label = heading.caps ? section.title.toUpperCase() : section.title, title: Span = { text: label, face: heading.face ?? (heading.bold ? 'head' : 'regular'), size, color: heading.color ?? style.accent, smallCaps: heading.smallCaps };
    if (heading.line === 'both') { o.rect(L, o.y, W, heading.lineWidth, RULE); o.y += heading.lineWidth + 1; }
    if (heading.line === 'bar') o.rect(L, o.y, W, h, BAR);
    if (heading.line === 'above') { o.rect(L, o.y, W, heading.lineWidth, heading.lineColor ?? RULE); o.y += heading.lineWidth; o.gap(heading.after); }
    const top = o.y, page = o.no, titleW = o.measure(title), mid = top + h / 2;
    if (heading.line === 'beside') o.rect(L + titleW + (heading.flankGap ?? 8), mid + size * 0.3, Math.max(0, W - titleW - (heading.flankGap ?? 8)), heading.lineWidth, heading.lineColor ?? heading.color ?? style.accent);
    if (heading.line === 'flank') { const w = (W - titleW) / 2 - (heading.flankGap ?? 10); if (w > 0) { o.rect(L, mid, w, heading.lineWidth, RULE); o.rect(L + W - w, mid, w, heading.lineWidth, RULE); } }
    if (heading.line === 'solid') o.rect(L, o.y - 1, W, h + 2, heading.lineColor ?? style.accent);
    if (heading.line === 'block') o.rect(L, mid - heading.lineWidth / 2, col - 8, heading.lineWidth, heading.lineColor ?? style.accent);
    const headingInset = heading.line === 'bar' ? 4.5 : heading.line === 'solid' ? 12 : datesAside ? col : 0;
    const marker = heading.marker, markerInset = marker ? marker.width + 8 : 0;
    if (marker) o.rect(L + headingInset, mid - marker.height / 2, marker.width, marker.height, marker.color);
    o.paragraph(heading.tint ? [{ ...title, text: label.slice(0, heading.tint[0]), color: heading.tint[1] }, { ...title, text: label.slice(heading.tint[0]) }] : [title],
      L + headingInset + markerInset, (titlesAside ? col - 8 : W - (datesAside ? col : 0)) - markerInset,
      heading.center ? 'center' : (titlesAside ? style.column?.titleAlign : undefined) ?? 'left');
    const titleEnd = o.y; if (titlesAside) o.y = top + (style.column?.bodyOffset ?? 0);
    if (heading.line === 'short') { o.rect(L, o.y - 0.5, heading.shortW || Math.min(W, titleW), heading.lineWidth, heading.lineColor ?? style.accent); o.y += heading.lineWidth; }
    if (heading.line === 'below' || heading.line === 'both') { o.y += 1; o.rect(L, o.y, W, heading.lineWidth, heading.line === 'both' ? RULE : heading.lineColor ?? style.accent); o.y += heading.lineWidth; }
    if (!titlesAside) o.gap(heading.after);

    const x = L + col + entry.indent, width = W - col - entry.indent;
    let lineFrom = 0, linePage = 0;
    section.blocks.forEach((block, i) => {
      if (i) { if (block.kind === 'entry') { o.gap(entry.gap); o.y += fit.spread;
        if (entry.divider) { for (let d = 0; d < W; d += 6) o.rect(L + d, o.y - (entry.gap * fit.squeeze + fit.spread) / 2, Math.min(3, W - d), 0.5, entry.divider); } } else o.gap(style.lineGap); }
      if (block.kind === 'text') o.paragraph([{ text: block.text, face: 'regular', size: base }], x, width);
      if (block.kind === 'pair' && style.skills && narrow) {
        if (block.label) o.paragraph([{ text: entry.titleCaps ? block.label.toUpperCase() : block.label, face: 'bold', size: base * (entry.titleCaps ? 1.05 : 1), color: entry.titleColor }], x, width);
        if (style.skills === 'tags') { o.gap(2); tags(block.text.split(', '), x, width); } else o.paragraph([{ text: block.text, face: 'regular', size: base }], x, width);
      } else if (block.kind === 'pair') o.paragraph([...(block.label ? [{ text: `${block.label}: `, face: 'bold' as Face, size: base }] : []), { text: block.text, face: 'regular', size: base }], x, width);
      if (block.kind === 'bullets') bullets(block.items, x);
      if (block.kind === 'entry') {
        o.need(o.lineH(base) * (1 + (block.sub || block.subRight.text ? 1 : 0) + (block.bullets.length ? 1 : 0)));
        const rowY = o.y, rowPage = o.no, tx = x + (entry.mark ? 11 : 0), tw = width - (entry.mark ? 11 : 0);
        const { rows, seps = [entry.join === 'all' ? ', ' : '  |  ', entry.join === 'all' ? ', ' : '  |  '] } = entry, place = block.subRight, link = /^http/.test(place.href ?? '');
        const text = (t: string, face: Face = 'regular', color?: string): Span => ({ text: t, face, size: base, color });
        const heads: Span = { text: entry.titleCaps ? block.title.toUpperCase() : block.title, face: entry.titleFace ?? 'bold', size: base * entry.titleSize, color: entry.titleColor };
        const subs = (t: string): Span => ({ text: t, face: subFace, size: base * (entry.subSize ?? 1), color: entry.subColor, smallCaps: entry.subCaps === 'small' }), places: Span = { ...text(place.text, 'regular', entry.placeColor), href: place.href };
        const join = entry.join === 'all' || (entry.join === 'projects' && section.id === 'projects');
        const add = (line: Span[], part: Span, sepText: string) => { if (part.text) { if (line.some(l => l.text)) line.push(text(sepText, 'regular', part.color)); line.push(part); } };
        const line: Span[] = [heads], date = block.right;
        // Slanted digits are hard to read, so marks and dates stay upright unless the design slants them
        const second = (left: Span, right: Side) => o.row(left, right, entry.dateFace === 'italic' || (entry.italicSub && !/\d/.test(right.text)) ? 'italic' : 'regular', base * (entry.subSize ?? 1), tx, tw, entry.placeColor);
        let dateEnd = 0;
        if (entry.mark) o.draw([text('•')], x, o.y + o.lineH(base * entry.titleSize) / 2 + base * entry.titleSize * 0.33);
        if (rows === 'right') {
          const rw = entry.rightW!, bw = tw - rw, inside = o.measure(places) <= rw && !link;
          add(line, subs(block.sub), seps[0]); if (!inside) add(line, places, seps[1]);
          o.paragraph(line, tx, bw); const after = o.y;
          if (o.no === rowPage) o.y = rowY;
          for (const t of [date.text, inside ? place.text : '']) if (t) o.paragraph([text(t, dateFace, entry.dateColor)], tx + bw, rw - entry.indent, 'right');
          dateEnd = o.y; o.y = after;
          if (block.bullets.length) { o.gap(entry.bulletGap); bullets(block.bullets, tx, tx + bw); }
        } else {
          if (rows === 'under') {
            if (entry.stackSub || narrow) { o.paragraph(line, tx, tw); if (block.sub) o.paragraph([subs(block.sub)], tx, tw); }
            else { add(line, subs(block.sub), seps[0]); o.paragraph(line, tx, tw); }
            const low: Span[] = [], grey = (t: Side): Span => ({ text: t.text, href: t.href, face: dateFace, size: dateSize, color: entry.dateColor });
            const icon = (name: IconName): Span[] => (entry.icons ? [{ text: '', face: 'regular', size: dateSize, color: entry.dateColor, icon: name }] : []);
            if (date.text) low.push(...icon('date'), grey(date));
            if (place.text) { const pic = link ? icon('link') : /\d/.test(place.text) ? [] : icon('place'), part = [...pic, grey(place)]; if (low.length) { const gap = { ...grey({ text: seps[1] }) }; if ([...low, gap, ...part].reduce((n, s) => n + o.measure(s), 0) > tw) { o.paragraph(low, tx, tw); low.length = 0; } else low.push(gap); } low.push(...part); }
            if (low.length) o.paragraph(low, tx, tw);
          } else if (rows === 'three') {
            const mid = text(block.mid, 'bold'), dates: Span = { ...text(date.text, dateFace), size: dateSize }, side = Math.max(o.measure(heads), date.text ? o.measure(dates) : 0);
            const fits = !!block.mid && side + o.measure(mid) / 2 + 10 <= tw / 2;
            if (fits) { const size = heads.size; o.draw([heads], tx, o.y + o.lineH(size) / 2 + size * 0.33); o.draw([mid], tx + (tw - o.measure(mid)) / 2, o.y + o.lineH(size) / 2 + size * 0.33); o.row(text(''), date, dateFace, dateSize, tx, tw); o.y = rowY + o.lineH(size); }
            else o.row(line, date, dateFace, dateSize, tx, tw);
            second(subs(fits ? block.rest : block.sub), place);
          } else if (rows === 'place') {
            add(line, places, seps[0]); o.row(line, date, dateFace, dateSize, tx, tw, entry.dateColor); if (block.sub) o.paragraph([subs(block.sub)], tx, tw);
          } else {
            const inset = entry.titleInset ?? 0;
            if (join) { add(line, subs(block.sub), seps[0]); add(line, places, seps[1]); }
            o.row(line, datesAside ? { text: entry.orgRight ? block.mid || place.text : '', href: block.mid ? undefined : place.href } : date, dateFace, dateSize, tx + inset, tw - 2 * inset, entry.orgRight ?? entry.dateColor);
            if (entry.rule && entry.orgRight) o.rect(L, o.y + 1, W, 0.4, entry.rule);
            if (datesAside && date.text) { const after = o.y; if (o.no === rowPage) o.y = rowY; o.paragraph([text(date.text, 'regular', entry.dateColor ?? '#444444')], L, col - (heading.line === 'block' ? 8 : 12), entry.dateFace === 'regular' ? 'right' : 'left'); dateEnd = o.y; o.y = after; }
            if (!join) { if (entry.orgRight) { const low = [block.rest, block.mid ? place.text : ''].filter(Boolean).join(', '); if (low) { o.y += 2; o.paragraph([subs(low)], tx, tw); } } else second(subs(block.sub), place); }
          }
          if (entry.rule && !entry.orgRight) { o.y += 1; o.rect(tx, o.y, tw, 0.4, entry.rule); o.y += 2; }
          if (block.bullets.length) { o.gap(entry.bulletGap); bullets(block.bullets, tx); }
        }
        if (o.no === rowPage) o.y = Math.max(o.y, dateEnd);
        if (entry.timeline) {
          // A line down the side joins the entries, with a mark at each title
          const from = i && linePage === rowPage ? lineFrom : rowY + base * 0.7;
          if (o.no === rowPage) o.rect(L + 2, from, 1, Math.max(0, o.y - from), '#b9cfcc');
          const dot = { t: 'rect' as const, x: L, y: rowY + base * 0.45, w: 5, h: 5, color: style.accent };
          o.pages[rowPage - 1].ops.push(dot); lineFrom = o.y; linePage = o.no;
        }
      }
      if (block.kind === 'table') {
        const cols = [0, 0.31, 0.73, 0.85, 1].map(c => c * width);
        block.rows.forEach((row, ri) => {
          const face: Face = ri ? 'regular' : 'bold';
          const cells = row.map((text, c) => o.wrap([{ text, face, size: base }], cols[c + 1] - cols[c] - 8));
          const lh = o.lineH(base), h = Math.max(...cells.map(c => c.length)) * lh;
          o.need(h + 5);
          o.gap(1.8);
          cells.forEach((lines, c) => lines.forEach((line, li) => {
            const w = line.reduce((a, s) => a + o.measure(s), 0);
            o.draw(line, c >= 2 ? x + cols[c + 1] - w : x + cols[c], o.y + li * lh + lh / 2 + base * 0.33);
          }));
          o.y += h; o.gap(1.8);
          o.rect(x, o.y, width, 0.6, FAINT); o.y += 0.6;
        });
      }
    });
    if (titlesAside && o.no === page) o.y = Math.max(o.y, titleEnd);
    const fill = style.sectionFill?.[section.id];
    if (fill) for (let i = page; i <= o.no; i++) {
      const y = i === page ? top - 2 : headerTop;
      const bottom = i === o.no ? Math.min(o.bottom, o.y + 2) : o.bottom;
      const fullBand = header.align === 'band' && !two;
      if (bottom > y) o.pages[i - 1].ops.unshift({ t: 'rect', x: fullBand ? 0 : L, y, w: fullBand ? PAGE.w : W, h: bottom - y, color: fill });
    }
  });
  };
  if (!two) drawSections(sections, o.left, o.width, false);
  else {
    const side = sections.filter(x => two.side.includes(x.id)), main = sections.filter(x => !two.side.includes(x.id)), start = { no: o.no, y: o.y };
    const ends = ([[main, mainX, mainWidth, false], [side, sideX + sideInset, sideWidth - 2 * sideInset, true]] as const).map(([list, x, width, narrow]) => {
      Object.assign(o, start);
      if (header.inColumn && (narrow ? 'side' : 'main') !== header.inColumn) Object.assign(o, { no: 1, y: otherColumnTop });
      if (ct.aside) {
        if (narrow) { for (const c of contacts) o.paragraph(said(c), x, width); }
        else { o.gap(heading.before); o.y = 2 * start.y - o.y - fit.spread * 2; } // the first title sits level with the contacts
      }
      drawSections(list, x, width, narrow); return { no: o.no, y: o.y };
    });
    Object.assign(o, ends.sort((p, q) => p.no - q.no || p.y - q.y).at(-1));
    if (two.fill) for (const page of o.pages) page.ops.unshift({ t: 'rect', x: sideX, y: headerTop, w: sideWidth, h: o.bottom - headerTop, color: two.fill });
  }
  return o;
}

/** Lay out the resume on one page: spacing first, then text size down to a readable minimum, then slimmer margins. */
export function layout(resume: Resume, style: Style, fonts: FontSet): Layout {
  fonts.missing.clear();
  const overflow = (f: Fit) => { const w = write(resume, style, fonts, f, false); return w.y - w.bottom; };
  const fit: Fit = { base: style.base, spread: 0, squeeze: 1, margin: 1 };
  /** Find the value closest to `from` that fits, given that `to` fits */
  const search = (key: keyof Fit, from: number, to: number, steps = 9) => {
    let bad = from, good = to;
    for (let i = 0; i < steps; i++) { const mid = (bad + good) / 2; if (overflow({ ...fit, [key]: mid }) > 0) bad = mid; else good = mid; }
    fit[key] = good;
  };

  let state: FitState = 'full', over = overflow(fit);
  if (over <= 0) {
    const most = style.columns ? 13 : 8; // two columns hold more, so they need more air
    if (overflow({ ...fit, spread: most }) <= 0) fit.spread = most; else search('spread', most, 0);
    if (-overflow(fit) > (PAGE.h - 2 * style.marginY) * (style.columns ? 0.3 : 0.18)) state = 'sparse';
  } else {
    const tries: [keyof Fit, number][] = [['squeeze', 0.5], ['base', style.minBase], ['margin', 0.75]];
    for (const [key, limit] of tries) {
      const from = fit[key];
      if (overflow({ ...fit, [key]: limit }) <= 0) { search(key, from, limit); over = 0; break; }
      fit[key] = limit;
      over = overflow(fit);
    }
    if (over > 0) state = 'over';
  }
  const w = write(resume, style, fonts, fit, state === 'over');
  return { pages: w.pages, state, overBy: state === 'over' ? Math.max(1, Math.ceil(over / w.lineH(fit.base))) : 0, fontSize: fit.base, missing: [...fonts.missing] };
}
