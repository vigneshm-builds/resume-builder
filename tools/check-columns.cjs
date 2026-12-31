// Run after building, with external Playwright on NODE_PATH and Node's TypeScript stripping enabled.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { chromium } = require('playwright');
const { serve } = require('./check-speed.cjs');

(async () => {
  const { layouts, fixture, jobs, projects, schools } = await import('../tests/two-column-fixtures.ts');
  const server = serve('dist', false);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
  try {
    await mkdir('.cache/screens', { recursive: true });
    for (const option of layouts) {
      const page = await browser.newPage({ viewport: { width: 390, height: 664 }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
      try {
        await page.goto(url);
        const bytes = Buffer.from(await fixture(option));
        await page.locator('.hero input[accept*="pdf"]').setInputFiles({ name: 'Example student.pdf', mimeType: 'application/pdf', buffer: bytes });
        await page.getByRole('button', { name: 'Use these words in a new resume' }).click();
        const review = page.getByRole('dialog', { name: 'Check your words' });
        await review.waitFor();
        const checks = review.locator('select').filter({ has: page.locator('option:checked[value="check"]') });
        if (option.pages) {
          assert.equal(await checks.count(), 2);
          while (await checks.count()) await checks.first().selectOption('omit');
        } else assert.equal(await checks.count(), 0, option.name);
        if (option.header) await page.screenshot({ path: '.cache/screens/columns-review.png' });
        await review.getByRole('button', { name: 'Save and start questions' }).click();
        await page.locator('.work h1').waitFor();
        const [, , id] = new URL(page.url()).hash.split('/');
        const read = () => page.evaluate(id => JSON.parse(localStorage.getItem('resume:' + id)), id);
        assert.equal((await read()).basics.name, 'Aswin Walker');
        await page.reload();
        await page.locator('.work h1').waitFor();
        const resume = await read();
        assert.deepEqual(resume.experience.map(({ title, start, end, bullets }) => ({ title, start, end, bullets })), jobs.map(({ title, start, end, bullets }) => ({ title, start, end, bullets })));
        assert.deepEqual(resume.projects.map(p => p.title), projects.map(p => p.title));
        assert.deepEqual(resume.education.map(e => e.bullets), schools.map(e => e.bullets));
        console.log(`${option.name} passed upload, review, save and reload`);
      } finally { await page.close(); }
    }
  } finally { server.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
