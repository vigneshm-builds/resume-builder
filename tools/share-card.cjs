// Run with the same external Playwright installation as check-rooms.cjs.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const data = path => readFileSync(path).toString('base64');
(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } });
  await server.listen();
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined, args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.route('**/share-card.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto(server.resolvedUrls.local[0] + 'share-card.html');
    await page.setContent(`<!doctype html><style>
      @font-face{font-family:Onest;src:url(data:font/woff2;base64,${data('node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2')});font-weight:100 900}
      body{background:radial-gradient(ellipse at 60% 22%,#f4f6f7,#d9dcdf);color:#1c232c;font:400 29px/1.4 Onest;margin:0;padding:78px 70px}
      canvas{position:absolute;inset:0;width:100%;height:100%} aside{position:absolute;width:620px;height:620px;right:0;top:5px}
      b{font-size:32px;font-weight:650;letter-spacing:-1px}
      h1{font-size:67px;font-weight:600;letter-spacing:-3px;line-height:1.01;margin:72px 0 30px}
      p{max-width:465px;margin:0;color:#3a424d}
    </style><b>Resume Builder</b><h1>One page.<br>Your own words.</h1>
    <p>Make a resume and a portfolio website for free. No account needed.</p>
    <canvas></canvas><aside></aside>`);
    await page.evaluate(async () => {
      const { createRings } = await import('/src/ui/rings.ts');
      const image = new Image();
      image.src = '/pages/complete.webp';
      await image.decode();
      const paper = document.createElement('canvas');
      paper.width = image.width; paper.height = image.height;
      paper.getContext('2d').drawImage(image, 0, 0);
      createRings({ canvas: document.querySelector('canvas'), stage: document.querySelector('aside'), page: paper, settled: true });
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: 'public/share.png' });
  } finally { await browser.close(); await server.close(); }
})();
