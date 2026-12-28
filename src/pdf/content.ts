/** Reads the drawing commands of a PDF page. Strings are kept as one character per byte, so nothing is lost. */
export type M = [number, number, number, number, number, number];
export type Arg = number | { name: string } | { str: string } | { raw: string } | Arg[];
export interface Op { op: string; args: Arg[]; s: number; e: number }

export const mul = (a: M, b: M): M => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
export const at = (m: M, x: number, y: number): [number, number] => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]];
export const inv = (m: M): M => {
  const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];
};
const SPACE = /[\0\t\n\f\r ]/, END = /[\0\t\n\f\r ()<>[\]{}/%]/;
const ESC: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };

export function parse(src: string): Op[] {
  const ops: Op[] = [];
  let i = 0, args: Arg[] = [], start = -1;
  const skip = () => { for (; i < src.length; i++) { if (src[i] === '%') { while (i < src.length && !/[\r\n]/.test(src[i])) i++; } else if (!SPACE.test(src[i])) return; } };
  const word = () => { const s = i; while (i < src.length && !END.test(src[i])) i++; return src.slice(s, i); };
  const str = () => {
    let out = '', depth = 1; i++;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '\\') {
        const n = src[++i];
        if (/[0-7]/.test(n)) { const o = /^[0-7]{1,3}/.exec(src.slice(i, i + 3))![0]; out += String.fromCharCode(parseInt(o, 8) & 255); i += o.length - 1; }
        else if (n === '\r') { if (src[i + 1] === '\n') i++; } else if (n !== '\n') out += ESC[n] ?? n;
      } else if (c === '(') { depth++; out += c; } else if (c === ')') { if (!--depth) { i++; break; } out += c; } else out += c;
    }
    return { str: out };
  };
  /** One operand, or the name of a command */
  const next = (): { v: Arg } | { op: string } | null => {
    skip(); if (i >= src.length) return null;
    const c = src[i];
    if (c === '/') { i++; return { v: { name: word() } }; }
    if (c === '(') return { v: str() };
    if (c === '[') {
      const list: Arg[] = []; i++;
      for (;;) { skip(); if (i >= src.length || src[i] === ']') { i++; return { v: list }; } const n = next(); if (n && 'v' in n) list.push(n.v); }
    }
    if (c === '<' && src[i + 1] === '<') {
      const s = i; i += 2;
      for (;;) { skip(); if (i >= src.length || src.startsWith('>>', i)) { i += 2; return { v: { raw: src.slice(s, i) } }; } next(); }
    }
    if (c === '<') { const s = i + 1; i = src.indexOf('>', s) + 1; if (!i) i = src.length; const h = src.slice(s, i - 1).replace(/\s/g, ''); return { v: { str: (h.length % 2 ? h + '0' : h).replace(/../g, x => String.fromCharCode(parseInt(x, 16))) } }; }
    const w = word(); if (!w) { i++; return next(); }
    const n = Number(w); if (/^[-+.\d]/.test(w)) return { v: Number.isFinite(n) ? n : parseFloat(w) || 0 };
    return /^(true|false|null)$/.test(w) ? { v: { raw: w } } : { op: w };
  };
  for (;;) {
    skip(); if (start < 0) start = i;
    const n = next(); if (!n) return ops;
    if ('v' in n) { args.push(n.v); continue; }
    if (n.op === 'BI') { const m = /[\s]EI(?=[\s]|$)/.exec(src.slice(src.indexOf('ID', i) + 3)); i = m ? src.indexOf('ID', i) + 3 + m.index + 3 : src.length; }
    ops.push({ op: n.op, args, s: start, e: i }); args = []; start = -1;
  }
}

/** Everything that decides how text looks at one moment */
export interface State { ctm: M; font: string; size: number; tc: number; tw: number; tz: number; tl: number; rise: number; tr: number; fill: string; stroke: string; lw: number }
export interface Show { op: number; tm: M; st: State }
export interface Path { ops: number[]; paint: number; ctm: M; fill: string; painted: boolean; lw: number; x0: number; x1: number; y0: number; y1: number; count: number }
export interface Placed { op: number; ctm: M }

const POINTS: Record<string, number> = { m: 1, l: 1, c: 3, v: 2, y: 2, re: 1 };
const PAINT = new Set(['S', 's', 'f', 'F', 'f*', 'B', 'B*', 'b', 'b*', 'n']);

/** Walk the commands. `advance` gives how far each shown text moves the pen */
export function walk(ops: Op[], src: string, advance: (show: number, st: State) => number) {
  let st: State = { ctm: [1, 0, 0, 1, 0, 0], font: '', size: 0, tc: 0, tw: 0, tz: 1, tl: 0, rise: 0, tr: 0, fill: '0 g', stroke: '0 G', lw: 1 };
  let tm: M = [1, 0, 0, 1, 0, 0], line = tm, space = '';
  const stack: State[] = [], shows: Show[] = [], paths: Path[] = [], images: Placed[] = [];
  let path: Path | null = null;
  const move = (x: number, y: number) => { line = mul([1, 0, 0, 1, x, y], line); tm = line; };
  const show = (i: number) => { shows.push({ op: i, tm, st: { ...st } }); tm = mul([1, 0, 0, 1, advance(shows.length - 1, st), 0], tm); };
  ops.forEach(({ op, args, s, e }, i) => {
    const n = args as number[], raw = () => src.slice(s, e);
    if (op in POINTS || op === 'h') {
      path ??= { ops: [], paint: -1, ctm: st.ctm, fill: st.fill, painted: false, lw: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, count: 0 };
      path.ops.push(i); if (op === 'm' || op === 're') path.count++;
      const pts = op === 're' ? [n[0], n[1], n[0] + n[2], n[1] + n[3]] : n;
      for (let k = 0; op !== 'h' && k + 1 < pts.length; k += 2) { const [x, y] = at(st.ctm, pts[k], pts[k + 1]); path.x0 = Math.min(path.x0, x); path.x1 = Math.max(path.x1, x); path.y0 = Math.min(path.y0, y); path.y1 = Math.max(path.y1, y); }
      return;
    }
    if (PAINT.has(op)) { if (path) { path.paint = i; path.painted = op !== 'n'; path.lw = /^[Ss]$/.test(op) ? st.lw * Math.abs(st.ctm[3] || 1) : 0; path.fill = /^[Ss]$/.test(op) ? st.stroke.replace(/\b(G|RG|K)\b/g, x => x.toLowerCase()) : st.fill; paths.push(path); path = null; } return; }
    switch (op) {
      case 'q': stack.push({ ...st }); break;
      case 'Q': st = stack.pop() ?? st; break;
      case 'cm': st.ctm = mul(n as unknown as M, st.ctm); break;
      case 'BT': tm = line = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': st.font = (args[0] as { name: string }).name; st.size = n[1]; break;
      case 'Tc': st.tc = n[0]; break; case 'Tw': st.tw = n[0]; break; case 'Tz': st.tz = n[0] / 100; break;
      case 'TL': st.tl = n[0]; break; case 'Ts': st.rise = n[0]; break; case 'Tr': st.tr = n[0]; break; case 'w': st.lw = n[0]; break;
      case 'Td': move(n[0], n[1]); break; case 'TD': st.tl = -n[1]; move(n[0], n[1]); break;
      case 'Tm': tm = line = n.slice(0, 6) as M; break; case 'T*': move(0, -st.tl); break;
      case 'g': case 'rg': case 'k': st.fill = raw(); break;
      case 'G': case 'RG': case 'K': st.stroke = raw(); break;
      case 'cs': space = raw(); st.fill = space; break;
      case 'sc': case 'scn': st.fill = `${/\bcs$/.test(space) ? space : ''} ${raw()}`; break;
      case 'Tj': case 'TJ': show(i); break;
      case "'": move(0, -st.tl); show(i); break;
      case '"': st.tw = n[0]; st.tc = n[1]; move(0, -st.tl); show(i); break;
      case 'Do': case 'BI': images.push({ op: i, ctm: st.ctm }); break;
    }
  });
  return { shows, paths, images, open: stack.length };
}
