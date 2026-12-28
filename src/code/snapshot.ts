import { defaultTreeAdapter as tree, parse, serialize, type DefaultTreeAdapterMap } from 'parse5';
import type { Source } from './project';
import { assetTypes, REPORTER } from './preview';

type Element = DefaultTreeAdapterMap['element'];
const attr = (e: Element, name: string) => e.attrs.find(a => a.name === name)?.value ?? '';
const html = (tag: string, attrs: { name: string; value: string }[] = []) => tree.createElement(tag, 'http://www.w3.org/1999/xhtml' as Element['namespaceURI'], attrs);
const decoder = new TextDecoder();
const policy = (nonce: string) => `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src data:; font-src data:; media-src data:; form-action 'none'; base-uri 'none'`;

// A build can leave a full-screen loading cover in place until its JavaScript runs.
const UNCOVER = String.raw`
function uncover() {
  let covered = false;
  for (const e of document.body.querySelectorAll('*')) {
    if (!e.getClientRects().length || getComputedStyle(e).position !== 'fixed') continue;
    const r = e.getBoundingClientRect();
    if (r.left > 2 || r.top > 2 || r.right < innerWidth - 2 || r.bottom < innerHeight - 2) continue;
    e.style.setProperty('display', 'none', 'important');
    covered = true;
  }
  if (covered) for (const e of [document.documentElement, document.body]) e.style.setProperty('overflow', 'auto', 'important');
}
addEventListener('DOMContentLoaded', uncover);
addEventListener('load', uncover);
addEventListener('resize', uncover);
`;

/** Reads the export as a document. The project's code never runs in this preview. */
export async function buildSnapshot(read: Source['read'], page: string): Promise<string> {
  const root = page.split('/')[0];
  const file = (path: string) => read(path).catch(() => null);
  const local = (from: string, url: string) => {
    if (/^(?:[\w+.-]+:|\/\/|#)/.test(url) || !url) return null;
    let path: string;
    try { path = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
    if (path.includes('\\')) return null;
    const parts = path.startsWith('/') ? [root] : from.split('/').slice(0, -1);
    for (const step of path.split('/')) {
      if (step === '..' && parts.length > 1) parts.pop();
      else if (step === '..') return null;
      else if (step && step !== '.') parts.push(step);
    }
    return parts.join('/');
  };
  const cached = new Map<string, Promise<string | null>>();
  const inline = (from: string, url: string): Promise<string | null> => {
    if (/^data:(?:image|font|video)\//i.test(url)) return Promise.resolve(url);
    // Exports may refer to a public image through Next's image URL.
    if (/^\/?_next\/image\?/.test(url)) url = new URLSearchParams(url.split('?')[1]).get('url') ?? '';
    const path = local(from, url);
    if (!path) return Promise.resolve(null);
    if (!cached.has(path)) cached.set(path, (async () => {
      const type = assetTypes[/\.(\w+)$/.exec(path)?.[1].toLowerCase() ?? ''];
      const bytes = type && await file(path);
      if (!bytes || bytes.length > 12_000_000) return null;
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return 'data:' + type + ';base64,' + btoa(binary);
    })());
    return cached.get(path)!;
  };
  const urlRule = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi;
  const importRule = /@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^)\s;]+))\s*\)?([^;]*);/gi;
  const css = async (text: string, from: string, chain: string[] = []): Promise<string> => {
    const urls = await Promise.all([...text.matchAll(urlRule)].map(async m => {
      const url = m[1] ?? m[2] ?? m[3];
      const data = url.startsWith('#') ? url : await inline(from, url);
      return data ? 'url("' + data.replaceAll('"', '%22') + '")' : 'url("")';
    }));
    // Expand local imports relative to their own file, before applying the importing sheet.
    const imports = [...text.matchAll(importRule)];
    const sheets = await Promise.all(imports.map(async m => {
      const path = local(from, m[1] ?? m[2] ?? m[3]);
      if (!path || chain.includes(path) || path === from || chain.length >= 12) return '';
      const bytes = await file(path);
      if (!bytes) return '';
      const body = await css(decoder.decode(bytes), path, [...chain, from]);
      const media = m[4].trim();
      return media ? '@media ' + media + '{' + body + '}' : body;
    }));
    // Consume URLs in imports too so their order stays aligned with the original CSS.
    let urlIndex = 0, sheetIndex = 0;
    return text.replace(new RegExp(importRule.source + '|' + urlRule.source, 'gi'), (whole: string) => {
      if (/^@import/i.test(whole)) {
        urlIndex += [...whole.matchAll(urlRule)].length;
        return sheets[sheetIndex++];
      }
      return urls[urlIndex++];
    }).replace(/<\/style/gi, '<\\/style');
  };

  const bytes = await file(page);
  if (!bytes) throw new Error('The last build could not be read.');
  const doc = parse(decoder.decode(bytes), { scriptingEnabled: false });
  const head = doc.childNodes.find(tree.isElementNode)!.childNodes.find(n => tree.isElementNode(n) && n.tagName === 'head') as Element;
  const visit = async (parent: DefaultTreeAdapterMap['parentNode']) => {
    await Promise.all([...parent.childNodes].map(async n => {
      if (!tree.isElementNode(n)) return;
      const tag = n.tagName.toLowerCase();
      if (/^(?:script|iframe|frame|object|embed|base|template)$/.test(tag) || (tag === 'meta' && attr(n, 'http-equiv'))) {
        tree.detachNode(n);
        return;
      }
      if (tag === 'link') {
        const path = /\bstylesheet\b/i.test(attr(n, 'rel')) && local(page, attr(n, 'href'));
        const style = path && await file(path);
        if (path && style) {
          const media = attr(n, 'media'), el = html('style', media ? [{ name: 'media', value: media }] : []);
          tree.insertText(el, await css(decoder.decode(style), path));
          tree.insertBefore(parent, el, n);
        }
        tree.detachNode(n);
        return;
      }
      let picture: string | null = null;
      if ((tag === 'img' || tag === 'source') && attr(n, 'srcset')) {
        // Keep a local candidate for images that depend on a responsive source.
        const set = attr(n, 'srcset').trim();
        const urls = set.startsWith('data:') ? [set.split(/\s/)[0]]
          : set.split(',').map(option => option.trim().split(/\s/)[0]).reverse();
        for (const url of urls) {
          picture = await inline(page, url);
          if (picture) break;
        }
      }
      n.attrs = (await Promise.all(n.attrs.map(async a => {
        if (/^(?:on|srcdoc$|srcset$|imagesrcset$|ping$|action$|formaction$)/i.test(a.name)) return null;
        if (a.name === 'style') return { ...a, value: await css(a.value, page) };
        if (/^(?:src|poster|background)$/.test(a.name) || (tag === 'image' && a.name === 'href')) {
          const value = await inline(page, a.value) ?? (a.name === 'src' ? picture : null);
          return value ? { ...a, value } : null;
        }
        if (a.name === 'href' && !a.value.startsWith('#')) return null;
        if (a.name === 'loading' || a.name === 'autoplay') return null;
        return a;
      }))).filter(a => a !== null);
      if (picture && tag === 'img' && !attr(n, 'src')) n.attrs.push({ name: 'src', value: picture });
      if (picture && tag === 'source') n.attrs.push({ name: 'srcset', value: picture });
      if (tag === 'style') {
        const text = n.childNodes.filter(tree.isTextNode).map(c => c.value).join('');
        n.childNodes = [];
        tree.insertText(n, await css(text, page));
      } else await visit(n);
    }));
  };
  await visit(doc);
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const script = html('script', [{ name: 'nonce', value: nonce }]);
  tree.insertText(script, REPORTER + ';\n' + UNCOVER);
  if (head.childNodes.length) tree.insertBefore(head, script, head.childNodes[0]);
  else tree.appendChild(head, script);
  tree.insertBefore(head, html('meta', [{ name: 'http-equiv', value: 'Content-Security-Policy' }, { name: 'content', value: policy(nonce) }]), script);
  return serialize(doc);
}
