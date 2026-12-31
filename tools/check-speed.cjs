// Run after npm run build with external Playwright on NODE_PATH: node tools/check-speed.cjs dist
const { createServer } = require('node:http');
const { readFileSync, readdirSync } = require('node:fs');
const { brotliCompressSync } = require('node:zlib');
const { extname, join } = require('node:path');
const { chromium } = require('playwright');

const types = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };

function serve(root, compressed = true) {
  const assets = new Map();
  for (const name of readdirSync(root, { recursive: true })) {
    const type = types[extname(name)];
    if (!type) continue;
    const bytes = readFileSync(join(root, name)), compress = compressed && (type.startsWith('text/') || type === 'application/json');
    assets.set('/' + name.replaceAll('\\', '/'), { bytes, type, br: compress ? brotliCompressSync(bytes) : undefined });
  }
  return createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost'), asset = assets.get(url.pathname === '/' ? '/index.html' : url.pathname);
    if (!asset) { res.writeHead(404).end(); return; }
    const br = req.headers['accept-encoding']?.includes('br') && asset.br;
    res.writeHead(200, { 'Content-Type': asset.type, Vary: 'Accept-Encoding', ...(br ? { 'Content-Encoding': 'br' } : {}) }).end(br || asset.bytes);
  });
}

async function measure(browser, base, scenario) {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true,
    deviceScaleFactor: 2, serviceWorkers: 'block' });
  try {
    const page = await context.newPage(), cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150,
      downloadThroughput: 200000, uploadThroughput: 200000 });
    await page.addInitScript(() => {
      window.timing = { lcp: 0, blocked: 0, shifts: [] };
      for (const [type, add] of Object.entries({
        'largest-contentful-paint': e => { timing.lcp = e.startTime; timing.largest = e.element?.outerHTML.slice(0, 160); },
        'longtask': e => { timing.blocked += Math.max(0, e.duration - 50); },
        'layout-shift': e => {
          if (!e.hadRecentInput) timing.shifts.push({ score: e.value, time: e.startTime,
            nodes: e.sources.map(s => s.node?.className?.toString() || s.node?.nodeName) });
        },
      })) new PerformanceObserver(list => list.getEntries().forEach(add)).observe({ type, buffered: true });
    });
    if (scenario === 'portfolio' || scenario === 'home') {
      await page.goto(base + (scenario === 'portfolio' ? '#/portfolio' : ''), { waitUntil: 'domcontentloaded' });
      await (scenario === 'home' ? page.locator('.hero .primary') : page.locator('.worlds')).first().waitFor();
      await page.waitForTimeout(4200);
      const timing = await page.evaluate(() => window.timing);
      if (scenario === 'home') return { lcp: Math.round(timing.lcp), blocked: timing.blocked, largest: timing.largest };
      const sessions = [];
      for (const shift of timing.shifts) {
        const last = sessions.at(-1);
        if (last && shift.time - last.end < 1000 && shift.time - last.start < 5000) {
          last.end = shift.time; last.score += shift.score;
        } else sessions.push({ start: shift.time, end: shift.time, score: shift.score });
      }
      return { cls: Math.max(0, ...sessions.map(s => s.score)), shifts: timing.shifts };
    }

    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const mark = () => page.evaluate(() => performance.now());
    if (scenario === 'pdf' || scenario === 'type-pdf') {
      await page.getByRole('button', { name: 'Upload a PDF' }).waitFor();
      const start = await mark();
      await page.locator('input[accept="application/pdf,.pdf"]').setInputFiles('tests/files/word-calibri.pdf');
      const lines = page.locator('.pdf-lines textarea').first();
      await lines.waitFor({ state: 'visible' });
      if (scenario === 'type-pdf') {
        await page.locator('.file .primary:enabled').first().waitFor();
        return await typing(page, lines);
      }
      return { lines: Math.round(await mark() - start) };
    }

    if (scenario === 'type-website') {
      await page.getByRole('link', { name: 'Portfolios' }).first().click();
      await page.locator('.worlds label').first().click();
      await page.getByRole('button', { name: 'Use this design' }).click();
      await page.locator('.studio iframe').waitFor();
      await page.getByRole('button', { name: 'Details' }).click();
      return await typing(page, page.locator('.studio .panel input:not([type=hidden]):not([type=file])').first());
    }

    const startButton = page.locator('.hero .primary').first();
    await startButton.waitFor();
    const start = await mark();
    await startButton.dispatchEvent('click');
    await page.locator('.work h1').waitFor();
    const question = await mark();
    if (scenario === 'resume') {
      await page.getByRole('button', { name: 'See page' }).click();
      await page.locator('dialog.overlay[open] svg.page').first().waitFor({ state: 'visible' });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    } else await page.locator('.editor svg.page').first().waitFor({ state: 'attached' });
    const drawn = await mark();
    if (scenario === 'type-resume') {
      await page.getByRole('link', { name: 'Contact' }).click();
      return await typing(page, page.locator('.work input').first());
    }
    const fonts = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /\/fonts\/|fontkit/i.test(r.name))
      .map(r => [new URL(r.name).pathname.split('/').at(-1), r.encodedBodySize]));
    return { question: Math.round(question - start), drawn: Math.round(drawn - start), fonts };
  } finally { await context.close(); }
}

async function typing(page, target) {
  await target.focus();
  await page.evaluate(() => {
    window.paints = [];
    document.addEventListener('beforeinput', () => {
      const start = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => paints.push(performance.now() - start)));
    }, true);
  });
  for (const [i, ch] of [...'Aswin Walker'].entries()) {
    await target.press(ch === ' ' ? 'Space' : ch);
    await page.waitForFunction(n => window.paints.length === n, i + 1);
  }
  const keys = await page.evaluate(() => window.paints.map(Math.round));
  const sorted = keys.toSorted((a, b) => a - b);
  return { keys, mid: (sorted[5] + sorted[6]) / 2 };
}

async function run() {
  const server = serve(process.argv[2] ?? 'dist');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
  try {
    const base = `http://127.0.0.1:${server.address().port}/`;
    for (const scenario of process.argv.slice(3).length ? process.argv.slice(3) : ['resume', 'pdf', 'home', 'portfolio']) {
      for (let run = 1; run <= 3; run++) console.log(JSON.stringify({ scenario, run, ...await measure(browser, base, scenario) }));
    }
  } finally { server.close(); await browser.close(); }
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { serve };
