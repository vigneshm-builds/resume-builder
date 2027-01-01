// Run on the production build with external Playwright on NODE_PATH.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { zipSync, strToU8 } = require('fflate');
const { serve } = require('./check-speed.cjs');

const axe = require.resolve('axe-core');
let failures = 0;

async function audit(page, label, copied = false) {
  await page.addScriptTag({ path: axe });
  const results = await page.evaluate(() => window.axe.run({ iframes: false }));
  for (const issue of results.violations) {
    if (!copied && !['serious', 'critical'].includes(issue.impact)) continue;
    if (!copied) failures++;
    console.log(JSON.stringify({ label, copied, impact: issue.impact, rule: issue.id,
      elements: issue.nodes.map(node => ({ target: node.target, reason: node.failureSummary })) }));
  }
}

async function run(page, base, label) {
  const at = selector => page.locator(selector).first();
  const test = name => audit(page, `${label} ${name}`);
  page.setDefaultTimeout(15000);
  await page.goto(base);
  await at('.hero .primary').waitFor();
  await test('Home');

  await page.getByRole('link', { name: 'Templates', exact: true }).first().click();
  await at('.sheets button').waitFor();
  await test('Templates');
  await at('.sheets button').click();
  await at('.stand svg.page').waitFor();
  await test('Template preview');
  await at('.stand .primary').click();
  await at('.course-search').waitFor();
  for (let i = 0; i < 45; i++) {
    const title = await at('.work h1').innerText();
    await test(title);
    if (await at('.finish-options').count()) break;
    if (i === 0) {
      await at('.course-search input').fill('B.Com');
      await at('.turn input[type=radio]').check();
    }
    if (title === 'What is your name?') await at('.turn input').fill('Aswin Walker');
    if (title === 'Your college') await at('.turn input').fill('B.Com');
    if (title === 'Finance') await at('.chips .chip').click();
    if (title === 'Your best project') {
      await at('.tiles .tile').click();
      await at('.turn input').fill('Invoice tracker');
    }
    if (title.includes('reach you')) {
      await at('input[type=tel]').fill('2025550123');
      await at('input[type=email]').fill('aswin@example.org');
    }
    if (title.includes('internship or job')) await at('.turn input[type=radio]').check();
    const old = page.url();
    await at('.foot .primary').click();
    await page.waitForFunction(previous => location.href !== previous, old);
    await page.waitForFunction(previous => document.querySelector('.work h1')?.innerText !== previous, title);
  }
  assert.equal(await at('.finish-options').count(), 1, 'Finish was not reached');
  for (const part of ['template','score','notes','version']) {
    await at(`[aria-controls="finish-${part}"]`).click();
    await test(`Finish – ${part}`);
  }

  await page.goto(base + '#/');
  await at('.hero input[accept*="pdf"]').setInputFiles('tests/files/word-calibri.pdf');
  await at('.file .primary:enabled').waitFor();
  await test('PDF editor');
  const opener = page.getByRole('button', { name: 'Use these words in a new resume' });
  await opener.click();
  await at('dialog.word-review[open]').waitFor();
  await test('Check your words');
  assert(await at('#review-title').evaluate(el => el === document.activeElement));
  await page.keyboard.press('Escape');
  await at('dialog.word-review').waitFor({ state: 'detached' });
  assert(await opener.evaluate(el => el === document.activeElement));

  await page.goto(base + '#/portfolio');
  await at('.worlds').waitFor();
  await test('Portfolios');
  // Audit a copied design separately so its issues remain attributable to that design.
  await page.goto(base + '#/portfolio/look/strata');
  await at('.stand iframe').waitFor();
  await test('Design preview');
  const preview = await at('.stand iframe').elementHandle();
  const frame = await preview.contentFrame();
  if (frame) await audit(frame, `${label} copied design preview`, true);
  await page.getByRole('button', { name: 'Use this design' }).click();
  await at('.studio iframe').waitFor();
  await test('Website editor');
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await test('Website editor – details');

  await page.goto(base + '#/code');
  await at('.code-home .demo').waitFor();
  await test('Code start');
  const zip = zipSync({ 'index.html': strToU8('<!DOCTYPE html><html lang="en"><head><title>Aswin</title></head><body><main><h1>Aswin Walker</h1><p>Welcome to my website.</p></main></body></html>') });
  await at('input[accept*="zip"]').setInputFiles({ name: 'example.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) });
  await at('.codes h1').waitFor({ state: 'attached' });
  await test('Code editor');
  console.log(`${label} completed all screens`);
}

(async () => {
  const server = serve('dist', false);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
  try {
    for (const [width, height] of [[390, 664], [1366, 625]]) {
      const page = await browser.newPage({ viewport: { width, height }, acceptDownloads: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try { await run(page, base, `${width}x${height}`); }
      catch (e) { failures++; console.error(`${width}x${height}`, e); }
      finally { await page.close(); }
    }
  } finally { await browser.close(); server.close(); }
  if (failures) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
