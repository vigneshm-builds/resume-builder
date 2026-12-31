// External Playwright only. Pass the local built URL, engine, width and height.
const assert = require('node:assert/strict');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const [url, engine = 'chromium', w = '390', h = '664', part = 'all'] = process.argv.slice(2);

async function audit(page, label) {
  const issues = await page.evaluate(() => {
    const visible = el => !el.closest('[aria-hidden="true"]') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible';
    const controls = [...document.querySelectorAll('button, a[href], input, select, textarea, iframe, summary')].filter(visible);
    const missing = controls.filter(el => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') ||
      el.title || el.textContent?.trim() || el.labels?.[0]?.textContent.trim() || el.querySelector('img[alt]')));
    const broken = [...document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls]')].filter(visible)
      .filter(el => ['aria-labelledby','aria-describedby','aria-controls'].some(a =>
        el.getAttribute(a)?.split(/\s+/).some(id => !document.getElementById(id))));
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map(el => +el.tagName[1]);
    const small = controls.filter(el => {
      const box = (el.labels?.[0] ?? el).getBoundingClientRect();
      return box.height < 24 || box.width < 24;
    }).map(el => el.tagName + '.' + el.className);
    return { missing: missing.map(el => el.outerHTML.slice(0, 100)), broken: broken.map(el => el.outerHTML.slice(0, 100)),
      headings: headings.filter((n,i) => n > (headings[i-1] || 0) + 1), small: [...new Set(small)],
      overflow: document.documentElement.scrollWidth > innerWidth };
  });
  if (Object.values(issues).some(x => x === true || x.length)) console.log(label, JSON.stringify(issues));
  assert.deepEqual(issues.missing, [], label);
  assert.deepEqual(issues.broken, [], label);
  assert.deepEqual(issues.headings, [], label);
  assert.equal(issues.overflow, false, label);
  assert.deepEqual(issues.small, [], label);
}

async function run(page) {
  page.setDefaultTimeout(12000);
  const key = k => page.keyboard.press(k);
  const at = s => page.locator(s).first();
  const button = name => page.getByRole('button', { name, exact: true }).first();
  async function reach(target, reverse = false) {
    await target.waitFor({state:'attached'});
    for (let i = 0; i < 130; i++) {
      if (await target.evaluate(el => el === document.activeElement)) return;
      await key(reverse ? 'Shift+Tab' : 'Tab');
    }
    throw Error('Unreachable by keyboard: ' + target + ' on ' + page.url());
  }
  async function activate(target, reverse) {
    await reach(target, reverse);
    await key('Enter');
  }
  async function type(target, text) {
    await reach(target);
    await key('Control+a');
    await page.keyboard.type(text);
  }
  const download = async (target, reverse = false) => {
    await reach(target, reverse);
    const [file] = await Promise.all([page.waitForEvent('download'), key('Enter')]);
    assert.equal(await file.failure(), null);
    console.log('download', file.suggestedFilename().split('.').pop());
  };
  await page.goto(url);
  await at('.hero .primary').waitFor();
  await audit(page, 'home');
  if (part !== 'file') {
    await activate(at('.hero .primary'));
    await at('.course-search').waitFor();
    for (let i = 0; i < 40; i++) {
      const title = await at('.work h1').innerText();
      console.log(i, title, await page.evaluate(() => document.activeElement.tagName));
      await audit(page, title);
      if (await at('.finish-options').count()) break;
      if (i === 0) {
        await type(at('.course-search input'), 'B.Com');
        await reach(at('.turn input[type=radio]'));
        await key('Space');
      }
      if (title === 'What is your name?') await type(at('.turn input'), 'Aswin');
      if (title === 'Your college') await type(at('.turn input'), 'B.Com');
      if (title === 'Finance') await activate(at('.chips .chip'));
      if (title === 'Your best project') {
        await activate(at('.tiles .tile'));
        await at('.turn input').waitFor();
        await type(at('.turn input'), 'Invoice tracker');
      }
      if (title.includes('reach you')) {
        await type(at('input[type=tel]'), '0000000000');
        await type(at('input[type=email]'), 'aswin@example.org');
      }
      if (title.includes('internship or job')) {
        await reach(at('.turn input[type=radio]'));
        await key('ArrowRight');
      }
      const old = page.url();
      await activate(at('.foot .primary'));
      await page.waitForFunction(prev => location.href !== prev, old);
      await page.waitForFunction(prev => document.querySelector('.work h1')?.innerText !== prev, title);
    }
    await activate(at('[aria-controls=finish-score]'));
    await type(at('.rb-score textarea'), 'Tally, prepare invoices, Excel');
    await activate(button('Check job match'));
    await page.locator('.rb-score__status').filter({hasText:/found/}).waitFor();
    await audit(page, 'match');
    await activate(at('.rb-score__keywords summary'));
    await activate(at('.rb-score__keywords details[open] button:last-child'));
    await page.waitForFunction(() => document.activeElement?.matches('.rb-score__keywords summary, .rb-score__keywords > button'));
    await activate(at('[aria-controls=finish-version]'));
    await type(at('#finish-version input'), 'Accounts');
    await type(at('#finish-version textarea'), 'Prepare invoices');
    const old = page.url();
    await activate(button('Save job version'));
    await page.waitForFunction(prev => location.href !== prev, old);
    await at('.finish-options').waitFor();
    await audit(page, 'version');
    await download(at('.foot .primary'));
  }
  if (part === 'resume') return;
  // A file-only run is already on Home. Don't start another navigation during keyboard input.
  if (part !== 'file') await page.goto(url + '#/');
  const doc = await PDFDocument.create(), sheet = doc.addPage();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const [i,text] of ['Aswin Kumar','aswin@example.org','PROJECTS','Library catalogue','Built a search tool for students.','SKILLS','Java, HTML, CSS'].entries()) {
    sheet.drawText(text, { x:50, y:780-i*28, size:i===0?18:11, font:[0,2,5].includes(i)?bold:undefined });
  }
  await reach(button('Upload a PDF'));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), key('Enter')]);
  await chooser.setFiles({name:'example.pdf', mimeType:'application/pdf', buffer:Buffer.from(await doc.save())});
  await at('.file .primary:enabled').waitFor();
  await audit(page, 'file');
  await type(at('.pdf-lines textarea'), 'Aswin Walker');
  // Both download toolbars precede the edited field. Shift+Tab reaches them without leaving the page.
  await download(at('.file .bar .primary:enabled'), engine === 'firefox');
  await page.bringToFront();
  await activate(at('.pdf-site a'));
  await at('.worlds').waitFor();
  await audit(page, 'portfolio');
  await reach(at('.worlds input:checked'));
  await key('Space');
  if (+w < 1024) await at('dialog.stand[open]').waitFor();
  await activate(at('.stand-bar .primary:enabled'));
  await page.getByRole('heading', { name: 'Which job do you want?' }).waitFor();
  await activate(button('Skip'));
  await at('.studio iframe').waitFor();
  await audit(page, 'studio');
  await activate(button('Details'));
  await type(at('.studio .panel input:not([type=hidden]):not([type=file])'), 'Aswin');
  await download(button('Download website'), engine === 'firefox');
}

(async () => {
  const browser = await require('playwright')[engine].launch(engine === 'chromium' ? { channel: process.env.CHROME_CHANNEL } : {});
  try {
    const page = await browser.newPage({ viewport: { width:+w, height:+h }, reducedMotion:'reduce' });
    await run(page);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
