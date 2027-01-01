// Run on the built app with external Playwright on NODE_PATH.
const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { chromium } = require('playwright');
const { serve } = require('./check-speed.cjs');

async function local(root) {
  const server = serve(root, false);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

const mobile = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, acceptDownloads: true, reducedMotion: 'reduce' };
const pageText = page => page.locator('.editor svg.page').first();
const fontRetry = page => page.locator('.finish-actions').getByRole('button', { name: 'Try again' });
const exportButton = page => page.getByRole('button', { name: 'Download PDF', exact: true });
const expectText = (page, name) => page.waitForFunction(text => document.querySelector('.editor svg.page')?.textContent.toLowerCase().includes(text.toLowerCase()), name);
async function download(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), exportButton(page).click()]);
  assert.equal(await file.failure(), null);
  return readFile(await file.path());
}
async function nameStep(page) {
  await page.locator('.hero .primary').first().click();
  await page.locator('.work h1').waitFor();
  const route = new URL(page.url()).hash.replace(/\/1$/, '');
  await page.getByRole('link', { name: 'Contact' }).click();
  await page.getByRole('heading', { name: 'What is your name?' }).waitFor();
  return route;
}
async function pdfText(bytes) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 }), doc = await task.promise;
  try { return (await (await doc.getPage(1)).getTextContent({ disableNormalization: true })).items.map(i => i.str).join(''); }
  finally { await task.destroy(); }
}

async function failingFallback(browser, url) {
  const page = await browser.newPage({ ...mobile, serviceWorkers: 'block' });
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  try {
    await page.goto(url);
    await nameStep(page);
    const field = page.locator('.work input').first();
    await field.fill('Aswin');
    await expectText(page, 'Aswin');
    assert(requests.some(url => /cmu-.*-latin\.woff2/.test(url)));
    assert(!requests.some(url => /tinos-|fontkit/i.test(url)));
    await page.route('**/fonts/tinos-*.woff2', route => route.abort());
    await field.fill('Aswin ₹');
    await page.getByRole('link', { name: 'Finish' }).click();
    await fontRetry(page).waitFor();
    assert.equal(await exportButton(page).isDisabled(), true);
    assert.match(await pageText(page).textContent(), /Aswin/i);
    assert.doesNotMatch(await pageText(page).textContent(), /₹/);
    assert.equal(await page.getByText('These characters cannot be printed', { exact: false }).count(), 0);
    await page.unroute('**/fonts/tinos-*.woff2');
    await fontRetry(page).click();
    await expectText(page, '₹');
    assert.match(await pdfText(await download(page)), /Aswin\s?₹/i);
    await page.screenshot({ path: '.cache/screens/fonts-finish.png' });
    console.log('The last good page stayed visible, a failed fallback blocked Download, and retry printed ₹.');
  } finally { await page.close(); }
}

async function offlineFirstVisit(browser, url) {
  const context = await browser.newContext(mobile), page = await context.newPage();
  try {
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    const route = await nameStep(page);
    const field = page.locator('.work input').first();
    for (const name of ['Aswin ₹', 'Vignesh ₹', 'Aswin André ₹']) {
      await field.fill(name);
      await expectText(page, name);
      await page.getByRole('link', { name: 'Finish' }).click();
      assert.match(await pdfText(await download(page)), new RegExp(name, 'i'));
      await page.reload();
      await expectText(page, name);
      await page.evaluate(hash => { location.hash = hash + '/2/name'; }, route);
      await field.waitFor();
      assert.equal(await field.inputValue(), name);
    }
    console.log('Three offline edits, downloads and reloads with ₹ passed after one Home visit.');
  } finally { await context.close(); }
}

async function updateFromBaseline(browser, baseline, current) {
  let build = baseline.server;
  const proxy = createServer((req, res) => build.emit('request', req, res));
  await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve));
  const context = await browser.newContext(mobile);
  try {
    const page = await context.newPage(), url = `http://127.0.0.1:${proxy.address().port}/`;
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const oldPage = await page.locator('script[type="module"][src]').getAttribute('src');
    const route = await nameStep(page);
    await page.getByLabel('Full name').fill('Aswin André ₹');
    await page.getByRole('link', { name: 'All resumes' }).click();
    await page.getByRole('link', { name: /^Aswin André/ }).waitFor();
    build = current.server;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.getByRole('button', { name: 'Save and update' }).click();
    await page.waitForFunction(old => document.querySelector('script[type="module"][src]')?.getAttribute('src') !== old, oldPage);
    await page.evaluate(hash => { location.hash = hash + '/2/name'; }, route);
    assert.equal(await page.getByLabel('Full name').inputValue(), 'Aswin André ₹');
    await expectText(page, 'Aswin André ₹');
    console.log('The baseline service worker updated on Home and kept the previously saved resume.');
  } finally { await context.close(); proxy.close(); }
}

async function comparablePdf(browser, url, template, name) {
  const page = await browser.newPage({ ...mobile, serviceWorkers: 'block' });
  try {
    await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
    await page.addInitScript(({ template, name }) => {
      localStorage.setItem('resume:fontproof', JSON.stringify({ id: 'fontproof', template, updatedAt: 1, basics: { name },
        achievements: ['Measured café costs at ₹4,000', 'Built a library tool with 24 filters'],
        education: [{ id: 'example', school: 'Example College', degree: 'B.E. Engineering', score: '8.1', start: '2021', end: '2025' }] }));
    }, { template, name });
    await page.goto(url + '#/edit/fontproof/8');
    await pageText(page).waitFor({ state: 'attached' });
    return await download(page);
  } finally { await page.close(); }
}

async function editsToUploadedPdf(browser, url) {
  const page = await browser.newPage({ ...mobile, serviceWorkers: 'block' });
  try {
    for (const name of ['Aswin Walker', 'Vignesh Walker', 'Aswin Reader']) {
      await page.goto(url + '#/');
      await page.locator('.hero input[accept*="pdf"]').setInputFiles('tests/files/word-calibri.pdf');
      const field = page.locator('.pdf-lines textarea').first();
      await field.fill(name);
      const button = page.locator('.file .bar .primary').first();
      const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
      assert.equal(await file.failure(), null);
      assert.match(await pdfText(await readFile(await file.path())), new RegExp(name, 'i'));
      await page.reload();
      await field.waitFor();
      assert.equal(await field.inputValue(), name);
    }
    console.log('Three uploads, edits, PDF downloads and reloads passed.');
  } finally { await page.close(); }
}

(async () => {
  await mkdir('.cache/screens', { recursive: true });
  const current = await local('dist'), baseline = process.argv[2] && await local(process.argv[2]);
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
  try {
    await failingFallback(browser, current.url);
    await offlineFirstVisit(browser, current.url);
    await editsToUploadedPdf(browser, current.url);
    if (baseline) {
      await updateFromBaseline(browser, baseline, current);
      for (const [template, name] of [['classic', 'Aswin André Ωλένα Ирина'], ['modern', 'Vignesh'], ['jake', 'Aswin']]) {
        const before = await comparablePdf(browser, baseline.url, template, name);
        const after = await comparablePdf(browser, current.url, template, name);
        assert(before.equals(after), `${template} PDF bytes changed`);
      }
      console.log('Three downloaded PDFs, including the multilingual default, matched the baseline byte for byte.');
    }
  } finally { await browser.close(); current.server.close(); baseline?.server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
