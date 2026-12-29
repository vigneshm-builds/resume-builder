import type { CodeFile, Source } from './project';

export const assetTypes: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm' };
/** Reports clicks to the app. It runs inside the closed-off preview and can do nothing else. */
export const REPORTER = `(() => {
  let on = true; const style = document.createElement('style'); style.textContent = '*, *::before, *::after { pointer-events: auto !important; cursor: text !important; }';
  const show = () => { if (on) document.documentElement.append(style); else style.remove(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', show); else show();
  addEventListener('message', e => { if (e.source === parent && e.data && e.data.portfolio === 'mode') { on = !!e.data.edit; show(); } });
  const me = document.currentScript && document.currentScript.dataset.page;
  const flat = s => s.replace(/\\s+/g, ' ').trim(), say = data => parent.postMessage(data, '*');
  const texts = root => { const w = document.createTreeWalker(root, 4), out = []; while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (flat(n.data) && e && !e.closest('script,style,noscript,template') && (!e.checkVisibility || e.checkVisibility())) out.push(n); } return out; };
  const outline = () => {
    if (!document.body) return;
    const parts = new Map(), links = new Set(); let head = null;
    for (const n of texts(document.body)) {
      const e = n.parentElement, own = e.closest('nav,footer'); let of = own;
      for (let b = e; !of && b && b !== document.body; b = b.parentElement) if (b.matches('section,article,header,aside,[id]')) { const all = b.querySelectorAll('h1,h2'); if (all.length === 1) of = all[0]; else if (all.length) break; }
      if (!of) { head = e.closest('h1,h2') || head; of = head || document.body; } else if (!own) head = of;
      if (!parts.has(of)) parts.set(of, { title: own ? (own.tagName === 'NAV' ? 'Menu' : 'Footer') : of === document.body ? 'Top of the page' : texts(of).map(t => flat(t.data)).join(' ') || 'More words', words: [] });
      const words = parts.get(of).words, a = e.closest('a[href]');
      // A hidden skip link or the letters of a logo are not what anybody came to change
      if (/^skip /i.test(flat(n.data)) || /^\\p{L}$/u.test(flat(n.data))) continue;
      words.push(flat(n.data));
      if (a && !links.has(a)) { links.add(a); const to = a.getAttribute('href'); if (/^(?:https?:|mailto:|tel:)/.test(to)) words.push(to, to.replace(/^(?:mailto|tel):/, '')); }
    }
    say({ portfolio: 'outline', of: me, parts: [...parts.values()].slice(0, 200) });
  };
  const held = new Map(), same = d => { const all = texts(document.body).filter(n => flat(n.data) === flat(d.from)); return d.nth === undefined ? all : all.slice(d.nth, d.nth + 1); };
  addEventListener('message', e => {
    const d = e.data; if (e.source !== parent || !d) return;
    if (d.portfolio === 'to') scrollTo({ top: d.y, behavior: 'instant' });
    if (d.portfolio === 'swap') { if (!held.has(d.id)) held.set(d.id, same(d)); for (const n of held.get(d.id)) n.data = /^\\s*/.exec(n.data)[0] + d.to + /\\s*$/.exec(n.data)[0]; }
    if (d.portfolio === 'find') {
      const n = (held.get(d.id) || same(d))[0], b = n && n.parentElement; if (!b) return;
      const r = b.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 40) b.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      b.animate([{ outline: '3px solid #ff4a1c', outlineOffset: '5px' }, { outline: '3px solid #ff4a1c', outlineOffset: '5px', offset: .7 }, { outline: '3px solid transparent', outlineOffset: '5px' }], 1800);
    }
  });
  addEventListener('scroll', () => say({ portfolio: 'at', y: scrollY }), { passive: true });
  addEventListener('load', () => { setTimeout(outline, 60); setTimeout(outline, 1800); });
  say({ portfolio: 'ready' });
  const own = n => [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()) || !!n.getAttribute('alt') || /^(?:BUTTON|INPUT)$/.test(n.tagName);
  for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) addEventListener(kind, e => { if (on) e.stopImmediatePropagation(); }, true);
  addEventListener('click', e => {
    if (!on) return;
    e.preventDefault(); e.stopImmediatePropagation();
    let n = document.elementsFromPoint(e.clientX, e.clientY).find(own) || e.target; const a = n.closest && n.closest('a[href]'), out = [];
    const hit = document.caretPositionFromPoint?.(e.clientX, e.clientY)?.offsetNode ?? document.caretRangeFromPoint?.(e.clientX, e.clientY)?.startContainer;
    if (hit?.nodeType === 3 && n.contains(hit) && hit.data.trim()) out.push(hit.data.trim());
    if (!out.length && /^(?:IMG|INPUT)$/.test(n.tagName)) {
      const label = n.getAttribute('alt') || n.value || n.placeholder || '';
      if (label) out.push(label);
    }
    for (let i = 0; n && n.nodeType === 1 && n !== document.body && i < 5; i++, n = n.parentElement) { const t = (n.innerText || n.textContent || '').trim(); if (t && t.length < 700) out.push(t); }
    parent.postMessage({ portfolio: 'words', texts: out, page: a ? a.getAttribute('href') : '' }, '*');
  }, true);
})()`;

const resolve = (from: string, to: string) => {
  if (/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(to)) return null;
  let path: string; try { path = decodeURIComponent(to.split(/[?#]/)[0]); } catch { return null; }
  const out = path.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const p of path.split('/')) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); }
  return out.join('/');
};
/** Pages that open without a build step */
type PreviewFile = Pick<CodeFile, 'path' | 'text'>;
const mustRun = (files: PreviewFile[]) => { try { const { scripts = {} } = JSON.parse(files.find(f => f.path === 'package.json')?.text.replace(/^\ufeff/, '') ?? '{}') as { scripts?: Record<string, string> }; return !!(scripts.dev || scripts.start); } catch { return false; } };
export const pagesOf = (files: PreviewFile[]) => mustRun(files) ? [] : files.filter(f => /\.html?$/i.test(f.path) && !/<script[^>]+src=["'][^"']*\.(?:jsx|tsx|ts)["']|%PUBLIC_URL%/.test(f.text)).map(f => f.path).sort((a, b) => Number(!/^index\.html?$/i.test(a)) - Number(!/^index\.html?$/i.test(b)) || a.split('/').length - b.split('/').length);

export const hasPlainIndex = (files: PreviewFile[]) => pagesOf(files).includes('index.html');

/** One page with its styles, scripts and pictures inside it, so it can run closed off from this app */
export async function buildPreview(source: Source, files: CodeFile[], page: string): Promise<string> {
  const text = async (path: string) => { const f = files.find(x => x.path === path); if (f) return f.text; const b = await source.read(path); return b && new TextDecoder().decode(b); };
  const known = new Map<string, Promise<string | null>>();
  const data = (path: string) => { if (!known.has(path)) known.set(path, (async () => { const type = assetTypes[/\.(\w+)$/.exec(path)?.[1].toLowerCase() ?? ''], b = type ? await source.read(path) : null; if (!b || b.length > 12_000_000) return null; return new Promise<string>(done => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(new Blob([b as Uint8Array<ArrayBuffer>], { type })); }); })()); return known.get(path)!; };
  const css = async (body: string, from: string): Promise<string> => { const found = [...body.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)], urls = await Promise.all(found.map(m => { const p = resolve(from, m[2]); return p ? data(p) : null; })); let k = 0; return body.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, whole => { const u = urls[k++]; return u ? `url("${u}")` : whole; }); };
  const doc = new DOMParser().parseFromString(await text(page) ?? '', 'text/html');
  await Promise.all([...doc.querySelectorAll<HTMLLinkElement>('link[rel~=stylesheet][href]')].map(async l => { const p = resolve(page, l.getAttribute('href')!), body = p && await text(p); if (!body) return; const s = doc.createElement('style'); s.textContent = (await css(body, p)).replace(/<\/style/gi, '<\\/style'); if (l.media) s.media = l.media; l.replaceWith(s); }));
  await Promise.all([...doc.querySelectorAll('script[src]')].map(async s => { const p = resolve(page, s.getAttribute('src')!), body = p && await text(p); if (body) { s.removeAttribute('src'); s.textContent = body.replace(/<\/script/gi, '<\\/script'); } }));
  await Promise.all([...doc.querySelectorAll('img[src], source[src], video[src], video[poster]')].flatMap(e => ['src', 'poster'].map(async k => { const v = e.getAttribute(k), p = v && resolve(page, v), u = p && await data(p); if (u) e.setAttribute(k, u); })));
  await Promise.all([...doc.querySelectorAll<HTMLElement>('[style*="url("], style')].map(async e => { if (e.tagName === 'STYLE') e.textContent = await css(e.textContent ?? '', page); else e.setAttribute('style', await css(e.getAttribute('style')!, page)); }));
  // Once a script is inside the page it no longer waits by itself
  for (const d of doc.querySelectorAll('script[defer]:not([src]):not([type=module])')) doc.body.append(d);
  const s = doc.createElement('script'); s.textContent = REPORTER; s.dataset.page = page; doc.head.prepend(s);
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}
export const pageAt = (from: string, href: string, pages: string[]) => { const p = resolve(from, href); return p === null ? undefined : pages.find(x => x === p || x === `${p}/index.html` || (!p && x === 'index.html')); };
