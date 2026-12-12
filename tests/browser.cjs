require('node:fs').mkdirSync('tests/results', { recursive: true });
const path = require('path'),
  fs = require('fs'),
  assert = require('assert');
const { chromium } = require(
  path.join(
    require('child_process').execSync('npm root -g').toString().trim(),
    '@playwright/cli/node_modules/playwright',
  ),
);
const { pathToFileURL } = require('url');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 930 }, acceptDownloads: true });
    let errors = [];
    page.setDefaultTimeout(4500);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('PAGE ERROR', e.message, e.stack);
    });
    page.on('console', (c) => {
      if (c.type() === 'error') console.log('console', c.text().slice(0, 200));
    });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'panel/index.html')).href);
    const wait = () =>
      page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
    const snap = async (name) => {
      await wait();
      await page.screenshot({ path: 'tests/results/' + name + '.png' });
    };
    await snap('desktop');
    console.log('status:', await page.locator('#metrics').textContent());
    assert.strictEqual(errors.length, 0);
    await page.fill('#opt-hzcd2', '145');
    await wait();
    assert((await page.locator('#metrics').textContent()).includes('424.5'));
    await page.click('#undo');
    await wait();
    assert((await page.locator('#metrics').textContent()).includes('374.5'));
    await page.locator('#progress').evaluate((e) => {
      e.value = 46;
      e.dispatchEvent(new Event('input'));
    });
    await snap('half');
    for (let t = 0; t < 6; t++) {
      await page.selectOption('#opt-slian', String(t));
      await wait();
      await page.click('#closeBox');
      await wait();
      console.log(
        'preview',
        t,
        await page.locator('#metrics').textContent(),
        await page.locator('#play').isDisabled(),
      );
      assert(!(await page.locator('#play').isDisabled()));
      if (t === 0) await snap('airplane');
    }
    await page.selectOption('#opt-slian', '1');
    await page.setInputFiles('#fileInput', {
      name: '对位测试.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="3745" height="3120"><path fill="#ed3052" d="M0 0H1350V3120H0Z"/><path fill="#00ae96" d="M1350 0H3745V3120H1350Z"/></svg>',
      ),
    });
    await page.waitForSelector('#align', { timeout: 3000 });
    await wait();
    for (const id of ['saveSVG', 'saveArt', 'save3D']) {
      await page.click('#export');
      const event = page.waitForEvent('download', { timeout: 4500 });
      await page.click('#' + id);
      const download = await event;
      await download.saveAs('tests/results/' + id + (id === 'saveSVG' ? '.svg' : '.png'));
    }
    await page.click('#restoreArt');
    await page.setViewportSize({ width: 1130, height: 740 });
    await snap('panel');
    await page.setViewportSize({ width: 390, height: 810 });
    await snap('narrow');
    await page.click('nav [data-mode=fold]');
    await page.click('#play');
    await page.waitForTimeout(340);
    assert((await page.inputValue('#progress')) < 70);
    await page.click('#play');
    await page.click('#closeBox');
    await snap('narrow3d');
    await page.setViewportSize({ width: 325, height: 490 });
    await wait();
    console.log(
      'narrow width',
      await page.evaluate(() => [document.body.scrollWidth, document.body.clientWidth]),
    );
    assert(!errors.length);
    console.log('Browser OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

