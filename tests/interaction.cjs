const path = require('path'),
  fs = require('fs'),
  assert = require('node:assert/strict');
const { chromium } = require(
  path.join(
    require('child_process').execSync('npm root -g').toString().trim(),
    '@playwright/cli/node_modules/playwright',
  ),
);
const url = require('url').pathToFileURL(path.resolve(process.argv[2] || 'panel/index.html')).href;
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1410, height: 865 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    const wait = () =>
      page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const snap = async (name) => {
      await wait();
      await page.screenshot({ path: 'tests/results/' + name + '.png' });
    };
    const stage = async (t) => {
      await page.locator('#progress').evaluate((el, t) => {
        el.value = t;
        el.dispatchEvent(new Event('input'));
      }, t);
      await wait();
    };
    await page.selectOption('#opt-slian', '2');
    await stage(95);
    await snap('tuck95');
    await page.selectOption('#opt-hegk3', '2');
    await page.click('#seeLock');
    await snap('check-lock');
    assert.equal(await page.inputValue('#progress'), '82');
    await stage(84);
    await page.click('#checkBottom');
    await snap('press84');
    await page.click('summary');
    await page.focus('#opt-ckgd');
    await page.fill('#opt-ckgd', '4');
    await snap('inspectSlot');
    assert((await page.locator('#flat .inspect').innerText()).includes('4 mm'));
    await page.keyboard.press('Enter');
    await wait();
    assert(await page.isHidden('#flat .inspect'));
    await page.selectOption('#angle', 'iso');
    await stage(100);
    await page.focus('#opt-zkkd2');
    await snap('glueFocus');
    await page.selectOption('#angle', 'back');
    await page.mouse.move(1212, 420);
    await page.mouse.down();
    await page.mouse.move(1157, 420, { steps: 5 });
    await page.mouse.up();
    await snap('seam100');
    const imgs = await page.evaluate(() => {
      const B = Box31,
        render = (lock, under, angles) => {
          const m = B.prepare(B.sketch({ slian: 2, hegk3: lock }), { enabled: true, sample: true });
          const c = document.createElement('canvas');
          c.width = 1440;
          c.height = 760;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#f1f3f7';
          ctx.fillRect(0, 0, c.width, c.height);
          for (let j = 0; j < angles.length; j++) {
            const x = (j % 4) * 360,
              y = Math.floor(j / 4) * 380,
              t = angles[j];
            ctx.save();
            ctx.translate(x, y);
            ctx.beginPath();
            ctx.rect(0, 0, 360, 380);
            ctx.clip();
            B.folded(
              ctx,
              m,
              m.atlas,
              360,
              380,
              { yaw: under ? -0.25 : 2, pitch: under ? -1.55 : 0.18 },
              t,
              1.19,
            );
            ctx.font = '17px sans-serif';
            ctx.fillStyle = 'black';
            ctx.fillText(Math.round(t * 100) + '%', 6, 31);
            ctx.restore();
          }
          return c.toDataURL().split(',')[1];
        };
      return [
        render(0, true, [0.52, 0.665, 0.76, 0.82, 0.86, 0.925, 0.955, 1]),
        render(2, false, [0.6, 0.72, 0.78, 0.83, 0.87, 0.92, 0.95, 1]),
        render(0, false, [0.58, 0.72, 0.78, 0.83, 0.87, 0.92, 0.95, 1]),
      ];
    });
    for (let i = 0; i < imgs.length; i++)
      fs.writeFileSync(`tests/results/poses${i}.png`, Buffer.from(imgs[i], 'base64'));
    const count = await page.evaluate(() => {
      let checked = 0;
      for (const p of [
        { slian: 1, hegk: 2 },
        { slian: 2, hegk3: 2 },
        { slian: 2, hegk3: 2, kdhxin: 3, csk: 0 },
        { slian: 1, hegk: 2, schxin: 1, csk: 2 },
      ]) {
        const B = Box31,
          m = B.prepare(B.sketch(p), { enabled: true, sample: true }),
          out = B.cropped(m);
        for (const it of m.slots) {
          let [l, y, r, b] = B.bounds([it]);
          let alpha = out
            .getContext('2d')
            .getImageData((((l + r) / 2) * out.width) / m.w, (((y + b) / 2) * out.height) / m.h, 1, 1)
            .data[3];
          if (alpha) throw Error('opaque slot');
          checked++;
        }
        for (const k of [
          'hzcd2',
          'hzkd2',
          'hzgd2',
          'zzhd2',
          'zkkd2',
          'zkwj2',
          'gsgd',
          'gsbg',
          'ckgd',
          'cskd',
          'csgd',
          'skkd',
          'skgd',
        ]) {
          if (!B.inspect(m, k).used) throw Error('missing mark ' + k);
        }
      }
      return checked;
    });
    assert.equal(count, 6);
    const leaks = await page.evaluate(() => {
      const B = Box31,
        m = B.prepare(B.sketch({ slian: 2, hegk3: 2 }), { enabled: false });
      const ctx = m.atlas.getContext('2d');
      ctx.fillStyle = '#00894a';
      ctx.fillRect(0, 0, m.w, m.h);
      ctx.fillStyle = '#f000e0';
      ctx.fillRect(0, 0, m.xs[0] - 0.2, m.h);
      const c = document.createElement('canvas');
      c.width = c.height = 540;
      const out = c.getContext('2d');
      let leak = 0;
      for (const yaw of [-Math.PI / 2, -1, -2.2]) {
        out.clearRect(0, 0, 540, 540);
        B.folded(out, m, m.atlas, 540, 540, { yaw: yaw - 0.57, pitch: -0.4 }, 1, 1.1);
        const data = out.getImageData(0, 0, 540, 540).data;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] > 100 && data[i + 1] < 50 && data[i + 2] > 95 && data[i + 3] > 220) leak++;
      }
      return leak;
    });
    assert.equal(leaks, 0, 'magenta glue visible over the side art');
    await page.setViewportSize({ width: 320, height: 500 });
    await snap('narrowBottom');
    assert(!errors.length, errors.join(','));
    console.log('Slot alpha, highlights, folding views OK');
    const host = await browser.newPage({ viewport: { width: 1100, height: 755 } });
    host.on('pageerror', (e) => errors.push(e.message));
    await host.addInitScript(() => {
      window.calls = [];
      window.__adobe_cep__ = {
        evalScript(src, cb) {
          window.calls.push(src);
          setTimeout(() => cb(src.includes('unlink') ? 'OK:' : 'OK:C:\\Temp\\box31_123_456.png'), 15);
        },
      };
      window.cep = {
        fs: {
          readFile() {
            let c = document.createElement('canvas');
            c.width = 10;
            c.height = 8;
            return { err: 0, data: c.toDataURL().split(',')[1] };
          },
          deleteFile() {},
        },
      };
    });
    await host.goto(url);
    await host.check('#live');
    await host.waitForSelector('#syncState[data-live="true"]', { timeout: 2000 });
    await host.fill('#opt-scale', '125');
    await host.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('focus'));
    });
    await host.waitForTimeout(510);
    assert.equal(await host.inputValue('#opt-scale'), '125');
    const calls = await host.evaluate(() => window.calls);
    assert.equal(calls.length, 2);
    assert(calls[0].includes('bind') && calls[1].includes('refresh'));
    await host.screenshot({ path: 'tests/results/linked.png' });
    await host.fill('#opt-hzcd2', '135');
    assert(!(await host.isChecked('#live')));
    assert(!errors.length, errors.join(','));
    console.log('CEP UI: bind, refresh, preserve alignment, detach OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
