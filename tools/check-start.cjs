// Run after npm run build with external Playwright on NODE_PATH.
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const html = readFileSync('dist/index.html', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="\.\/(assets\/index-[^"]+\.(js|css))"/g)];
assert.equal(assets.length, 2);

async function check(browser, width, height, missing, failures) {
  let visits = 0, restored = false;
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/') {
      let body = html;
      if (++visits <= failures && !restored) {
        for (const [, file, ext] of assets) {
          if (missing.includes(ext)) body = body.replace(file, 'gone.' + ext);
        }
      }
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(body);
    } else if (assets.some(([, file]) => '/' + file === path)) {
      res.writeHead(200, { 'Content-Type': path.endsWith('js') ? 'text/javascript' : 'text/css' })
        .end(readFileSync('dist' + path));
    } else res.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let page;
  try {
    page = await browser.newPage({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    page.setDefaultTimeout(15000);
    await page.goto('http://127.0.0.1:' + server.address().port + '/?keep=yes#/');
    await page.evaluate(() => localStorage.setItem('draft', 'Aswin'));
    if (failures > 3) {
      const button = page.getByRole('button', { name: 'Try again' });
      await button.waitFor();
      assert.equal(visits, 4);
      assert.equal(await page.locator('#root').innerHTML(), '');
      restored = true;
      await button.press('Enter');
    }
    await page.locator('.hero .primary').waitFor();
    assert.equal(visits, Math.min(failures, 4) + 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('draft')), 'Aswin');
    assert.equal(new URL(page.url()).search, '?keep=yes');
    console.log(browser.browserType().name(), width, missing, visits);
  } finally { server.close(); await page?.close(); }
}

(async () => {
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit']) {
    const browser = await require('playwright')[name].launch(name === 'chromium' ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      for (const [width, height] of [[390,664],[1366,625],[320,568],[1920,950]]) {
        await Promise.all([check(browser, width, height, 'js', 1), check(browser, width, height, 'css', 2),
          check(browser, width, height, 'js css', 10)]);
      }
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
