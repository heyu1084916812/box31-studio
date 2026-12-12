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
    await page.click('#library');
    assert.equal(await page.locator('#category option').count(), 7);
    assert.equal(await page.locator('#templates button').count(), 4);
    await snap('library');
    await page.click('#templates button:has-text("0202")');
    await wait();
    assert.match(await page.innerText('#metrics'), /950 × 360/);
    await page.fill('#opt-overlap', '44');
    await wait();
    assert.match(await page.innerText('#metrics'), /950 × 384/);
    assert.match(await page.innerText('#flat .inspect'), /搭接.*44/);
    await snap('overlap');
    await page.click('#undo');
    await wait();
    assert.equal(await page.inputValue('#opt-overlap'), '20');
    await page.fill('#opt-overlap', '182');
    await wait();
    assert(await page.isDisabled('#export'));
    await page.fill('#opt-overlap', '24');
    await wait();
    assert(!(await page.isDisabled('#export')));
    await page.selectOption('#opt-caseStyle', '3');
    await page.click('#closeBox');
    await snap('wrap');
    await page.click('#library');
    await page.selectOption('#category', '1');
    await page.click('#templates button:has-text("双片")');
    await wait();
    assert.match(await page.innerText('#metrics'), /310 × 200/);
    assert((await page.isVisible('#sealKey')) && (await page.isHidden('#creaseKey')));
    await page.click('#extra summary');
    await page.selectOption('#opt-hang', '1');
    await page.selectOption('#opt-zipper', '1');
    await page.fill('#opt-bagRadius', '5');
    await page.keyboard.press('Enter');
    await snap('pouch');
    await page.selectOption('#opt-pouchStyle', '1');
    await page.click('#closeBox');
    await wait();
    assert.match(await page.innerText('#metrics'), /150 × 400/);
    assert((await page.isVisible('#sealKey')) && (await page.isVisible('#creaseKey')));
    const checks = await page.evaluate(() => {
      const B = Box31;
      let marks = 0;
      for (const [, templates] of B.library)
        for (const [, params] of templates) {
          if (params.slian < 6) continue;
          const m = B.prepare(B.sketch({ ...params, zipper: 1, hang: 1, bagRadius: 4 }), {
            enabled: true,
            sample: true,
          });
          for (const key of [...B.dimensionKeys(params.slian, m.p), ...B.catalogFields(m.p).flat()]) {
            if (!B.inspect(m, key).used) throw Error('missing inspection: ' + key);
            marks++;
          }
          if (!m.pouch) continue;
          const crop = B.cropped(m),
            ctx = crop.getContext('2d');
          function alpha(x, y) {
            return ctx.getImageData((x * crop.width) / m.w, (y * crop.height) / m.h, 1, 1).data[3];
          }
          if (alpha(75, 8) !== 0 || alpha(75, 40) !== 255) throw Error('pouch hole mask');
          if (m.pouch.joined) {
            if (alpha(75, 392) !== 0) throw Error('back hole');
          } else if (alpha(155, 100) !== 0 || alpha(235, 8) !== 0 || alpha(235, 40) !== 255)
            throw Error('pouch film mask');
        }
      return marks;
    });
    console.log('New controls, highlights and film alpha:', checks);
    await page.click('#extra summary');
    await page.setViewportSize({ width: 345, height: 580 });
    await page.click('#library');
    await page.selectOption('#category', '3');
    await snap('library-narrow');
    assert(
      await page.evaluate(() => {
        const d = document.querySelector('#catalog');
        return d.scrollWidth <= d.clientWidth;
      }),
    );
    await page.click('#templates button:has-text("吊口盒")');
    await wait();
    assert(!(await page.isDisabled('#play')));
    await page.setViewportSize({ width: 1500, height: 930 });
    await page.click('#reset');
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
