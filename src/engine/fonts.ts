import type { Layout } from './layout';

export type Family = 'cmu' | 'sans3' | 'serif4' | 'carlito' | 'tinos' | 'franklin' | 'arimo' | 'charter' | 'garamond' | 'lato' | 'raleway' | 'source' | 'deedy' | 'alta' | 'awesome' | 'heros' | 'libertinus' | 'chi' | 'roboto' | 'plush' | 'josefin' | 'cmusans' | 'typstcv' | 'lapis';
/** The last five are only for families whose original design mixes fonts */
export type Face = 'regular' | 'bold' | 'italic' | Extra;
type Extra = 'name' | 'nameLight' | 'head' | 'sub' | 'mono';
const PLAIN: Record<Extra, 'regular' | 'bold' | 'italic'> = { name: 'bold', nameLight: 'regular', head: 'bold', sub: 'italic', mono: 'regular' };
type Files = { regular: string; bold: string; italic: string; fallback: Family | null } & Partial<Record<Extra, string>>;
const fileOf = (f: Files, face: Face) => f[face] ?? f[PLAIN[face as Extra]];

/** Each family's files, and the family used for characters it does not have */
export const FAMILIES: Record<Family, Files> = {
  cmu: { regular: 'cmu-400', bold: 'cmu-700', italic: 'cmu-400i', fallback: 'tinos' },
  tinos: { regular: 'tinos-400', bold: 'tinos-700', italic: 'tinos-400i', fallback: null },
  serif4: { regular: 'serif4-400', bold: 'serif4-600', italic: 'serif4-400', fallback: null },
  sans3: { regular: 'sans3-400', bold: 'sans3-600', italic: 'sans3-400', fallback: null },
  carlito: { regular: 'carlito-400', bold: 'carlito-700', italic: 'carlito-400', fallback: null },
  arimo: { regular: 'arimo-400', bold: 'arimo-700', italic: 'arimo-400i', fallback: null },
  charter: { regular: 'charter-400', bold: 'charter-700', italic: 'charter-400i', fallback: 'tinos' },
  garamond: { regular: 'garamond-400', bold: 'garamond-700', italic: 'garamond-400i', fallback: 'tinos' },
  lato: { regular: 'lato-400', bold: 'lato-700', italic: 'lato-400i', fallback: 'source' },
  raleway: { regular: 'raleway-400', bold: 'raleway-700', italic: 'raleway-400', fallback: 'source' },
  source: { regular: 'sans3-400', bold: 'sans3-700', italic: 'sans3-400i', fallback: 'arimo' },
  deedy: { regular: 'lato-300', bold: 'lato-700', italic: 'lato-300', sub: 'raleway-500', name: 'lato-300', nameLight: 'lato-100', head: 'lato-300', fallback: 'source' },
  alta: { regular: 'lato-400', bold: 'lato-700', italic: 'lato-400i', name: 'robotoslab-700', head: 'robotoslab-700', fallback: 'lato' },
  awesome: { regular: 'sans3-300', bold: 'sans3-700', italic: 'sans3-300i', sub: 'sans3-400', name: 'roboto-700', nameLight: 'roboto-300', fallback: 'source' },
  libertinus: { regular: 'libertinus-400', bold: 'libertinus-700', italic: 'libertinus-400i', fallback: 'tinos' },
  chi: { regular: 'libertinus-400', bold: 'libertinus-700', italic: 'libertinus-400i', name: 'libertinussans-700', head: 'libertinussans-700', fallback: 'tinos' },
  roboto: { regular: 'roboto-400', bold: 'roboto-700', italic: 'roboto-400i', fallback: 'arimo' },
  plush: { regular: 'inter-300', bold: 'sans3-600', italic: 'inter-300', name: 'sans3-600', nameLight: 'sans3-300', sub: 'sans3-300', mono: 'sourcecode-300', fallback: 'source' },
  josefin: { regular: 'lato-400', bold: 'lato-700', italic: 'lato-400i', name: 'josefin-700', head: 'josefin-300', sub: 'josefin-300', fallback: 'lato' },
  heros: { regular: 'arimo-400', bold: 'arimo-700', italic: 'arimo-400i', mono: 'firamono-400', fallback: 'arimo' },
  franklin: { regular: 'franklin-400', bold: 'franklin-700', italic: 'franklin-400', fallback: 'sans3' },
  cmusans: { regular: 'cmusans-400', bold: 'cmusans-700', italic: 'cmusans-400i', fallback: 'tinos' },
  typstcv: { regular: 'sans3-400', bold: 'sans3-700', italic: 'sans3-400i', name: 'roboto-700', nameLight: 'roboto-300', head: 'roboto-700', fallback: 'source' },
  lapis: { regular: 'sans3-400', bold: 'sans3-700', italic: 'sans3-400i', name: 'libertinus-700', head: 'libertinus-700', mono: 'jetbrainsmono-400', fallback: 'source' },
};

/** In order from the template face to its closest alternatives. */
function familyChain(first: Family): Files[] {
  const chain: Files[] = [], seen = new Set<Family>();
  let name: Family | null = first;
  while (name && !seen.has(name)) {
    const faces: Files = FAMILIES[name];
    seen.add(name);
    chain.push(faces);
    name = faces.fallback;
  }
  return chain;
}

const filesOf = ({ fallback: _, ...faces }: Files) => Object.values(faces);
export const familyFiles = (family: Family) => [...new Set(familyChain(family).flatMap(filesOf))];
export const hasLatinSubset = (file: string) => /^(?:cmu|carlito|arimo|tinos)-/.test(file);
const outsideLatin = /[^\u0020-\u00ff\u0300-\u036f\u2000-\u206f\u20ac\u2122]/u;

// Generated from the original WOFF2. Zero is a possible advance for a covered character.
export type FontTable = [unitsPerEm: number, widths: Record<number, number>, missingAdvance: number];
export type ReadTable = (file: string) => Promise<FontTable>;
export class FontLoadError extends Error {
  constructor(readonly file: string, cause: unknown) { super(`Font ${file} could not be loaded`, { cause }); }
}
export class FontTableNeeded extends Error {
  constructor(readonly file: string) { super(`Font table ${file} is still needed`); }
}

function cached<T>(read: (file: string) => Promise<T>) {
  const requests = new Map<string, Promise<T>>();
  return (file: string) => {
    let promise = requests.get(file);
    if (!promise) {
      promise = read(file).catch(cause => { requests.delete(file); throw new FontLoadError(file, cause); });
      requests.set(file, promise);
    }
    return promise;
  };
}

async function fetchFont(file: string) {
  const r = await fetch(`${import.meta.env.BASE_URL}fonts/${file}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

export type ReadFont = (file: string) => Promise<Uint8Array>;
export const readFontFromWeb: ReadFont = cached(async file => new Uint8Array(await (await fetchFont(file + '.woff2')).arrayBuffer()));
const readTableFromWeb: ReadTable = cached(async file => (await fetchFont(file + '.widths.json')).json());

const registered = new Set<string>();
const register = cached(async (asset: string) => {
  const bytes = await readFontFromWeb(asset);
  if (typeof document !== 'undefined' && typeof FontFace !== 'undefined' && document.fonts) {
    const subset = asset.endsWith('-latin');
    const face = new FontFace('rb-' + (subset ? asset.slice(0, -6) : asset), bytes as BufferSource, subset ? {
      unicodeRange: 'U+0020-00FF, U+0300-036F, U+2000-206F, U+20AC, U+2122',
    } : {});
    document.fonts.add(await face.load());
  }
  registered.add(asset);
});

/** Local WOFF2 files used by this drawing which aren't ready to show yet. */
export function previewFonts(layout: Layout): string[] {
  const files = new Map<string, string>();
  for (const { ops } of layout.pages) for (const op of ops) {
    if (op.t !== 'text' || files.get(op.file) === op.file) continue;
    const latin = hasLatinSubset(op.file) && !registered.has(op.file) && !outsideLatin.test(op.text);
    files.set(op.file, latin ? op.file + '-latin' : op.file);
  }
  return [...files.values()].filter(file => !registered.has(file));
}
export const loadPreviewFonts = (files: string[]) => Promise.all(files.map(register));

/** Measures text without downloading or parsing the font outlines. */
export class FontSet {
  readonly missing = new Set<string>();
  private readonly coverage: Files[];
  private readonly tables = new Map<string, FontTable>();
  private readonly faces = new Map<Face, string[]>();

  private constructor(private family: Family, private readTable: ReadTable, readonly bytes: ReadFont) {
    this.coverage = familyChain(family);
  }

  static async load(family: Family, readTable = readTableFromWeb, read = readFontFromWeb): Promise<FontSet> {
    const set = new FontSet(family, readTable, read);
    await Promise.all([...new Set(filesOf(FAMILIES[family]))].map(file => set.loadTable(file)));
    return set;
  }

  async loadTable(file: string) {
    if (!this.tables.has(file)) this.tables.set(file, await this.readTable(file));
  }

  /** Fetch what Download and unusual letters need, one file at a time, so both still work if the connection drops. */
  async prepare(first: string[], stopped: () => boolean) {
    for (const file of new Set([...first, ...familyFiles(this.family)])) {
      if (stopped()) return;
      await Promise.all([this.loadTable(file), this.bytes(file)]);
    }
  }

  private table(file: string) {
    const table = this.tables.get(file);
    if (!table) throw new FontTableNeeded(file);
    return table;
  }

  /** Split text into pieces by the font that can draw each character. Characters no font has are left out and reported. */
  split(text: string, face: Face): { file: string; text: string }[] {
    let files = this.faces.get(face);
    if (!files) this.faces.set(face, files = [...new Set(this.coverage.map(faces => fileOf(faces, face)))]);
    const out: { file: string; text: string }[] = [];
    for (const ch of text) {
      const code = ch.codePointAt(0)!;
      const file = files.find(x => this.table(x)[1][code] !== undefined);
      if (!file) { this.missing.add(ch); continue; }
      const last = out.at(-1);
      if (last?.file === file) last.text += ch; else out.push({ file, text: ch });
    }
    return out;
  }

  widthIn(file: string, text: string, size: number): number {
    const [units, widths, missingAdvance] = this.table(file);
    let w = 0;
    for (const ch of text) {
      w += (widths[ch.codePointAt(0)!] ?? missingAdvance) / units;
    }
    return w * size;
  }
}
