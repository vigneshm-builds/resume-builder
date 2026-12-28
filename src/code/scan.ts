import { parse, parseExpression, type ParserPlugin } from '@babel/parser';
import { parse as parseHtml, parseFragment, type DefaultTreeAdapterTypes as T } from 'parse5';

/** How the words are written in the file, which decides how new words must be escaped */
export type Kind = 'html' | 'attr' | 'jsx' | 'jsxattr' | 'string' | 'template' | 'json' | 'md';
export type Role = 'heading' | 'text' | 'button' | 'link' | 'picture' | 'address' | 'label';
export interface Spot {
  start: number; end: number; kind: Kind; value: string; role: Role; line: number;
  /** The tag, attribute or property the words belong to */
  name: string;
  /** Words people read. Everything else is hidden until asked for. */
  main: boolean;
}

const EXT = /\.([a-z]+)$/i;
const TYPES: Record<string, 'html' | 'js' | 'json' | 'md'> = { html: 'html', htm: 'html', js: 'js', jsx: 'js', mjs: 'js', cjs: 'js', ts: 'js', tsx: 'js', mts: 'js', json: 'json', md: 'md', markdown: 'md' };
export const canScan = (path: string) => Object.hasOwn(TYPES, EXT.exec(path)?.[1].toLowerCase() ?? '');

const LETTER = /[\p{L}\p{N}]/u, ADDRESS = /^(?:https?:\/\/|mailto:|tel:)\S+$|^[\w.+-]+@[\w-]+\.[\w.]+$/i;
const PLUMBING = /^(?:https?:\/\/(?:www\.w3\.org|fonts\.(?:googleapis|gstatic)\.com|schema\.org|(?:cdn|unpkg|cdnjs)\b)|data:)/i;
const wordKey = /^(?:title|name|label|text|heading|subheading|subtitle|headline|description|desc|summary|about|bio|intro|role|position|job|company|organi[sz]ation|school|degree|place|location|city|date|dates|period|duration|year|skill|skills|tags?|tech|stack|technology|testimonial|quote|message|content|body|caption|cta|button|placeholder|details?|points?|greeting|tagline|copyright|category|award|language|languages|items)$/i;
const readAttr = /^(?:alt|title|placeholder|aria-label|label|summary|caption|heading|text|description|subtitle)$/i;
const codeAttr = /^(?:class|classname|id|key|style|type|rel|target|name|for|htmlfor|d|viewbox|fill|stroke|transform|role|lang|charset|method|media|sizes|srcset|xmlns|initial|animate|variants|variant|color|size|as|loading|crossorigin|integrity|points)$/i;
const cssLike = /^(?:[\w-]*[-:/[\]()#%.][\w\-:/[\]()#%.,]*\s*)+$|[{};]\s*$|^(?:#|rgba?\(|hsla?\()|\b\d+(?:px|rem|em|vh|vw|deg|ms)\b|(?:^|\s)(?:flex|grid|absolute|relative|hidden)(?:\s|$)/;
const fileLike = /^(?:\.{0,2}\/|[\w@./-]+\/)[\w@./-]*$|^[\w./-]+\.[a-z0-9]{2,5}$/i;
const visibleKey = /^(?:short|stats?|metrics?|features?|tools?|technologies|technologiesUsed)$/i;
const metric = /^\d+(?:\.\d+)?%?$/;

const roleOf = (name: string, value: string): Role => {
  if (ADDRESS.test(value)) return 'address';
  const n = name.toLowerCase();
  if (/^h[1-6]$|^(?:title|heading|headline|name)$/.test(n)) return 'heading';
  if (n === 'button' || n === 'cta') return 'button';
  if (n === 'a' || n === 'link' || n === 'navlink') return 'link';
  if (n === 'alt') return 'picture';
  return /^(?:placeholder|aria-label|label|content)$/.test(n) ? 'label' : 'text';
};
/** Whether a string from code, with no page around it, is something a visitor reads */
function reads(value: string, name: string) {
  const v = value.trim();
  if (!LETTER.test(v) || PLUMBING.test(v)) return false;
  if (ADDRESS.test(v)) return true;
  if (codeAttr.test(name) && !wordKey.test(name)) return false;
  const content = wordKey.test(name) || readAttr.test(name) || visibleKey.test(name);
  if (fileLike.test(v) && !metric.test(v) && !/^(?:node|next|vue|nuxt|three|react|express)\.js$/i.test(v)) return false;
  if (content) return !/^[#.][\w-]+$|^(?:rgba?|hsla?)\(|^\d+(?:px|rem|vh|vw)$/i.test(v);
  if (cssLike.test(v)) return false;
  return /\s/.test(v) ? /^[\p{Lu}\p{N}“"'‘(]/u.test(v) || /[.!?…]$/.test(v) || v.split(/\s+/).length > 3 || /[^\x00-\x7f]/.test(v) : /^\p{Lu}[\p{Ll}]{2,}|[^\x00-\x7f]/u.test(v);
}

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
const same = (s: string) => s.replace(/\r\n?/g, '\n');
/** Where the words start and end inside a piece of source, without the spaces around them */
const inner = (raw: string) => { const a = /^[ \t\r\n\f]*/.exec(raw)![0].length; return a === raw.length ? null : [a, raw.length - /[ \t\r\n\f]*$/.exec(raw)![0].length] as const; };

type Found = Omit<Spot, 'line'>;
type Node = { type: string; start: number; end: number; [k: string]: unknown };

function readJs(text: string, path: string, shift: number, out: Found[]) {
  walk(jsTree(text, path), text, shift, out);
}
function jsTree(text: string, path: string): Node {
  const ext = EXT.exec(path)?.[1].toLowerCase() ?? 'js', plugins: ParserPlugin[] = ['decorators-legacy', ...(/^m?ts$|^tsx$/.test(ext) ? ['typescript' as const] : []), ...(/^m?ts$/.test(ext) ? [] : ['jsx' as const])];
  const options = { plugins, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, allowUndeclaredExports: true };
  let tree: Node;
  try { tree = parse(text, { ...options, sourceType: 'module' }) as unknown as Node; } catch { tree = parse(text, { ...options, sourceType: 'script' }) as unknown as Node; }
  return tree.program as Node;
}

/** Local dependency specifiers, including lazy imports. */
export function importsIn(path: string, text: string): string[] {
  if (TYPES[EXT.exec(path)?.[1].toLowerCase() ?? ''] !== 'js') return [];
  const imports: string[] = [];
  const visit = (n: Node) => {
    const source = n.source as Node | undefined;
    const callee = n.callee as Node | undefined;
    const arg = (n.arguments as Node[] | undefined)?.[0];
    if (/^(?:ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration|ImportExpression)$/.test(n.type) && source?.type === 'StringLiteral') imports.push(String(source.value));
    if (n.type === 'CallExpression' && (callee?.type === 'Import' || callee?.name === 'require') && arg?.type === 'StringLiteral') imports.push(String(arg.value));
    for (const v of Object.values(n)) {
      for (const child of Array.isArray(v) ? v : [v]) if (child && typeof child.type === 'string') visit(child as Node);
    }
  };
  try { visit(jsTree(text, path)); } catch { /* The file will be listed as unreadable if applicable. */ }
  return imports;
}
const tagName = (n: unknown): string => { const t = (n as { openingElement?: { name?: Node } })?.openingElement?.name; return t?.type === 'JSXIdentifier' ? String(t.name) : t?.type === 'JSXMemberExpression' ? String((t.property as Node).name) : ''; };

function walk(root: Node, text: string, shift: number, out: Found[], json = false) {
  const visit = (n: Node, name: string, quiet: boolean) => {
    const add = (start: number, end: number, kind: Kind, value: string, main: boolean) => out.push({ start: start + shift, end: end + shift, kind, value, name, main: main && !quiet, role: roleOf(name, value) });
    switch (n.type) {
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'TSLiteralType': case 'TSTypeAnnotation': case 'TSTypeAliasDeclaration': case 'TSInterfaceDeclaration': case 'TSTypeParameterInstantiation': case 'TSEnumDeclaration': case 'TSModuleDeclaration': case 'RegExpLiteral': case 'Import': return;
      case 'JSXText': {
        const raw = text.slice(n.start, n.end), at = inner(raw);
        if (at) add(n.start + at[0], n.start + at[1], 'jsx', flat(n.value as string), LETTER.test(n.value as string) && !/^(?:style|script)$/.test(name));
        return;
      }
      case 'StringLiteral': add(n.start + 1, n.end - 1, json ? 'json' : 'string', n.value as string, reads(n.value as string, name)); return;
      case 'TemplateLiteral': {
        const parts = n.quasis as Node[], code = /^(?:css|gql|styled|glsl|sql|keyframes|style)$/.test(name) || parts.some(p => /[{;]\s*\n|\bvoid main\b/.test(String((p.value as { raw: string }).raw)));
        for (const q of parts) { const raw = text.slice(q.start, q.end), at = inner(raw), cooked = (q.value as { cooked: string | null }).cooked; if (at && cooked != null) add(q.start + at[0], q.start + at[1], 'template', cooked.slice(same(raw.slice(0, at[0])).length, cooked.length - same(raw.slice(at[1])).length), !code && LETTER.test(cooked) && parts.some(p => reads(String((p.value as { cooked: string | null }).cooked ?? ''), name))); }
        for (const e of n.expressions as Node[]) visit(e, name, quiet);
        return;
      }
      case 'JSXAttribute': {
        const attr = n.name as Node, label = attr.type === 'JSXNamespacedName' ? String((attr.name as Node).name) : String(attr.name), v = n.value as Node | null;
        if (v?.type === 'StringLiteral') { const value = v.value as string; out.push({ start: v.start + 1 + shift, end: v.end - 1 + shift, kind: 'jsxattr', value, name: label, role: roleOf(label === 'title' ? 'label' : label, value), main: !quiet && (ADDRESS.test(value) ? !PLUMBING.test(value) : readAttr.test(label) && LETTER.test(value)) }); }
        else if (v) visit(v, label, quiet || codeAttr.test(label));
        return;
      }
      case 'JSXElement': { const tag = tagName(n); visit(n.openingElement as Node, tag, quiet); for (const c of n.children as Node[]) visit(c, tag, quiet || /^(?:style|script)$/.test(tag)); return; }
      case 'JSXExpressionContainer': {
        const value = n.expression as Node;
        if (value.type === 'StringLiteral' && !codeAttr.test(name)) {
          add(value.start + 1, value.end - 1, 'string', String(value.value), LETTER.test(String(value.value)));
        } else visit(value, name, quiet);
        return;
      }
      case 'JSXFragment': for (const c of n.children as Node[]) visit(c, name, quiet); return;
      case 'ObjectProperty': { const k = n.key as Node; if (n.computed) visit(k, '', true); visit(n.value as Node, String(k.name ?? k.value ?? ''), quiet); return; }
      case 'VariableDeclarator': if (n.init) visit(n.init as Node, String((n.id as Node).name ?? ''), quiet); return;
      case 'BinaryExpression': { const compares = /^[=!]=|^in/.test(String(n.operator)); visit(n.left as Node, name, quiet || compares); visit(n.right as Node, name, quiet || compares); return; }
      case 'ExportNamedDeclaration': if (n.declaration) visit(n.declaration as Node, name, quiet); return;
      case 'TaggedTemplateExpression': visit(n.quasi as Node, 'css', quiet); return;
      case 'MemberExpression': case 'OptionalMemberExpression': visit(n.object as Node, name, quiet); if (n.computed) visit(n.property as Node, '', true); return;
      case 'SwitchCase': if (n.test) visit(n.test as Node, '', true); for (const c of n.consequent as Node[]) visit(c, name, quiet); return;
      case 'CallExpression': case 'OptionalCallExpression': case 'NewExpression': {
        const c = n.callee as Node, owner = c.type === 'MemberExpression' ? String((c.object as Node).name ?? '') : '', fn = String(c.name ?? (c.property as Node)?.name ?? '');
        visit(c, '', quiet); const off = quiet || owner === 'console' || /^(?:require|querySelector(?:All)?|getElementById|addEventListener|removeEventListener|getItem|setItem|Error|TypeError|cva|clsx|cn|useGLTF|load)$/.test(fn);
        for (const a of n.arguments as Node[]) visit(a, '', off);
        return;
      }
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc' || k === 'extra' || k.endsWith('Comments') || k === 'typeAnnotation' || k === 'directives') continue;
      if (Array.isArray(v)) { for (const c of v) if (c && typeof (c as Node).type === 'string') visit(c as Node, name, quiet); } else if (v && typeof (v as Node).type === 'string') visit(v as Node, name, quiet);
    }
  };
  visit(root, '', false);
}
function readJson(text: string, path: string, shift: number, out: Found[]) {
  const found: Found[] = []; walk(parseExpression(text) as unknown as Node, text, shift, found, true);
  const setup = /(?:^|\/)(?:package(?:-lock)?|tsconfig[\w.-]*|jsconfig|components|vercel|manifest|\.[\w-]+)(?:\.json)?$/i.test(path);
  out.push(...found.map(f => (setup ? { ...f, main: false } : f)));
}

const plain = (raw: string) => (parseFragment(raw).childNodes as T.ChildNode[]).map(n => ('value' in n ? n.value : '\u0000')).join('');
function readHtml(text: string, path: string, out: Found[]) {
  const visit = (n: T.Node, tag: string) => {
    if (n.nodeName === '#text') {
      const node = n as T.TextNode, at = node.sourceCodeLocation; if (!at) return;
      const raw = text.slice(at.startOffset, at.endOffset), part = inner(raw); if (!part) return;
      if (tag === 'style' || tag === 'noscript') return;
      const start = at.startOffset + part[0], end = at.startOffset + part[1], words = raw.slice(...part);
      // Broken markup can move words around. Only offer words that sit where the file says.
      if (plain(words) !== same(node.value).replace(/^[ \t\n\f]+|[ \t\n\f]+$/g, '')) return;
      out.push({ start, end, kind: 'html', value: flat(plain(words)), name: tag, role: roleOf(tag, flat(plain(words))), main: LETTER.test(words) });
      return;
    }
    const el = n as T.Element, places = el.sourceCodeLocation?.attrs;
    const attr = (k: string) => el.attrs?.find(a => a.name === k)?.value ?? '';
    for (const a of el.attrs ?? []) {
      const at = places?.[a.name]; if (!at) continue;
      const m = /^[^=]*=[ \t\r\n\f]*(["']?)/.exec(text.slice(at.startOffset, at.endOffset)); if (!m) continue;
      const start = at.startOffset + m[0].length, end = at.endOffset - (m[1] ? 1 : 0);
      const described = a.name === 'content' && /description|title|author|site_name/i.test(attr('name') + attr('property')), pressed = a.name === 'value' && /^(?:submit|button|reset)$/i.test(attr('type'));
      const address = ADDRESS.test(a.value) && !PLUMBING.test(a.value) && /^(?:href|content|action)$/.test(a.name) && el.tagName !== 'link';
      out.push({ start, end, kind: 'attr', value: same(a.value), name: a.name, role: roleOf(a.name === 'title' ? 'label' : a.name, a.value), main: LETTER.test(a.value) && (address || described || pressed || readAttr.test(a.name)) });
    }
    if (el.tagName === 'script') {
      const t = el.childNodes[0] as T.TextNode | undefined, at = t?.sourceCodeLocation, type = attr('type');
      if (t && at) try { const code = text.slice(at.startOffset, at.endOffset), found: Found[] = []; if (/json/i.test(type)) readJson(code, path, at.startOffset, found); else if (!type || /module|javascript/i.test(type)) readJs(code, 'inline.js', at.startOffset, found); out.push(...found); } catch { /* Not code we can read. The rest of the page still works. */ }
      return;
    }
    const kids = el.tagName === 'template' ? (el as T.Template).content.childNodes : 'childNodes' in n ? (n as T.ParentNode).childNodes : [];
    const inside = /^(?:span|b|i|em|strong|small|br|mark)$/.test(el.tagName ?? '') && tag ? tag : el.tagName ?? '';
    for (const c of kids) visit(c, inside);
  };
  visit(parseHtml(text, { sourceCodeLocationInfo: true }), '');
}
function readMd(text: string, out: Found[]) {
  let at = 0, fence = false, front = text.startsWith('---');
  text.split('\n').forEach((whole, i) => {
    const l = whole.replace(/\r$/, ''), from = at; at += whole.length + 1;
    if (front && i) { if (/^---\s*$/.test(l)) { front = false; return; } const m = /^([\w-]+):\s+(?![|>[{&*!])(["']?)(.*?)\2\s*$/.exec(l); if (m && !m[2] && m[3]) { const start = from + l.indexOf(m[3], m[1].length + 1); out.push({ start, end: start + m[3].length, kind: 'md', value: m[3], name: m[1], role: roleOf(m[1], m[3]), main: reads(m[3], m[1]) }); } return; }
    if (front) return;
    if (/^\s*(?:```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence || /^\s*(?:<|\||\[[^\]]+\]:|[-=*_]{3,}\s*$)/.test(l)) return;
    const lead = /^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)*/.exec(l)![0], words = l.slice(lead.length).trimEnd();
    if (words) out.push({ start: from + lead.length, end: from + lead.length + words.length, kind: 'md', value: words, name: /#/.test(lead) ? 'h2' : 'p', role: /#/.test(lead) ? 'heading' : 'text', main: LETTER.test(words) });
  });
}

/** Every piece of text in a file, with its exact place. Throws when the file cannot be understood. */
export function scan(path: string, whole: string): Spot[] {
  const bom = whole.startsWith('\ufeff') ? 1 : 0, text = whole.slice(bom), out: Found[] = [], type = TYPES[EXT.exec(path)?.[1].toLowerCase() ?? ''];
  if (type === 'html') readHtml(text, path, out); else if (type === 'js') readJs(text, path, 0, out); else if (type === 'json') readJson(text, path, 0, out); else if (type === 'md') readMd(text, out);
  out.sort((a, b) => a.start - b.start || a.end - b.end);
  let line = 1, seen = 0;
  return out.map(f => { for (; seen < f.start; seen++) if (text.charCodeAt(seen) === 10) line++; return { ...f, start: f.start + bom, end: f.end + bom, line }; });
}

const entity = (s: string) => s.replace(/&(?=[A-Za-z#])/g, '&amp;');
const quoted = (s: string, q: string) => s.replace(/\\/g, '\\\\').replaceAll(q, `\\${q}`).replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
function written(kind: Kind, value: string, before: string) {
  switch (kind) {
    case 'html': return entity(value).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    case 'jsx': return entity(value).replace(/[<>{}]/g, c => ({ '<': '&lt;', '>': '&gt;', '{': '&#123;', '}': '&#125;' })[c]!);
    case 'attr': { const v = entity(value); return before === '"' ? v.replace(/"/g, '&quot;') : before === "'" ? v.replace(/'/g, '&#39;') : `"${v.replace(/"/g, '&quot;')}"`; }
    case 'jsxattr': return before === "'" ? entity(value).replace(/'/g, '&#39;') : entity(value).replace(/"/g, '&quot;');
    case 'string': return quoted(value, before);
    case 'json': return JSON.stringify(value).slice(1, -1);
    case 'template': return value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
    case 'md': return value;
  }
}
/** What a value becomes once it is in the file: page text ignores extra spaces and line breaks */
export function settle(kind: Kind, value: string) {
  const v = same(value);
  return kind === 'html' || kind === 'jsx' || kind === 'md' ? flat(v) : kind === 'template' ? v.replace(/^[ \t\n\f]+|[ \t\n\f]+$/g, '') : v;
}
export class CannotChange extends Error {}

/**
 * Puts new words in one place and leaves every other character of the file alone.
 * The result is read again, and refused unless the new words, and only those, have changed.
 */
export function replace(path: string, text: string, spot: Spot, value: string): string {
  const before = scan(path, text), i = before.findIndex(s => s.start === spot.start && s.end === spot.end && s.value === spot.value);
  if (i < 0) throw new CannotChange('The file has changed since it was read.');
  const next = settle(spot.kind, value);
  if (next === spot.value || value === spot.value) return text;
  const eol = /\r\n/.test(text) ? '\r\n' : '\n';
  let raw = written(spot.kind, next, text[spot.start - 1]);
  if (spot.kind === 'template' || spot.kind === 'attr' || spot.kind === 'jsxattr') raw = raw.replace(/\n/g, eol);
  const result = text.slice(0, spot.start) + raw + text.slice(spot.end);
  let after: Spot[];
  try { after = scan(path, result); } catch { throw new CannotChange('These words would break the code.'); }
  const gone = !next && ['html', 'jsx', 'template', 'md'].includes(spot.kind), want = before.flatMap((s, k) => (k !== i ? [s.value] : gone ? [] : [next]));
  if (after.length !== want.length || after.some((s, k) => s.value !== want[k])) throw new CannotChange('These words would break the code.');
  return result;
}
