import type { SectionId } from '../data/model';
import type { Face, Family } from './fonts';

/** A template is only style values. Sizes are in points; text sizes are multiples of `base`. */
export interface Style {
  id: string; name: string; who: string;
  /** The open-source design it was modelled on. The code here is our own. */ credit?: string;
  family: Family;
  base: number; minBase: number; lineHeight: number;
  marginX: number; marginY: number;
  accent: string; /** ordinary text, black unless given */ ink?: string;
  /** Two columns. Some hiring software mixes them up, so the app says so */
  columns?: { side: SectionId[]; w: number; gap: number; at: 'left' | 'right'; fill?: string; inset?: number };
  /** Phone, email and links. `size` is a multiple of `base` */
  contact?: { size?: number; sep?: string; icons?: boolean; labels?: boolean; face?: Face; color?: string; iconColor?: string; /** in the side column */ aside?: boolean };
  /** Lines across the top and bottom of the page */ edge?: string; tagFill?: string;
  /** A light background behind the masthead, with ordinary ink colours. */
  mastheadFill?: string;
  skills?: 'stack' | 'tags';
  /** Width of a left column, for section titles or for dates */ column?: { w: number; holds: 'titles' | 'dates'; titleAlign?: 'right'; bodyOffset?: number };
  header: { align: 'left' | 'center' | 'split' | 'pair' | 'sides' | 'stack' | 'under' | 'strip' | 'below' | 'band' | 'contactGrid'; inset?: number; inColumn?: 'main' | 'side'; heavyFirst?: boolean; stripColor?: string; face?: Face; caps?: boolean; colors?: [string, string]; roleSize?: number; roleSmallCaps?: boolean; roleFace?: Face; bleedRule?: string; banner?: string; lightFirst?: boolean; underline?: boolean; roleColor?: string; size: number; smallCaps?: boolean; role?: boolean; rule?: number; ruleColor?: string; gap: number };
  heading: { size: number; bold: boolean; smallCaps?: boolean; caps?: boolean; center?: boolean; color?: string; face?: Face; /** first letters in another colour */ tint?: [number, string]; marker?: { width: number; height: number; color: string }; lineColor?: string; flankGap?: number; line: 'below' | 'both' | 'bar' | 'none' | 'above' | 'beside' | 'flank' | 'block' | 'solid' | 'short'; /** width of a short line, 0 for the width of the title */ shortW?: number; lineWidth: number; before: number; after: number };
  /** Optional shading behind whole sections */ sectionFill?: Partial<Record<SectionId, string>>;
  entry: { gap: number; titleSize: number; italicSub?: boolean; indent: number; bulletGap: number; /** one row: project tools, or everything, on the title line */ join?: 'projects' | 'all'; mark?: boolean; dot?: string;
    /** three: title, place of work and date on one line. right: date and place in a column of their own. under: date below the title. place: place beside the title */
    rows?: 'three' | 'right' | 'under' | 'place'; rightW?: number; /** calendar, place and link pictures */ icons?: boolean; /** school or tools under the title */ stackSub?: boolean; seps?: [string, string]; bulletX?: [number, number]; bulletColor?: string;
    titleFace?: Face; titleCaps?: boolean; titleColor?: string; subFace?: Face; subSize?: number; subColor?: string; subCaps?: 'small'; dateFace?: Face; dateSize?: number; dateColor?: string; placeColor?: string; titleInset?: number; /** beside the title goes the company, because the date has its own column */ orgRight?: string; rule?: string; divider?: string;
    timeline?: boolean };
  lineGap: number;
  academicsTable?: boolean;
  experienceTitle?: string;
  order: SectionId[];
}

const BLACK = '#000000';
const usual: SectionId[] = ['objective', 'education', 'skills', 'projects', 'experience', 'achievements', 'certifications', 'positions'];

export const TEMPLATES: Style[] = [
  {
    id: 'classic', name: 'Overleaf Classic', who: 'The safe choice for any branch',
    family: 'cmu', base: 10.8, minBase: 9.4, lineHeight: 1.32, marginX: 40, marginY: 36, accent: BLACK,
    header: { align: 'center', size: 25, smallCaps: true, gap: 6 },
    heading: { size: 1.22, bold: false, smallCaps: true, line: 'below', lineWidth: 0.75, before: 10, after: 5 },
    entry: { gap: 6, titleSize: 1, italicSub: true, indent: 6, bulletGap: 1.3 }, lineGap: 1.8, order: usual,
  },
  {
    id: 'modern', name: 'Clean Modern', who: 'For startups, product and design-aware companies',
    family: 'sans3', base: 10.7, minBase: 9.4, lineHeight: 1.38, marginX: 43, marginY: 39, accent: '#174f78',
    header: { align: 'left', size: 26, role: true, gap: 9 },
    heading: { size: 1.16, bold: true, line: 'below', lineWidth: 1.1, before: 11, after: 6 },
    entry: { gap: 7, titleSize: 1.05, indent: 0, bulletGap: 1.3 }, lineGap: 1.8,
    order: ['objective', 'skills', 'projects', 'experience', 'education', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'compact', name: 'Compact', who: 'For a lot of projects and achievements',
    family: 'carlito', base: 9.9, minBase: 9.2, lineHeight: 1.25, marginX: 30, marginY: 26, accent: BLACK,
    header: { align: 'split', size: 21, rule: 1.5, gap: 4 },
    heading: { size: 1.08, bold: true, line: 'bar', lineWidth: 0, before: 6.5, after: 3 },
    entry: { gap: 3.7, titleSize: 1, indent: 0, bulletGap: 0 }, lineGap: 0.7, order: usual,
  },
  {
    id: 'spacious', name: 'Spacious', who: 'For students just starting, with less to show',
    family: 'serif4', base: 11.6, minBase: 9.6, lineHeight: 1.5, marginX: 58, marginY: 52, accent: BLACK,
    header: { align: 'left', size: 28, gap: 12 },
    heading: { size: 1.19, bold: true, line: 'none', lineWidth: 0, before: 17, after: 6 },
    entry: { gap: 10, titleSize: 1, indent: 0, bulletGap: 2.8 }, lineGap: 3.5,
    order: ['objective', 'education', 'projects', 'experience', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'campus', name: 'Campus Placement', who: 'For placement drives that check marks first',
    family: 'tinos', base: 10.5, minBase: 9.4, lineHeight: 1.3, marginX: 37.5, marginY: 33, accent: BLACK,
    header: { align: 'center', size: 21, gap: 5 },
    heading: { size: 1.1, bold: true, line: 'both', lineWidth: 0.75, before: 8.5, after: 4.5 },
    entry: { gap: 6, titleSize: 1, italicSub: true, indent: 0, bulletGap: 0.8 }, lineGap: 2, academicsTable: true, order: usual,
  },
  {
    id: 'experience', name: 'Experience First', who: 'For strong or multiple internships',
    family: 'franklin', base: 10, minBase: 9, lineHeight: 1.4, marginX: 40, marginY: 37, accent: BLACK,
    header: { align: 'left', size: 23, role: true, rule: 2.2, gap: 3 },
    heading: { size: 1.16, bold: true, line: 'none', lineWidth: 0, before: 11, after: 5 },
    entry: { gap: 8, titleSize: 1.06, indent: 0, bulletGap: 1.6 }, lineGap: 1.8, experienceTitle: 'Experience',
    order: ['objective', 'experience', 'projects', 'skills', 'education', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'jake', name: "Jake's Resume", who: 'The one-page favourite for software roles', credit: "Jake Gutierrez's resume (MIT)",
    family: 'cmu', base: 10, minBase: 9, lineHeight: 1.2, marginX: 36, marginY: 36, accent: BLACK,
    header: { align: 'center', size: 24.9, smallCaps: true, underline: true, gap: 2 },
    heading: { size: 1.2, bold: false, smallCaps: true, line: 'below', lineWidth: 0.4, before: 8, after: 5 },
    entry: { gap: 6, titleSize: 1.095, dateSize: 1.095, italicSub: true, indent: 10.8, bulletGap: 2.4, bulletX: [11, 21], join: 'projects', seps: [' | ', ' | '] }, lineGap: 1.6,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'sourabh', name: "Sourabh's Resume", who: 'For software roles with detailed projects', credit: "Sourabh Bajaj's resume (MIT)",
    family: 'cmu', base: 10, minBase: 9, lineHeight: 1.22, marginX: 36, marginY: 34, accent: BLACK, contact: { size: 1.095 },
    header: { align: 'pair', size: 14.3, gap: 2 },
    heading: { size: 1.2, bold: false, smallCaps: true, line: 'below', lineWidth: 0.4, before: 8, after: 5 },
    entry: { gap: 6, titleSize: 1.095, dateSize: 1.095, italicSub: true, indent: 0, bulletGap: 1.4, bulletX: [13, 24], mark: true, dot: '◦' }, lineGap: 1.6,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'mcdowell', name: 'McDowell', who: 'For product companies and coding interviews', credit: 'mcdowell-cv by Daniil Belyakov, after Gayle McDowell (MIT)',
    family: 'tinos', base: 11, minBase: 9.4, lineHeight: 1.2, marginX: 54, marginY: 43, accent: BLACK,
    header: { align: 'sides', size: 20, smallCaps: true, gap: 4 },
    heading: { size: 1.02, bold: true, smallCaps: true, line: 'below', lineWidth: 0.9, before: 8, after: 2 },
    entry: { gap: 6, titleSize: 1, dateFace: 'bold', rows: 'three', indent: 0, bulletGap: 0.4, bulletX: [4, 16] }, lineGap: 1.2,
    order: ['objective', 'experience', 'education', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'awesome', name: 'Awesome Red', who: 'For design-aware tech companies', credit: 'Awesome CV by posquit0 (LPPL 1.3c)',
    family: 'awesome', base: 9.6, minBase: 9, lineHeight: 1.24, marginX: 39.7, marginY: 26, accent: '#333333', ink: '#333333', contact: { size: 0.86, icons: true },
    header: { align: 'center', size: 31.9, lightFirst: true, colors: ['#5d5d5d', '#333333'], role: true, roleColor: '#dc3522', roleFace: 'sub', roleSize: 0.86, roleSmallCaps: true, gap: 6 },
    heading: { size: 1.66, bold: true, face: 'bold', tint: [3, '#dc3522'], line: 'beside', flankGap: 2, lineColor: '#5d5d5d', lineWidth: 0.9, before: 9, after: 4 },
    entry: { gap: 6, titleSize: 1.1, dateFace: 'italic', dateColor: '#dc3522', dateSize: 0.95, subFace: 'sub', subSize: 0.89, subCaps: 'small', subColor: '#5d5d5d', placeColor: '#757575', indent: 0, bulletGap: 0.6, bulletX: [2, 9] }, lineGap: 1.4, order: usual,
  },
  {
    id: 'margin', name: 'Margin Dates', who: 'When your dates tell a steady story', credit: 'moderncv by Xavier Danaux (LPPL 1.3c)',
    family: 'source', base: 10, minBase: 9, lineHeight: 1.27, marginX: 50.4, marginY: 44, accent: '#004f90', column: { w: 126, holds: 'dates' }, contact: { icons: true, sep: '     ' },
    header: { align: 'left', size: 25, face: 'regular', gap: 7 },
    heading: { size: 1.4, bold: false, line: 'block', lineWidth: 4.3, before: 10, after: 3 },
    entry: { gap: 7, titleSize: 1, indent: 0, bulletGap: 2.5, bulletX: [5, 14], bulletColor: BLACK, dateFace: 'regular', dateColor: BLACK, join: 'all', seps: [', ', ' – '] }, lineGap: 2.5, order: usual,
  },
  {
    id: 'engineer', name: 'Straight Engineer', who: 'For core engineering, with one line per title', credit: 'the RenderCV engineering theme by Sina Atalay (MIT)',
    family: 'charter', base: 10, minBase: 9, lineHeight: 1.34, marginX: 50.4, marginY: 44, accent: BLACK,
    header: { align: 'center', size: 25, face: 'regular', gap: 5 },
    heading: { size: 1.2, bold: true, line: 'below', lineWidth: 0.5, before: 9, after: 5 },
    entry: { gap: 7, titleSize: 1, indent: 0, bulletGap: 1.4, bulletX: [0, 10.7], join: 'all', seps: [', ', ' – '] }, lineGap: 2.5,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'side', name: 'Side Titles', who: 'Easy to scan, for any branch',
    family: 'arimo', base: 9.8, minBase: 8.9, lineHeight: 1.42, marginX: 42, marginY: 42, accent: BLACK, column: { w: 104, holds: 'titles' },
    header: { align: 'left', size: 27, role: true, gap: 8 },
    heading: { size: 1, bold: true, line: 'above', lineWidth: 0.7, before: 8, after: 7 },
    entry: { gap: 7.5, titleSize: 1, indent: 0, bulletGap: 1.4 }, lineGap: 2, order: usual,
  },
  {
    id: 'banner', name: 'Navy Banner', who: 'For business, sales and consulting roles',
    family: 'carlito', base: 11, minBase: 9.5, lineHeight: 1.29, marginX: 44, marginY: 30, accent: '#17324d',
    header: { align: 'left', banner: '#17324d', size: 28, role: true, gap: 6 },
    heading: { size: 1.2, bold: true, line: 'below', lineWidth: 1.4, before: 9.5, after: 5 },
    entry: { gap: 6.5, titleSize: 1.04, indent: 0, bulletGap: 1.2 }, lineGap: 1.8,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'timeline', name: 'Timeline', who: 'To show how your work has grown',
    family: 'franklin', base: 10, minBase: 9, lineHeight: 1.38, marginX: 44, marginY: 38, accent: '#0f5c56',
    header: { align: 'split', size: 25, gap: 6 },
    heading: { size: 1.24, bold: true, line: 'none', lineWidth: 0, before: 11, after: 5 },
    entry: { gap: 8, titleSize: 1.05, indent: 17, bulletGap: 1.3, timeline: true }, lineGap: 2, order: usual,
  },
  {
    id: 'ivy', name: 'Ivy', who: 'Formal, for finance, higher studies and research',
    family: 'tinos', base: 10.9, minBase: 9.5, lineHeight: 1.3, marginX: 50, marginY: 42, accent: BLACK,
    header: { align: 'center', size: 22, rule: 0.8, gap: 2 },
    heading: { size: 1.08, bold: true, center: true, caps: true, line: 'flank', lineWidth: 0.6, before: 10, after: 4.5 },
    entry: { gap: 6, titleSize: 1.02, italicSub: true, indent: 0, bulletGap: 1 }, lineGap: 1.8, order: usual,
  },
  {
    id: 'deedy', name: 'Deedy', who: 'A lot on one page, for software roles', credit: 'Deedy-Resume by Debarghya Das (Apache 2.0)',
    family: 'deedy', base: 10, minBase: 9, lineHeight: 1.2, marginX: 35.4, marginY: 24, accent: '#2b2b2b', ink: '#2b2b2b',
    columns: { side: ['education', 'skills', 'certifications'], w: 0.29, gap: 30, at: 'left' }, skills: 'stack', contact: { size: 1.1, face: 'sub', color: '#6a6a6a', sep: ' | ' },
    header: { align: 'center', size: 39.9, lightFirst: true, colors: [BLACK, BLACK], bleedRule: '#6a6a6a', gap: 4 },
    heading: { size: 1.59, bold: true, caps: true, color: '#6a6a6a', line: 'none', lineWidth: 0, before: 7, after: 0 },
    entry: { gap: 7, titleSize: 1.2, titleCaps: true, titleColor: '#333333', rows: 'under', seps: [' | ', ' | '], subFace: 'sub', subSize: 1.1, subCaps: 'small', subColor: '#333333', dateFace: 'sub', dateColor: '#6a6a6a', indent: 0, bulletGap: 0.6, bulletX: [12, 22] }, lineGap: 3, order: usual,
  },
  {
    id: 'alta', name: 'Alta Columns', who: 'Colourful, for marketing and business roles', credit: 'AltaCV by LianTze Lim (LPPL 1.3)',
    family: 'alta', base: 10, minBase: 9, lineHeight: 1.22, marginX: 35.4, marginY: 36, accent: '#450808', ink: '#4d4d4d',
    columns: { side: ['education', 'skills', 'achievements', 'certifications'], w: 0.355, gap: 28, at: 'right' }, skills: 'tags', contact: { size: 0.9, icons: true, iconColor: '#8f0d0d', sep: '     ' },
    header: { align: 'left', size: 24.8, caps: true, colors: [BLACK, BLACK], role: true, roleColor: '#8f0d0d', roleSize: 1.2, gap: 4 },
    heading: { size: 1.5, bold: true, caps: true, line: 'below', lineWidth: 2, lineColor: '#e7d192', before: 9, after: 6 },
    entry: { gap: 11, titleSize: 1.2, titleFace: 'regular', titleColor: '#2e2e2e', rows: 'under', icons: true, stackSub: true, seps: ['', '      '], subFace: 'bold', subColor: '#8f0d0d', dateColor: '#5c5c5c', dateSize: 0.9, divider: '#b9b9b9', indent: 0, bulletGap: 1.6, bulletX: [0, 10], bulletColor: '#4d4d4d' }, lineGap: 5, order: usual,
  },
  {
    id: 'harshibar', name: "Harshibar's Resume", who: 'Modern and bold, for software roles', credit: "Harshibar's resume (MIT)",
    family: 'heros', base: 10, minBase: 9, lineHeight: 1.22, marginX: 36, marginY: 34, accent: '#141414', ink: '#141414', contact: { size: 0.9, icons: true, face: 'mono' },
    header: { align: 'center', size: 24.8, gap: 6 },
    heading: { size: 1.2, bold: true, caps: true, line: 'below', lineWidth: 2, lineColor: '#d4d4d4', before: 9, after: 5 },
    entry: { gap: 7.5, titleSize: 1.09, italicSub: true, subSize: 1.05, dateColor: '#4c4d4c', placeColor: '#4c4d4c', indent: 0, bulletGap: 1.6, bulletX: [11, 21] }, lineGap: 2,
    order: ['objective', 'experience', 'projects', 'education', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'rover', name: 'Rover', who: 'Classic with more room, for any branch', credit: 'rover-resume by subidit (CC BY 4.0), changed',
    family: 'cmu', base: 10.7, minBase: 9.2, lineHeight: 1.25, marginX: 62, marginY: 48, accent: BLACK, contact: { labels: true },
    header: { align: 'stack', size: 24.8, caps: true, gap: 6 },
    heading: { size: 1.1, bold: true, caps: true, line: 'below', lineWidth: 0.4, before: 10, after: 7 },
    entry: { gap: 7, titleSize: 1.1, dateFace: 'bold', dateSize: 1.1, italicSub: true, indent: 0, bulletGap: 0.8, bulletX: [0, 17], join: 'projects', seps: [' | ', ' | '] }, lineGap: 2.5,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'simple', name: 'Simple CV', who: 'For research, higher studies and any branch', credit: 'simple-resume-cv by Zach Scrivena (public domain)',
    family: 'tinos', base: 10.4, minBase: 9.2, lineHeight: 1.17, marginX: 50.4, marginY: 42, accent: BLACK, column: { w: 100, holds: 'titles' }, contact: { size: 0.88, sep: '  •  ' },
    header: { align: 'center', size: 27.9, gap: 12 },
    heading: { size: 0.88, bold: true, caps: true, line: 'none', lineWidth: 0, before: 11, after: 0 },
    entry: { gap: 6, titleSize: 1, join: 'all', seps: [', ', ', '], indent: 0, bulletGap: 1.2, bulletX: [4.3, 13], dot: '▪' }, lineGap: 2, order: usual,
  },
  {
    id: 'blue', name: 'Blue Classic', who: 'Light and modern, for tech and design', credit: 'the classic template of latexcv by Jan Küster (MIT)',
    family: 'raleway', base: 9.8, minBase: 9, lineHeight: 1.22, marginX: 42.5, marginY: 24, accent: BLACK, contact: { size: 0.88, labels: true },
    header: { align: 'under', size: 29.7, face: 'regular', smallCaps: true, role: true, roleSize: 0.92, rule: 0.4, ruleColor: '#e1e1e1', gap: 0 },
    heading: { size: 1.2, bold: true, center: true, color: '#0096ff', line: 'none', lineWidth: 0, before: 9, after: 5 },
    entry: { gap: 7, titleSize: 1, titleInset: 6, join: 'all', seps: [' - ', ' - '], subColor: '#555555', placeColor: '#555555', dateColor: '#0096ff', rule: '#e1e1e1', indent: 0, bulletGap: 2.6, bulletX: [0, 6], dot: '·' }, lineGap: 2.5, order: usual,
  },
  {
    id: 'rendercv', name: 'RenderCV Classic', who: 'Clear and balanced, for any role', credit: 'the RenderCV classic theme by Sina Atalay (MIT)',
    family: 'source', base: 10, minBase: 9, lineHeight: 1.26, marginX: 50.4, marginY: 40, accent: '#004f90', contact: { icons: true, sep: '     ' },
    header: { align: 'center', size: 30, gap: 7 },
    heading: { size: 1.4, bold: true, line: 'beside', flankGap: 1.5, lineWidth: 0.5, before: 8, after: 3 },
    entry: { gap: 8, titleSize: 1, rows: 'right', rightW: 117, seps: [', ', ', '], indent: 5.7, bulletGap: 0.6, bulletX: [5, 14], bulletColor: BLACK }, lineGap: 2.5,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'harvard', name: 'Harvard Style', who: 'Formal, for finance, consulting and higher studies', credit: 'the RenderCV harvard theme by Sina Atalay (MIT)',
    family: 'charter', base: 10, minBase: 9, lineHeight: 1.27, marginX: 36, marginY: 32, accent: BLACK, contact: { size: 0.9, sep: '  •  ' },
    header: { align: 'center', size: 25, gap: 5 },
    heading: { size: 1.3, bold: true, center: true, line: 'flank', flankGap: 4.3, lineWidth: 0.5, before: 7, after: 1 },
    entry: { gap: 7, titleSize: 1, join: 'all', seps: [', ', ' – '], indent: 5.7, bulletGap: 0, bulletX: [19, 30] }, lineGap: 3,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'ink', name: 'Ink', who: 'Bookish, for writing, law and research', credit: 'the RenderCV ink theme by Sina Atalay (MIT)',
    family: 'garamond', base: 10.6, minBase: 9.6, lineHeight: 1.2, marginX: 43.2, marginY: 38, accent: '#2a1852', contact: { color: '#46326e' },
    header: { align: 'left', size: 32, gap: 5 },
    heading: { size: 1.36, bold: true, smallCaps: true, line: 'none', lineWidth: 0, before: 9, after: 0 },
    entry: { gap: 7, titleSize: 1, italicSub: true, rows: 'place', seps: [' – ', ' – '], indent: 0, bulletGap: 1.6, bulletX: [0, 8.5], bulletColor: BLACK }, lineGap: 2.5,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'opal', name: 'Opal', who: 'Calm and centred, for any role', credit: 'the RenderCV opal theme by Sina Atalay (MIT)',
    family: 'lato', base: 10, minBase: 9, lineHeight: 1.27, marginX: 45.4, marginY: 40, accent: '#00645a', contact: { size: 0.9, icons: true, color: '#005048', sep: '  •  ' },
    header: { align: 'center', size: 26, gap: 6 },
    heading: { size: 1.2, bold: false, center: true, line: 'none', lineWidth: 0, before: 9, after: 2 },
    entry: { gap: 7.5, titleSize: 1, rows: 'place', seps: [' – ', ' – '], indent: 5.7, bulletGap: 0.8, bulletX: [6, 15] }, lineGap: 2.5,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'medium', name: 'Medium Length CV', who: 'Traditional and roomy, for any branch', credit: "Trey Hunner's resume (MIT)",
    family: 'cmu', base: 10.7, minBase: 9.2, lineHeight: 1.24, marginX: 54, marginY: 42, accent: BLACK, contact: { sep: '  •  ' },
    header: { align: 'center', size: 20.7, caps: true, gap: 8 },
    heading: { size: 1, bold: true, caps: true, line: 'below', lineWidth: 0.4, before: 9, after: 6 },
    entry: { gap: 7, titleSize: 1, italicSub: true, indent: 16, bulletGap: 0.4, bulletX: [0, 8], dot: '·' }, lineGap: 1.6, order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'basic', name: 'Basic Resume', who: 'Clean blue titles, for software and science', credit: 'basic-resume by Stephen Xu (public domain)',
    family: 'cmu', base: 10, minBase: 9, lineHeight: 1.33, marginX: 36, marginY: 32, accent: '#26428b', contact: { color: BLACK },
    header: { align: 'left', size: 20, underline: true, gap: 3 },
    heading: { size: 1.2, bold: true, smallCaps: true, line: 'below', lineWidth: 1, before: 6, after: 3 },
    entry: { gap: 5, titleSize: 1, subFace: 'italic', placeColor: BLACK, indent: 0, bulletGap: 0, bulletX: [0, 13], bulletColor: BLACK }, lineGap: 0.6, order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'class', name: 'Class Blue', who: 'Bold header, for tech and business roles', credit: 'the JSON Resume class theme (MIT)',
    family: 'roboto', base: 9.8, minBase: 9, lineHeight: 1.3, marginX: 40, marginY: 26, accent: BLACK, contact: { labels: true },
    header: { align: 'below', banner: '#13509b', size: 23, role: true, roleFace: 'bold', roleSize: 1.02, gap: 2 },
    heading: { size: 1.3, bold: true, line: 'above', lineWidth: 0.7, lineColor: '#d5d5d5', before: 9, after: 5 },
    entry: { gap: 7, titleSize: 1.06, subColor: '#2c5999', placeColor: '#595959', indent: 0, bulletGap: 1.2, bulletX: [9, 20] }, lineGap: 2.5, order: usual,
  },
  {
    id: 'imprecv', name: 'Imprecv', who: 'Dense and formal, for a lot of experience', credit: 'imprecv by Je Sian Keith Herman (Apache 2.0)',
    family: 'libertinus', base: 10.4, minBase: 9.2, lineHeight: 1.22, marginX: 36, marginY: 30, accent: BLACK, contact: { sep: '   •   ' },
    header: { align: 'center', size: 16.5, caps: true, role: true, roleFace: 'bold', roleSize: 1, gap: 2 },
    heading: { size: 1, bold: true, caps: true, line: 'below', lineWidth: 1, before: 6, after: 2.5 },
    entry: { gap: 5, titleSize: 1, italicSub: true, indent: 0, bulletGap: 0, bulletX: [3, 11] }, lineGap: 1, order: ['objective', 'experience', 'projects', 'education', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'matty', name: "Matty's Resume", who: "Like Jake's, with icons, made for students", credit: "Matty's Resume by Matty Herzig (MIT)",
    family: 'cmu', base: 10, minBase: 9, lineHeight: 1.26, marginX: 36, marginY: 36, accent: BLACK, contact: { icons: true, sep: '    ' },
    header: { align: 'center', size: 24.8, underline: true, gap: 4 },
    heading: { size: 1.2, bold: false, smallCaps: true, line: 'below', lineWidth: 0.4, before: 8, after: 4 },
    entry: { gap: 6, titleSize: 1.095, italicSub: true, indent: 11, bulletGap: 1.4, bulletX: [8, 18] }, lineGap: 1.8,
    order: ['objective', 'education', 'skills', 'projects', 'experience', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'orange', name: 'Orange Bars', who: 'Bright sections, for creative and product roles', credit: 'the modern template of latexcv by Jan Küster (MIT)',
    family: 'raleway', base: 9.8, minBase: 9, lineHeight: 1.22, marginX: 42.5, marginY: 18, accent: BLACK, column: { w: 114, holds: 'dates' }, contact: { size: 0.92, sep: '  ·  ' },
    header: { align: 'band', banner: '#6e6e6e', size: 27, face: 'regular', smallCaps: true, gap: 6 },
    heading: { size: 1.02, bold: true, color: '#ffffff', line: 'solid', lineColor: '#ff9600', lineWidth: 0, before: 8, after: 5 },
    entry: { gap: 7, titleSize: 1, orgRight: '#b85c00', dateSize: 0.93, dateColor: '#6e6e6e', subColor: '#555555', rule: '#e1e1e1', indent: 0, bulletGap: 2.4, bulletX: [0, 10] }, lineGap: 2.5, order: usual,
  },
  {
    id: 'chi', name: 'Chi CV', who: 'Plain and quick to read, for software roles', credit: 'chicv by Alex Chi Z (CC0)',
    family: 'chi', base: 11, minBase: 9.6, lineHeight: 1.27, marginX: 30, marginY: 28, accent: BLACK,
    header: { align: 'left', size: 17, underline: true, gap: 1 },
    heading: { size: 1.2, bold: true, line: 'below', lineWidth: 1, before: 7, after: 3.5 },
    entry: { gap: 5.5, titleSize: 1, indent: 0, bulletGap: 0.6, bulletX: [0, 9] }, lineGap: 1.4, order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'plush', name: 'Plush', who: 'Big name and two columns, for software roles', credit: 'PlushCV by Shubham Mazumder (Apache 2.0)',
    family: 'plush', base: 9.4, minBase: 9, lineHeight: 1.27, marginX: 28, marginY: 20, accent: '#1d76e2', ink: '#2b2b2b',
    columns: { side: ['skills', 'education', 'certifications'], w: 0.265, gap: 26, at: 'right' }, skills: 'stack', contact: { size: 1, icons: true, face: 'mono', color: BLACK, sep: '   ' },
    header: { align: 'left', heavyFirst: true, size: 44, role: true, roleFace: 'mono', roleSize: 1.42, gap: 4 },
    heading: { size: 1.62, bold: true, face: 'bold', smallCaps: true, line: 'none', lineWidth: 0, before: 8, after: 2 },
    entry: { gap: 9, titleSize: 1.24, titleCaps: true, titleColor: '#333333', rows: 'under', seps: [' | ', ' | '], subFace: 'sub', subSize: 1.06, subCaps: 'small', subColor: '#333333', dateFace: 'bold', dateSize: 0.92, dateColor: '#5c5c5c', indent: 0, bulletGap: 1.6, bulletX: [6, 18], bulletColor: '#2b2b2b' }, lineGap: 4, order: ['objective', 'experience', 'projects', 'education', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'moderntypst', name: 'Dark Header', who: 'Two equal columns, for tech roles', credit: 'modern-typst-resume by Peter Egger (public domain)',
    family: 'roboto', base: 9.6, minBase: 9, lineHeight: 1.28, marginX: 28, marginY: 20, accent: '#2f757a',
    columns: { side: ['skills', 'projects', 'certifications', 'achievements'], w: 0.48, gap: 22, at: 'right' }, skills: 'tags', tagFill: '#313c4e', contact: { icons: true },
    header: { align: 'strip', banner: '#313c4e', stripColor: '#222a33', size: 20, face: 'regular', role: true, roleColor: '#7cc4c9', roleSize: 1, gap: 2 },
    heading: { size: 1.16, bold: true, caps: true, line: 'short', shortW: 0, lineWidth: 1, before: 8, after: 4 },
    entry: { gap: 7, titleSize: 1.14, rows: 'under', stackSub: true, seps: [' – ', '  |  '], dateFace: 'italic', dateColor: '#2f757a', indent: 0, bulletGap: 1, bulletX: [2, 11], bulletColor: BLACK }, lineGap: 4, order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'macchiato', name: 'Macchiato', who: 'Soft and modern, for design and product', credit: 'the JSON Resume macchiato theme by biosan (MIT)',
    family: 'josefin', base: 9.6, minBase: 9, lineHeight: 1.34, marginX: 38, marginY: 34, accent: '#39424b', ink: '#39424b', edge: '#4c7f78',
    columns: { side: ['skills', 'certifications', 'achievements'], w: 0.265, gap: 26, at: 'left' }, skills: 'stack', contact: { icons: true, aside: true },
    header: { align: 'left', size: 29, role: true, roleFace: 'sub', roleSize: 1.3, gap: 8 },
    heading: { size: 1.32, bold: true, line: 'short', shortW: 24, lineColor: '#4c7f78', lineWidth: 1, before: 9, after: 5 },
    entry: { gap: 8, titleSize: 1.1, dateFace: 'italic', dateColor: '#66707a', placeColor: '#66707a', subColor: '#55606a', indent: 0, bulletGap: 1.2, bulletX: [6, 16] }, lineGap: 4, order: ['objective', 'experience', 'projects', 'education', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'expressive', name: 'Expressive Resume', who: 'Bold and compact, with contacts beside the name', credit: 'Expressive Resume by Joseph Hale (MIT)',
    family: 'cmusans', base: 12, minBase: 9.5, lineHeight: 1.17, marginX: 36, marginY: 33, accent: BLACK,
    contact: { size: 0.83, icons: true, color: '#0014a8', iconColor: BLACK, sep: '   ' },
    header: { align: 'contactGrid', size: 24.8, gap: 7 },
    heading: { size: 1.19, bold: true, line: 'below', lineWidth: 0.4, before: 9, after: 5 },
    entry: { gap: 6, titleSize: 1, italicSub: true, dateColor: '#808080', indent: 0, bulletGap: 0.7, bulletX: [3, 13] }, lineGap: 2,
    experienceTitle: 'Work Experience', order: ['objective', 'experience', 'projects', 'education', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'resumeng', name: 'Resume NG', who: 'Tight serif type with a small, centred name', credit: 'Resume-NG by Feng Kaiyu (LPPL 1.3c)',
    family: 'cmu', base: 10.5, minBase: 9.2, lineHeight: 1.27, marginX: 28.35, marginY: 28.35, accent: BLACK,
    contact: { size: 1.14, sep: '  |  ' },
    header: { align: 'center', size: 14, underline: true, gap: 9 },
    heading: { size: 1.14, bold: true, line: 'below', lineWidth: 0.4, before: 5, after: 2 },
    entry: { gap: 3, titleSize: 1, dateColor: '#555555', indent: 0, bulletGap: 0.2, bulletX: [3, 11] }, lineGap: 1.5,
    experienceTitle: 'Work Experience', order: ['objective', 'education', 'projects', 'experience', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'brilliant', name: 'Brilliant CV', who: 'Sky-blue details and a light first name', credit: 'Brilliant CV by Yunan Wang (Apache 2.0)',
    family: 'typstcv', base: 10.5, minBase: 9.2, lineHeight: 1.29, marginX: 40, marginY: 26, accent: '#0395de', ink: '#343a40',
    contact: { size: 0.95, icons: true, color: '#0279b5', sep: '   |   ' },
    header: { align: 'left', size: 32, lightFirst: true, colors: ['#343a40', '#343a40'], role: true, roleFace: 'italic', roleSize: 0.94, roleColor: '#0279b5', gap: 3 },
    heading: { size: 1.4, bold: true, color: '#18191a', tint: [3, '#0395de'], line: 'beside', lineWidth: 0.55, lineColor: '#343a40', before: 6, after: 3 },
    entry: { gap: 5, titleSize: 1.03, subColor: '#444d55', placeColor: '#0279b5', dateColor: '#687681', dateSize: 0.9, indent: 0, bulletGap: 0.8, bulletX: [3, 12] }, lineGap: 2,
    experienceTitle: 'Professional Experience', order: ['objective', 'education', 'experience', 'projects', 'certifications', 'skills', 'achievements', 'positions'],
  },
  {
    id: 'modernpro', name: 'ModernPro CV', who: 'An academic serif, with contacts stacked at the right', credit: 'ModernPro CV by the Academic Template Collective (MIT)',
    family: 'libertinus', base: 10, minBase: 9, lineHeight: 1.32, marginX: 62.36, marginY: 56.69, accent: '#1e3a5f', ink: '#1f2933',
    contact: { size: 0.88, color: '#1e3a5f' },
    header: { align: 'stack', size: 18, colors: ['#1f2933', '#1f2933'], role: true, roleSize: 1.05, roleColor: '#667085', rule: 0.4, ruleColor: '#dde3ea', gap: 6 },
    heading: { size: 0.98, bold: true, caps: true, line: 'below', lineWidth: 0.4, lineColor: '#dde3ea', before: 8, after: 3.8 },
    entry: { gap: 6.2, titleSize: 1.05, subColor: '#667085', dateSize: 0.98, dateColor: '#667085', indent: 0, bulletGap: 0.9, bulletX: [4, 13] }, lineGap: 2,
    experienceTitle: 'Experience', order: ['objective', 'experience', 'education', 'projects', 'achievements', 'certifications', 'skills', 'positions'],
  },
  {
    id: 'stackoverflow', name: 'Stack Overflow', who: 'Orange section labels with cool-grey type', credit: 'the Stack Overflow JSON Resume theme by Francesco Esposito (MIT)',
    family: 'arimo', base: 10.5, minBase: 9.2, lineHeight: 1.38, marginX: 48, marginY: 28, accent: '#ff6d1f', ink: '#40484f',
    contact: { size: 0.9, icons: true, color: '#07669c', sep: '   ' },
    header: { align: 'left', size: 22.5, face: 'regular', colors: ['#3d4767', '#3d4767'], role: true, roleSize: 1.07, roleColor: '#606d76', gap: 5 },
    heading: { size: 0.93, bold: true, caps: true, color: '#a74300', line: 'none', lineWidth: 0, before: 10, after: 3 },
    sectionFill: { objective: '#f1f8ff' },
    entry: { gap: 8, titleSize: 1.14, dateFace: 'bold', dateSize: 0.92, dateColor: '#202931', subColor: '#52616d', indent: 0, bulletGap: 0.7, bulletX: [4, 13] }, lineGap: 2,
    experienceTitle: 'Work Experience', order: ['objective', 'skills', 'experience', 'education', 'projects', 'certifications', 'achievements', 'positions'],
  },
  {
    id: 'even', name: 'Even', who: 'A soft grey masthead and section titles in the margin', credit: 'the JSON Resume Even theme by Rafael Bardini (MIT)',
    family: 'lato', base: 10.5, minBase: 9.3, lineHeight: 1.4, marginX: 35.25, marginY: 28, accent: '#527575', ink: '#111827',
    mastheadFill: '#f3f4f6', column: { w: 147, holds: 'titles', titleAlign: 'right', bodyOffset: 7 },
    contact: { color: '#527575', iconColor: '#6b7280', size: 0.92, icons: true, sep: '   ' },
    header: { align: 'left', inset: 147, size: 32, face: 'regular', colors: ['#111827', '#111827'], role: true, roleSize: 1.65, roleColor: '#6b7280', gap: 14 },
    heading: { size: 1.1, bold: false, color: '#6b7280', line: 'none', lineWidth: 0, before: 8, after: 0 },
    entry: { gap: 6, titleSize: 1.24, dateColor: '#6b7280', subColor: '#6b7280', bulletColor: '#6b7280', indent: 0, bulletGap: 1, bulletX: [2, 11] }, lineGap: 2,
    experienceTitle: 'Work Experience', order: ['objective', 'experience', 'education', 'projects', 'achievements', 'certifications', 'skills', 'positions'],
  },
  {
    id: 'markdowncv', name: 'Markdown CV', who: 'Crimson section titles beside the text', credit: 'markdown-cv by Eliseo Papa (MIT), using the kjhealy style',
    family: 'heros', base: 10, minBase: 9.2, lineHeight: 1.35, marginX: 28, marginY: 35, accent: '#aa0000',
    column: { w: 140, holds: 'titles', titleAlign: 'right', bodyOffset: 4.5 }, contact: { size: 0.88, face: 'mono', color: '#5d6872', sep: '  |  ' },
    header: { align: 'left', inset: 140, size: 30, face: 'mono', colors: [BLACK, BLACK], role: true, roleFace: 'italic', roleSize: 1.1, gap: 4 },
    heading: { size: 1.04, bold: false, line: 'none', lineWidth: 0, before: 12, after: 1 },
    entry: { gap: 7, titleSize: 1, subColor: '#2d4e5e', dateFace: 'mono', dateSize: 0.85, dateColor: '#626262', indent: 0, bulletGap: 0.6, bulletX: [1, 10] }, lineGap: 2,
    experienceTitle: 'Experience', order: ['objective', 'education', 'experience', 'projects', 'skills', 'certifications', 'achievements', 'positions'],
  },
  {
    id: 'lapis', name: 'Lapis CV Serif', who: 'Fine blue rules, serif titles and monospaced contacts', credit: 'LapisCV Serif by YiNN and GoForceX (MIT)',
    family: 'lapis', base: 9.5, minBase: 9, lineHeight: 1.52, marginX: 56.69, marginY: 37, accent: '#4870ad', ink: '#353a42',
    contact: { size: 0.98, face: 'mono', color: '#4870ad', sep: '   ·   ' },
    header: { align: 'left', size: 25, colors: ['#353a42', '#353a42'], gap: 4 },
    heading: { size: 1.37, bold: true, line: 'below', lineWidth: 0.75, lineColor: '#a2b6d4', before: 6.8, after: 5.4 },
    entry: { gap: 5, titleSize: 1.15, indent: 0, bulletGap: 1, bulletX: [3, 12], dateSize: 0.91, dateColor: '#485260' }, lineGap: 2,
    order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'moderncv', name: 'Modern CV Typst', who: 'Centred two-weight name and indigo section titles', credit: 'modern-cv by Paul Tsouchlos (MIT)',
    family: 'typstcv', base: 11, minBase: 9.3, lineHeight: 1.26, marginX: 42.52, marginY: 28.35, accent: '#262f99', ink: '#333333',
    contact: { size: 0.9, icons: true, color: '#333333', iconColor: '#333333', sep: '   |   ' },
    header: { align: 'center', size: 32, lightFirst: true, colors: ['#262f99', '#171717'], role: true, roleSmallCaps: true, roleSize: 0.82, roleColor: '#262f99', gap: 4 },
    heading: { size: 1.45, bold: true, line: 'beside', flankGap: 3, lineWidth: 0.7, lineColor: '#333333', before: 8, after: 3 },
    entry: { gap: 6, titleSize: 1.09, dateSize: 0.9, dateColor: '#606060', placeColor: '#333333', indent: 0, bulletGap: 0.8, bulletX: [3, 11] }, lineGap: 2,
    experienceTitle: 'Experience', order: ['objective', 'projects', 'experience', 'skills', 'education', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'engineeringclassic', name: 'Engineering Classic', who: 'Left-aligned blue headings in Raleway', credit: 'the RenderCV Engineeringclassic theme by Sina Atalay and contributors (MIT)',
    family: 'raleway', base: 10, minBase: 9, lineHeight: 1.33, marginX: 50.4, marginY: 44, accent: '#004f90',
    contact: { size: 0.9, icons: true, color: '#004f90', sep: '    ' },
    header: { align: 'left', size: 30, face: 'regular', gap: 7 },
    heading: { size: 1.4, bold: false, line: 'below', lineWidth: 0.5, before: 9, after: 5 },
    entry: { gap: 6.5, titleSize: 1, indent: 5.7, join: 'all', seps: [', ', ' – '], bulletGap: 0.8, bulletX: [0, 10], bulletColor: BLACK, italicSub: true }, lineGap: 2,
    experienceTitle: 'Experience', order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'latexrows', name: 'LaTeX CV Rows', who: 'A grey masthead and shaded bands across the page', credit: 'the rows template of latexcv by Jan Küster (MIT)',
    family: 'raleway', base: 10, minBase: 9, lineHeight: 1.36, marginX: 37.5, marginY: 14, accent: '#ff9600',
    contact: { size: 0.9, color: '#ffffff', sep: '  ·  ' },
    header: { align: 'band', banner: '#6e6e6e', size: 29.7, face: 'regular', smallCaps: true, stripColor: '#ff9600', role: true, roleColor: '#282828', gap: 6 },
    heading: { size: 1.22, bold: false, line: 'short', shortW: 24, lineWidth: 1.4, color: '#252525', before: 8, after: 5 },
    sectionFill: { experience: '#d2d2d2', achievements: '#e1e1e1' },
    entry: { gap: 7, titleSize: 1, subColor: '#575757', dateColor: '#575757', indent: 8, bulletColor: '#704100', bulletGap: 1.2, bulletX: [0, 10] }, lineGap: 3,
    experienceTitle: 'Experience', order: ['objective', 'skills', 'experience', 'education', 'projects', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'latexcolumns', name: 'LaTeX CV Two Column', who: 'Equal columns with teal section bars', credit: 'the two_column template of latexcv by Jan Küster (MIT)',
    family: 'roboto', base: 10, minBase: 9, lineHeight: 1.28, marginX: 42.5, marginY: 18.3, accent: '#0d5c7f',
    columns: { side: ['objective', 'experience', 'skills', 'achievements', 'positions'], w: 0.5, gap: 12.5, at: 'right' },
    contact: { size: 0.92, color: '#67451c', sep: '   ·   ' },
    header: { align: 'band', inColumn: 'main', banner: '#0d5c7f', size: 29.7, face: 'nameLight', smallCaps: true, gap: 5 },
    heading: { size: 1.05, bold: true, color: '#ffffff', line: 'solid', marker: { width: 12, height: 8, color: '#cc6e00' }, lineWidth: 0, before: 8, after: 5 },
    entry: { gap: 7, titleSize: 1, dateColor: '#925312', dateSize: 0.9, rows: 'under', stackSub: true, indent: 0, bulletGap: 0.8, bulletX: [2, 10], rule: '#e1e1e1' }, lineGap: 3.2,
    experienceTitle: 'Experience', order: ['objective', 'education', 'experience', 'projects', 'skills', 'certifications', 'achievements', 'positions'],
  },
  {
    id: 'sidebarleft', name: 'LaTeX CV Sidebar Left', who: 'A slate nameplate and red details', credit: 'the sidebarleft template of latexcv by Jan Küster and Ilya Rumyantsev (MIT)',
    family: 'raleway', base: 10, minBase: 9, lineHeight: 1.36, marginX: 34.3, marginY: 29, accent: '#e10000', ink: '#222222',
    columns: { side: ['skills', 'education', 'certifications'], w: 0.284, gap: 26, at: 'left' }, skills: 'stack',
    contact: { size: 0.83, color: '#ffffff', sep: '   ' },
    header: { align: 'center', inColumn: 'main', banner: '#464646', size: 29.7, caps: true, role: true, roleSize: 1.08, gap: 7 },
    heading: { size: 1.72, bold: true, caps: true, color: '#464646', line: 'short', shortW: 24, lineWidth: 1.8, before: 9, after: 5 },
    entry: { gap: 8, titleSize: 1.06, dateColor: '#a90000', dateSize: 0.91, rows: 'under', stackSub: true, indent: 0, bulletGap: 1.3, bulletX: [4, 13], bulletColor: BLACK }, lineGap: 4,
    experienceTitle: 'Work Experience', order: ['objective', 'skills', 'experience', 'education', 'projects', 'achievements', 'certifications', 'positions'],
  },
  {
    id: 'lime', name: 'Lime CV', who: 'A light green sidebar and fine green rules', credit: 'limecv by Olivier Pieters (LPPL 1.3c)',
    family: 'source', base: 10.4, minBase: 9.2, lineHeight: 1.3, marginX: 18, marginY: 24, accent: '#337d2b', ink: '#2e303f',
    columns: { side: ['objective', 'skills', 'achievements', 'certifications', 'positions'], w: 0.33, gap: 20, at: 'left', fill: '#b8e3b3', inset: 12 }, skills: 'stack',
    contact: { size: 0.9, icons: true, color: '#2e303f', iconColor: '#337d2b', sep: '  ·  ' },
    header: { align: 'center', inColumn: 'side', size: 17, colors: ['#2e303f', '#2e303f'], role: true, roleSize: 0.92, rule: 1, ruleColor: '#337d2b', gap: 4 },
    heading: { size: 1.25, bold: true, color: '#2e303f', line: 'below', lineWidth: 0.8, before: 7, after: 4 },
    entry: { gap: 7, titleSize: 1.05, rows: 'under', stackSub: true, dateColor: '#3d5750', dateSize: 0.95, indent: 0, bulletGap: 0.5, bulletX: [0, 10] }, lineGap: 2.5,
    experienceTitle: 'Experience', order: ['objective', 'education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'positions'],
  },
];

/** Saved layouts from the retired template keep a single column and margin labels. */
export const currentTemplateId = (id: string) => id === 'pandoc' ? 'even' : id;
export const templateById = (id: string) => TEMPLATES.find(t => t.id === currentTemplateId(id)) ?? TEMPLATES[0];
