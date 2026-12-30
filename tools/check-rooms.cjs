// Run with a local server and an external Playwright installation.
// NODE_PATH should include Playwright's node_modules. Arguments: URL, width, height, first index, end index.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { zipSync, strToU8 } = require('fflate');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const [url = 'http://localhost:5173/', w = '390', h = '664', first = '0', end = '30'] = process.argv.slice(2);

async function seed(page) {
  await page.goto(url);
  await page.locator('.hero .primary').click();
  await page.locator('.course-search').waitFor();
  const resume = new URL(page.url()).hash.split('/').slice(0, 3).join('/');
  await page.locator('.bar a').click();
  const doc = await PDFDocument.create(), sheet = doc.addPage();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  sheet.drawText('Aswin Kumar', { x: 50, y: 780, font: bold, size: 18 });
  sheet.drawText('aswin@example.com', { x: 50, y: 755, size: 11 });
  sheet.drawText('PROJECTS', { x: 50, y: 725, font: bold, size: 13 });
  sheet.drawText('Library catalogue', { x: 50, y: 700, size: 11 });
  sheet.drawText('Built a search tool for students.', { x: 50, y: 675, size: 11 });
  sheet.drawText('SKILLS', { x: 50, y: 630, font: bold, size: 13 });
  sheet.drawText('Java, HTML, CSS', { x: 50, y: 605, size: 11 });
  await page.locator('.hero input[accept*="pdf"]').setInputFiles({
    name: 'Aswin.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()),
  });
  await page.locator('.file .primary:enabled,.upload-error:not(:empty),.lost h1').first().waitFor();
  if (!await page.locator('.file').count()) throw Error(await page.locator('body').innerText());
  const file = new URL(page.url()).hash;
  await page.evaluate(() => { location.hash = '#/portfolio/look/vcard'; });
  await page.locator('.stand-bar .primary').click();
  await page.locator('.studio iframe').waitFor();
  const site = new URL(page.url()).hash;
  return [
    ['home', '#/', '.hero .saved li:nth-child(3)'],
    ['templates', '#/templates', '.sheets img.page'],
    ['portfolios', '#/portfolio', '.worlds'],
    ['code', '#/code', '.demo'],
    ['licences', '#/licences', '.licences pre'],
    ['pdf', file, '.file .primary:enabled'],
    ['website', site, '.studio iframe'],
    ['project', '#/code', '.codes .part'],
    ['template-preview', '#/templates/jake', '.stand svg.page'],
    ['design-preview', '#/portfolio/look/vcard', '.stand iframe'],
    ...Array.from({ length: 8 }, (_, i) => ['step-' + (i + 1), resume + '/' + (i + 1), '.work h1']),
  ];
}

async function capture(page, [name, hash, ready], fresh) {
  if (fresh) {
    await page.goto('about:blank');
    await page.goto(url + hash);
  } else await page.evaluate(to => { location.hash = to; }, hash);
  if (name === 'project') {
    await page.locator('input[accept*="zip"]').setInputFiles({
      name: 'sample.zip', mimeType: 'application/zip',
      buffer: Buffer.from(zipSync({ 'index.html': strToU8('<html><body><h1>Aswin</h1></body></html>') })),
    });
  }
  await page.locator(ready).first().waitFor({ state: 'attached' });
  if (name === 'project') await page.getByText(/These follow your page/).waitFor();
  if (name === 'step-1') await page.getByLabel('Find your course').fill('no-such-course');
  if (name === 'step-5') await page.getByText('Not yet', { exact: true }).click();
  await page.mouse.move(1, 1);
  await page.locator('.page-wait:visible, .live-wait:visible, .bar-saved:text("Saving")').first().waitFor({ state: 'hidden' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, img => img.hasAttribute('src') && img.getBoundingClientRect().top < innerHeight ? img.decode() : null));
  });
  await page.waitForFunction(() => [...document.images].every(img => img.getBoundingClientRect().top >= innerHeight || (img.complete && img.naturalWidth > 0)));
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
  return page.screenshot({ animations: 'disabled' });
}

// Exercise controls after comparing both pictures, so interaction cannot hide a visual change.
async function interact(page, name) {
  const at = selector => page.locator(selector).first();
  const phone = +w < 1024;
  const inView = async selector => {
    const box = await at(selector).boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= +h, selector);
  };
  if (name === 'home') {
    assert.equal(await page.locator('.hero .saved li').count(), 3);
    if (+h <= 664) assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight * 4.5));
  }
  if (name === 'templates' || name === 'portfolios') {
    const items = page.locator(name === 'templates' ? '.sheets button' : '.worlds label');
    assert.equal(await items.count(), 8);
    await page.getByRole('button', { name: /Show all [0-9]+/ }).click();
    const total = await items.count();
    assert(total > 8);
    await at('.rack-end a').scrollIntoViewIfNeeded();
    const position = () => page.evaluate(() => Math.max(scrollY, document.querySelector('.rack').scrollTop));
    const before = await position();
    await at('.rack-end a').click();
    await at('.licences').waitFor();
    await page.goBack();
    await items.last().waitFor();
    assert.equal(await items.count(), total);
    await page.waitForFunction(y => Math.abs(Math.max(scrollY, document.querySelector('.rack').scrollTop) - y) < 2, before);
    if (phone && name === 'templates') {
      await items.last().focus();
      await page.keyboard.press('Enter');
      await at('dialog.stand').waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement?.matches('.sheets button'));
    }
  }
  if (name === 'step-1') {
    await inView('.foot .primary');
    await page.getByLabel('Find your course').fill('');
    const buttons = page.locator('.finish-part button');
    assert.equal(await page.locator('.finish-part [aria-expanded=true]').count(), 0);
    await buttons.nth(1).click();
    await buttons.first().click();
    assert.equal(await page.locator('.finish-part [aria-expanded=true]').count(), 1);
    await at('.choice input').focus();
    await page.keyboard.press('Space');
    await at('.course-search b').waitFor();
    assert(await at('.choice input').evaluate(e => e === document.activeElement));
  }
  if (name === 'step-6') {
    await inView('.foot .primary');
    await at('.tiles button:last-child').scrollIntoViewIfNeeded();
    await inView('.foot .primary');
  }
  if (name === 'website' && phone) await inView('.panel section .field:nth-child(2) input');
  if (name === 'code' && +w === 1366) assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), +h);
  if (name === 'licences') {
    await at('.licences input').fill('Oscar Hernandez');
    await page.getByText('Dark Minimal', { exact: true }).click();
    assert.match(await at('.licences details[open] pre').innerText(), /Copyright \(c\) 2025 Oscar Hernandez/);
  }
  if (name === 'pdf') {
    assert.equal(await page.getByRole('button', { name: 'Download PDF' }).count(), 1);
    const first = at('.file textarea');
    const scoreButton = at('[data-pdf-part=score] h2 button');
    const scoreY = () => scoreButton.evaluate(e => e.getBoundingClientRect().top + scrollY);
    const before = await scoreY();
    await first.fill('Aswin Walker');
    await at('.file .bar .primary:enabled').waitFor();
    assert.equal(await scoreY(), before, 'A font warning must not move the score button');
    await at('[data-pdf-part=score] button').click();
    await at('.rb-score textarea').fill('Library project');
    await at('[data-pdf-part] button').click();
    assert.equal(await first.inputValue(), 'Aswin Walker');
    await inView('.file .bar .primary');
    if (phone) await at('.file .see').click();
    await page.locator((phone ? 'dialog[open]' : '.desk') + ' .spot').last().click();
    await page.waitForFunction(() => document.activeElement?.matches('.pdf-lines textarea'));
    assert.match(await page.evaluate(() => document.activeElement.value), /Java/);
    await at('[data-pdf-part=score] button').click();
    assert.equal(await at('.rb-score textarea').inputValue(), 'Library project');
  }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined, args: ['--disable-gpu', '--disable-partial-raster'] });
  try {
    const page = await browser.newPage({ viewport: { width: +w, height: +h }, reducedMotion: 'reduce', deviceScaleFactor: 2 });
    page.setDefaultTimeout(8000);
    const screens = await seed(page);
    for (const screen of screens.slice(+first, +end)) {
      const [name, hash] = screen;
      const before = await capture(page, screen, true);
      // Load each lazy stylesheet in the same document. Return via a new hash entry.
      for (const [, to, selector] of screens.slice(0, 7)) {
        if (to === hash) continue;
        await page.evaluate(next => { location.hash = next; }, to);
        await page.locator(selector).first().waitFor({ state: 'attached' });
      }
      const after = await capture(page, screen, false);
      if (before.equals(after)) console.log(w, name, 'identical');
      else {
        process.exitCode = 1;
        for (const [suffix, bytes] of [['before', before], ['after', after]]) {
          const file = join(tmpdir(), 'room-' + w + '-' + name + '-' + suffix + '.png');
          writeFileSync(file, bytes);
          console.error(file);
        }
      }
      await interact(page, name);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
