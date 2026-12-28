/**
 * npm run studio -- "C:\path\to\my-portfolio"
 * Runs a project's own dev server and lets you click words on the page to change them in the code.
 * It listens on this computer only, and only the page it opens knows the key that allows changes.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer as createHttp, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { studioPreview } from './studio-preview.ts';

const HOME = dirname(dirname(fileURLToPath(import.meta.url))), HERE = '127.0.0.1';
const args = process.argv.slice(2), quiet = args.includes('--no-open'), given = args.find(a => !a.startsWith('--'));
let child: ChildProcess | undefined, stopping = false;
const stop = (code = 0) => {
  if (stopping) return; stopping = true;
  if (child?.pid && child.exitCode === null) { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).on('close', () => process.exit(code)); else { try { process.kill(-child.pid); } catch { /* already gone */ } process.exit(code); } setTimeout(() => process.exit(code), 4000); } else process.exit(code);
};
const fail = (text: string): never => { console.error(`\n${text}\n`); stop(1); throw new Error('stopped'); };
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop()); process.on('SIGHUP', () => stop());
process.on('uncaughtException', e => { if (!stopping) { console.error(e); stop(1); } });

if (!given) fail('Add the folder of your portfolio, like this:\n  npm run studio -- "C:\\Users\\you\\my-portfolio"');
if (!existsSync(given!) || !statSync(given!).isDirectory()) fail(`There is no folder at ${given}. Check the path and put it in quotes.`);
const root = realpathSync(resolve(given!)), inRoot = (path: string) => { try { const real = realpathSync(join(root, path)); return real.startsWith(root + sep) ? real : null; } catch { return null; } };

/** Starts the project the way its author does, and waits for its address */
async function run(name: string): Promise<URL> {
  console.log(`Running "npm run ${name}" in ${root}\nThis runs the project's own code on your computer.`);
  child = spawn(`npm run ${name}`, { cwd: root, shell: true, detached: process.platform !== 'win32', env: { ...process.env, BROWSER: 'none', NO_COLOR: '1', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise(done => {
    let said = '';
    const late = setTimeout(() => fail(`The project did not start within 90 seconds. It said:\n${said.slice(-1500)}`), 90_000);
    const hear = (b: Buffer) => { said = (said + b.toString()).replace(/\x1b\[[\d;?]*[A-Za-z]/g, '').slice(-20_000); const m = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):\d+[^\s]*/.exec(said); if (m) { clearTimeout(late); done(new URL(m[0].replace(/0\.0\.0\.0|\[::\]/, 'localhost'))); } };
    child!.stdout!.on('data', hear); child!.stderr!.on('data', hear);
    child!.on('exit', () => { clearTimeout(late); if (!stopping) fail(`The project stopped. It said:\n${said.slice(-1500)}`); });
  });
}
const listen = (s: Server) => new Promise<number>(done => s.listen(0, HERE, () => done((s.address() as AddressInfo).port)));
const finder = createHttp(), port = await listen(finder); await new Promise(r => finder.close(r));
const vite = await createServer({ root: HOME, configFile: join(HOME, 'vite.config.ts'), logLevel: 'error', server: { host: HERE, port, strictPort: true, cors: false, open: false, hmr: false, ws: false }, plugins: [{ name: 'studio', configureServer(s) { s.middlewares.use('/studio-api', (q, r) => { void answer(q, r); }); } }] });
const { finishedBuild, gather, skipped } = await vite.ssrLoadModule('/src/code/project.ts') as typeof import('../src/code/project'), { REPORTER, hasPlainIndex } = await vite.ssrLoadModule('/src/code/preview.ts') as typeof import('../src/code/preview');
const read = async (path: string) => {
  const real = inRoot(path);
  return real && statSync(real).isFile() ? new Uint8Array(await readFile(real)) : null;
};
const manifestPath = join(root, 'package.json');
const manifestText = existsSync(manifestPath) ? readFileSync(manifestPath, 'utf8').replace(/^\ufeff/, '') : '{}';
const manifest = JSON.parse(manifestText);
const installed = existsSync(join(root, 'node_modules')) || existsSync(join(dirname(root), 'node_modules'));
const preview = await studioPreview(manifest, installed, async () => {
  const index = await read('index.html');
  return !!index && hasPlainIndex([
    { path: 'index.html', text: new TextDecoder().decode(index) },
    { path: 'package.json', text: manifestText },
  ]);
}, () => finishedBuild(read));
const build = preview.kind === 'still' ? preview.build : undefined;
const stillReason = preview.kind === 'still' ? preview.reason : undefined;
if (stillReason) console.log(`${stillReason} Showing a still preview of the last build. Edits change your source code.`);
if (preview.kind === 'missing-packages') {
  fail(`${preview.reason} Run npm install inside "${root}" if you trust the project, then open Studio again.`);
}
if (preview.kind === 'no-script') {
  fail(`${preview.reason} We could not find a finished build or a page that opens on its own.`);
}
const target = preview.kind === 'live' ? await run(preview.script) : null;
if (target?.protocol === 'https:') fail('This project uses https on your computer, which is not supported yet. Turn that off in its settings and try again.');
const snapshot = build ? await (async () => {
  const { buildSnapshot } = await vite.ssrLoadModule('/src/code/snapshot.ts') as typeof import('../src/code/snapshot');
  return buildSnapshot(read, build);
})() : undefined;

// ---- The project's website, with the click reporter added to each page
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.pdf': 'application/pdf' };
const withReporter = (html: string) => { const tag = `<script>${REPORTER}</script>`, page = html.replace(/<meta[^>]+http-equiv=["']?content-security-policy[^>]*>/gi, ''); return /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, m => m + tag) : tag + page; };
const headersTo = (q: IncomingMessage) => { const h = { ...q.headers, host: target!.host }; if (h.origin) h.origin = target!.origin; if (h.referer) h.referer = h.referer.replace(`http://${q.headers.host}`, target!.origin); return h; };
const mine = (q: IncomingMessage, at: number) => q.headers.host === `${HERE}:${at}`;
let sitePort = 0;
const site = createHttp((q, r) => {
  if (!mine(q, sitePort)) { r.writeHead(403).end(); return; }
  if (snapshot) {
    if (q.url !== '/') { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(snapshot);
    return;
  }
  if (!target) { void serveFile(q, r); return; }
  const page = /text\/html/.test(q.headers.accept ?? ''), headers = headersTo(q); if (page) headers['accept-encoding'] = 'identity';
  const up = request({ host: target.hostname.replace(/[[\]]/g, ''), port: target.port, path: q.url, method: q.method, headers }, a => {
    const h = { ...a.headers }; delete h['content-security-policy']; delete h['content-security-policy-report-only']; delete h['x-frame-options'];
    if (h.location) h.location = h.location.replace(target.origin, `http://${HERE}:${sitePort}`);
    if (!/text\/html/.test(h['content-type'] ?? '') || h['content-encoding'] && h['content-encoding'] !== 'identity') { r.writeHead(a.statusCode ?? 502, h); a.pipe(r); return; }
    const parts: Buffer[] = []; a.on('data', (b: Buffer) => parts.push(b)); a.on('end', () => { delete h['content-length']; delete h['transfer-encoding']; delete h.etag; r.writeHead(a.statusCode ?? 502, h); r.end(q.method === 'HEAD' ? undefined : withReporter(Buffer.concat(parts).toString('utf8'))); });
  });
  up.on('error', () => { if (!r.headersSent) r.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' }); r.end('The project is not answering. Look at the terminal for an error, then reload.'); });
  q.pipe(up);
});
// Hot reload talks over a socket
site.on('upgrade', (q, socket, head) => {
  if (!target || !mine(q, sitePort)) { socket.destroy(); return; }
  const up = request({ host: target.hostname.replace(/[[\]]/g, ''), port: target.port, path: q.url, method: q.method, headers: headersTo(q) });
  up.on('upgrade', (a, other, first) => { socket.write(`HTTP/1.1 101 Switching Protocols\r\n${a.rawHeaders.reduce((s, v, i) => s + v + (i % 2 ? '\r\n' : ': '), '')}\r\n`); if (first.length) socket.write(first); if (head.length) other.write(head); other.pipe(socket).pipe(other); other.on('error', () => socket.destroy()); socket.on('error', () => other.destroy()); });
  up.on('response', () => socket.destroy()); up.on('error', () => socket.destroy()); up.end();
});
async function serveFile(q: IncomingMessage, r: ServerResponse) {
  let path: string; try { path = decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname).slice(1); } catch { r.writeHead(400).end(); return; }
  if (!path || path.endsWith('/')) path += 'index.html';
  let real = /(?:^|[\\/])\./.test(path) ? null : inRoot(path); if (real && statSync(real).isDirectory()) real = inRoot(`${path}/index.html`);
  if (!real) { r.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
  const type = TYPES[extname(real).toLowerCase()] ?? 'application/octet-stream', b = await readFile(real);
  r.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); r.end(/html/.test(type) ? withReporter(b.toString('utf8')) : b);
}
sitePort = await listen(site);

// ---- Reading and writing the code
const token = randomBytes(24).toString('hex'), known = new Set<string>();
async function list(dir = ''): Promise<{ path: string; size: number }[]> {
  const out: { path: string; size: number }[] = [];
  for (const e of await readdir(join(root, dir), { withFileTypes: true })) { const path = dir + e.name; if (e.isDirectory()) { if (!skipped(`${path}/`)) out.push(...await list(`${path}/`)); } else if (e.isFile() && !skipped(path)) out.push({ path, size: statSync(join(root, path)).size }); }
  return out;
}
async function answer(q: IncomingMessage, r: ServerResponse) {
  const say = (code: number, body: unknown) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(body)); };
  if (!mine(q, port) || q.headers['x-studio-key'] !== token || (q.headers.origin && q.headers.origin !== `http://${HERE}:${port}`)) { say(403, { problem: 'Open the address shown in the terminal.' }); return; }
  try {
    if (q.method === 'GET') {
      const { files, unread } = await gather(await list(), read);
      known.clear(); for (const f of files) known.add(f.path);
      say(200, { name: basename(root), site: `http://${HERE}:${sitePort}${target?.pathname ?? '/'}`, build, stillReason, reload: !target && !build, unread, files: files.map(f => ({ path: f.path, text: f.text, other: f.other })) }); return;
    }
    let body = ''; for await (const b of q.setEncoding('utf8')) { body += b as string; if (body.length > 5_000_000) { say(413, { problem: 'This file is too large.' }); return; } }
    const { path, was, text } = JSON.parse(body) as { path: string; was: string; text: string }, real = known.has(path) && typeof text === 'string' ? inRoot(path) : null;
    if (!real) { say(400, { problem: 'This file is not part of the project any more. Reload this page.' }); return; }
    if (await readFile(real, 'utf8') !== was) { say(409, { problem: `${path} was changed in another program. Reload this page to get the newer version.` }); return; }
    await writeFile(real, text); say(200, {});
  } catch { say(500, { problem: 'The file could not be read or written. Check that it is not read-only.' }); }
}
await vite.listen();
const url = `http://${HERE}:${port}/#/code/studio/${token}`;
console.log(`\nYour portfolio is open for editing at\n  ${url}\nChanges are saved in your files straight away. Press Ctrl+C here when you are done.\n`);
if (!quiet) { const [cmd, ...rest] = process.platform === 'win32' ? ['cmd', '/c', 'start', '""', url] : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]; spawn(cmd, rest, { stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => undefined); }
