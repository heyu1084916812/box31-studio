require('node:fs').mkdirSync('tests/results', { recursive: true });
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
    const choose = async (t, j = 0) => {
      await page.click('#library');
      await page.selectOption('#category', String(t));
      await page.click(`#templates [data-style="${t}-${j}"]`);
      await wait();
      assert.equal(await page.locator('#opt-slian,#opt-hegk,#opt-caseStyle,#opt-kitStyle').count(), 0);
      assert.equal(await page.locator('#dieIcon svg').count(), 1);
    };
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
    await wait();
    // Hit the first full-width face at the baseline of the bottom dimension chain.
    const measure=await page.evaluate(()=>{
      const rect=document.querySelector('#plan').getBoundingClientRect();
      const m=Box31.sketch({slian:1});
      const pad=Math.min(51,Math.max(44,rect.width*.084));
      const s=Math.min((rect.width-2*pad)/m.w,(rect.height-2*pad)/m.h);
      const {at}=Box31.dimensions(m,0,96/72/s).labels.find(l=>l.key==='hzcd2');
      return {x:rect.x+(rect.width-m.w*s)/2+at[0]*s,y:rect.y+(rect.height-m.h*s)/2+at[1]*s,s};
    });
    await page.mouse.click(measure.x,measure.y);
    await wait();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-hzcd2');
    assert.match(await page.innerText('#flat .inspect'),/120 mm/);
    await page.mouse.down();
    await page.mouse.move(measure.x+measure.s*10,measure.y,{steps:4});
    await page.mouse.up();
    await wait();
    assert.equal(await page.inputValue('#opt-hzcd2'),'130');
    assert.match(await page.innerText('#sheetMeta'),/130 × 60 × 160/);
    await page.fill('#opt-hzcd2','120');
    await page.keyboard.press('Enter');
    await wait();
    await page.locator('#sheetNotes button').filter({hasText:'防尘翼高'}).click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-zsjg');
    await page.click('#extra summary');
    await choose(2);
    assert.equal(await page.locator('#structure select').count(), 1);
    await stage(95);
    await snap('tuck95');
    await choose(2, 2);
    await page.click('#seeLock');
    await snap('check-lock');
    assert.match(await page.innerText('#flat .inspect'), /插孔样式/);
    assert.equal(await page.inputValue('#progress'), '82');
    assert.equal(await page.innerText('#foldPhase'), '大盖就位');
    await stage(84);
    assert.equal(await page.innerText('#foldPhase'), '锁舌对孔');
    await stage(98);
    assert.equal(await page.innerText('#foldPhase'), '锁舌回弹');
    await stage(100);
    assert.equal(await page.innerText('#foldPhase'), '插扣就位');
    await stage(84);
    await page.click('#checkBottom');
    await snap('press84');
    assert(await page.isHidden('#foldPhase'));
    assert.equal(await page.innerText('#checkBottom'), '下压穿舌');
    await page.click('#extra summary');
    assert(await page.isVisible('#opt-ygbr'));
    await page.fill('#opt-hzcd2','75');
    await page.fill('#opt-hzkd2','60');
    assert.match(await page.innerText('#wingNote'),/已避让/);
    await page.focus('#opt-zsjg');
    await page.locator('#dust').scrollIntoViewIfNeeded();
    await snap('dust-notched');
    assert(await page.locator('#dustHeight').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(await page.locator('#dims').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
    await page.fill('#opt-zsjg','-5');
    assert.match(await page.innerText('#wingNote'),/未伸入/);
    await page.fill('#opt-hzkd2','70');
    assert.equal(await page.inputValue('#opt-zsjg'),'-5');
    assert.match(await page.innerText('#dustHeight'),/30 mm/);
    assert.equal(await page.inputValue('#opt-zkkd2'),'17.5');
    await page.click('#fitSize');
    assert.equal(await page.inputValue('#opt-zsjg'),'0');
    await page.uncheck('#autoSize');
    await page.fill('#opt-hzkd2','80');
    assert.equal(await page.inputValue('#opt-zkkd2'),'17.5');
    await page.click('#reset');
    await wait();
    assert(await page.isChecked('#autoSize'));
    // A single part is visible by default. Switching to the full list
    // or going directly to a hidden measurement must not recreate fields.
    const part=name=>page.locator('#paramParts button[data-part="'+name+'"]');
    assert.equal(await part('防尘翼').getAttribute('aria-pressed'),'true');
    assert(await page.isHidden('#opt-ckgd'));
    const total=await page.locator('#extra label').count();
    assert(total>16 && await page.locator('#extra label:visible').count()<=8);
    await part('').click();
    assert.equal(await page.locator('#extra label:visible').count(),total);
    await part('插锁').click();
    assert(await page.isHidden('#opt-zsjg'));
    await page.locator('#sheetNotes button').filter({hasText:'防尘翼高'}).click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-zsjg');
    assert.equal(await part('防尘翼').getAttribute('aria-pressed'),'true');
    await page.click('#findParam');
    await page.fill('#paramQuery','插锁');
    assert.doesNotMatch(await page.innerText('#paramMatches [aria-selected=true]'),/防尘翼/);
    await page.selectOption('#paramScope','插锁');
    assert.equal(await page.locator('#paramMatches [role=option]').count(),7);
    assert.doesNotMatch(await page.innerText('#paramMatches'),/插锁避让/);
    await page.fill('#paramQuery','插孔 高度');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-ckgd');
    assert.equal(await part('插锁').getAttribute('aria-pressed'),'true');
    await page.fill('#opt-ckgd', '4');
    await snap('inspectSlot');
    assert.match(await page.locator('#flat .inspect').innerText(),/插锁 › 插孔高度 · 4 mm/);
    await page.keyboard.press('Enter');
    await wait();
    assert(await page.isHidden('#flat .inspect'));
    await page.click('#findParam');
    assert.equal(await page.inputValue('#paramScope'),'插锁');
    assert.equal(await page.inputValue('#paramQuery'),'插孔 高度');
    const chosenRow=page.locator('#paramMatches [aria-selected=true]');
    assert.match(await chosenRow.innerText(),/插孔高度.*手动.*4 mm/s);
    await page.keyboard.insertText('高度');
    assert.equal(await page.inputValue('#paramQuery'),'高度','the previous keywords should be selected');
    await page.locator('#paramMatches [role=option]').filter({hasText:'插孔高度'}).click();
    await page.click('#findParam');
    assert.match(await chosenRow.innerText(),/插孔高度/);
    await page.keyboard.press('ArrowUp');
    assert.match(await chosenRow.innerText(),/插舌高度/);
    await page.click('#clearParamQuery');
    assert.equal(await page.inputValue('#paramQuery'),'');
    assert.equal(await page.inputValue('#paramScope'),'');
    await page.keyboard.press('Escape');
    await part('防尘翼').click();
    assert.equal(await page.locator('#paramParts .manual').innerText(),'插锁');
    await page.click('#manualToggle');
    assert.equal(await page.innerText('#manualRows [data-restore="ckgd"]'),'3 mm');
    await page.locator('#manualRows button').filter({hasText:'插孔高度'}).click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-ckgd');
    assert.equal(await part('插锁').getAttribute('aria-pressed'),'true');
    await page.click('#paramBack');
    assert.equal(await part('防尘翼').getAttribute('aria-pressed'),'true');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'manualEdit-ckgd');
    await page.click('#manualToggle');
    await page.click('#findParam');
    await page.selectOption('#paramScope','manual');
    await page.fill('#paramQuery','手动');
    const manual=page.locator('#paramMatches [role=option]').filter({hasText:'插孔高度'});
    assert.match(await manual.innerText(),/4 mm/);
    await manual.click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-ckgd');
    await page.click('#undo');
    assert.equal(await page.locator('#paramParts .manual').count(),0);
    await page.click('#findParam');
    assert.equal(await page.locator('#paramScope option[value="manual"]').count(),0);
    assert.equal(await page.inputValue('#paramScope'),'');
    assert.equal(await page.inputValue('#paramQuery'),'');
    await page.keyboard.press('Escape');
    await page.click('#redo');
    assert.equal(await page.inputValue('#opt-ckgd'),'4');
    assert(await page.isVisible('#opt-ckgd'));
    await page.selectOption('#angle', 'iso');
    await stage(100);
    await page.click('#basicGroup summary');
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
        render = (lock, under, angles, custom) => {
          const m = B.prepare(B.sketch(typeof lock === 'object' ? lock :
            custom ? { slian: 0 } : { slian: 2, hegk3: lock }), {
            enabled: true,
            sample: true,
          });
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
              custom || (under ? B.preset('under') : { yaw: 2.57, pitch: 0.58 }),
              t,
              1.19,
            );
            ctx.font = '17px sans-serif';
            ctx.fillStyle = 'black';
            ctx.fillText(Math.round(t * 1000) / 10 + '%', 6, 31);
            ctx.restore();
          }
          return c.toDataURL().split(',')[1];
        };
      return [
        render(0, true, [0.52, 0.665, 0.76, 0.82, 0.86, 0.925, 0.955, 1]),
        render(2, false, [0.6, 0.72, 0.78, 0.83, 0.87, 0.92, 0.95, 1]),
        render(0, false, [0.58, 0.72, 0.78, 0.83, 0.87, 0.92, 0.95, 1]),
        render(0, false, [0.27, 0.395, 0.51, 0.64, 0.735, 0.81, 0.94, 1], { yaw: 0.74, pitch: 0.44 }),
        render(0, false, [0.69, 0.727, 0.757, 0.79, 0.83, 0.88, 0.955, 1], { yaw: 1.43, pitch: 0.13 }),
        render({ slian: 1, hegk: 2, schxin: 2 }, false,
          [0.91, 0.95, 0.975, 0.98, 0.985, 0.99, 0.995, 1], { yaw: 1.08, pitch: 0.26 }),
        render({ slian: 0, fjhxin: 9 }, true,
          [0.91, 0.95, 0.975, 0.98, 0.985, 0.99, 0.995, 1], { yaw: 2.56, pitch: -0.5 }),
      ];
    });
    for (let i = 0; i < imgs.length; i++)
      fs.writeFileSync(`tests/results/poses${i}.png`, Buffer.from(imgs[i], 'base64'));
    // Compact visual regression sheet: shown to reviewers, not bundled with the extension.
    const sheet = await page.evaluate(() => {
      const B = Box31,
        w = 370,
        h = 255,
        c = document.createElement('canvas');
      c.width = w * 3;
      c.height = h * 3;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f1f3f7';
      ctx.fillRect(0, 0, c.width, c.height);
      const bottomView = { yaw: 0.25, pitch: -1.28 };
      const rows = [
        [[0.545, 0.625, 0.67], ['凹片先折入', '左右侧翼向内折', '两翼覆盖凹片两端'], bottomView],
        [[0.82, 0.925, 1], ['凸片压在两翼外侧', '一起下压，凸舌入凹口', '回弹后凸舌留在内侧'], bottomView],
        [
          [0.85, 0.93, 1],
          ['大盖落向已收拢的侧翼', '盖舌贴内壁滑入', '上盖合拢'],
          { yaw: 2.5, pitch: 0.48 },
        ],
      ];
      rows.forEach(([times, labels, view], r) => {
        const params = { slian: 2 };
        const m = B.prepare(B.sketch(params), { enabled: true, sample: true });
        times.forEach((t, i) => {
          ctx.save();
          ctx.translate(i * w, r * h);
          ctx.fillStyle = '#1b293c';
          ctx.font = '600 15px Microsoft YaHei UI, sans-serif';
          ctx.fillText(`${+(t * 100).toFixed(1)}%   ${labels[i]}`, 16, 25);
          ctx.beginPath();
          ctx.rect(4, 32, w - 8, h - 38);
          ctx.clip();
          // Hold the same millimetre scale and frame the working end of the carton.
          const z = 245 / m.dims[0] / B.camera(m, w, h - 36, view, t).s;
          const focus = [m.xs[0] + m.dims[0] / 2, m.ys[r === 2 ? 0 : 1], -m.dims[1] / 2];
          const [x, y] = B.camera(m, w, h - 36, view, t, z).toScreen(focus);
          ctx.translate(w / 2 - x, (r === 2 ? 163 : 148) - y);
          B.folded(ctx, m, m.atlas, w, h - 36, view, t, z);
          ctx.restore();
        });
      });
      return c.toDataURL().split(',')[1];
    });
    fs.writeFileSync('tests/results/folding-review.png', Buffer.from(sheet, 'base64'));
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
        B.folded(out, m, m.atlas, 540, 540, { yaw, pitch: 0 }, 1, 1.1);
        const data = out.getImageData(0, 0, 540, 540).data;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] > 100 && data[i + 1] < 50 && data[i + 2] > 95 && data[i + 3] > 220) leak++;
      }
      return leak;
    });
    assert.equal(leaks, 0, 'magenta glue visible over the side art');
    // Use independent color swatches on the printed UVs, not just face normals.
    // Sample the same material locations before, during and after each overlap.
    for (const backend of ['software', 'webgl']) {
      const layers = await page.evaluate((backend) => {
        const hardware = Box31.hasWebGL;
        if (backend === 'software') Box31.hasWebGL = () => false;
        else if (!hardware()) throw Error('Expected WebGL 2 in Chrome');
        const B = Box31,
          N = 520,
          cn = document.createElement('canvas');
        cn.width = cn.height = N;
        const c = cn.getContext('2d', { willReadFrequently: true });
        let checks = 0;
        for (const kdhxin of [0, 1, 2, 3]) {
          const m = B.prepare(B.sketch({ slian: 2, kdhxin }), { enabled: false });
          const ctx = m.atlas.getContext('2d'),
            [yt, yb] = m.ys,
            [left, right] = m.xs,
            D = m.dims[1];
          const colors = ['#ee1739', '#11cd40', '#2451f9'];
          for (let i = 0; i < 4; i++) {
            const x = m.xs[i],
              w = m.xs[i + 1] - x;
            ctx.fillStyle = colors[i % 2 === 1 ? 1 : i === m.catchSide ? 2 : 0];
            ctx.fillRect(x, yb, w, m.h - yb);
            ctx.fillStyle = colors[i % 2 === 1 ? 1 : 0];
            ctx.fillRect(x, 0, w, yt);
          }
          function render(t, yaw, pitch) {
            const view = { yaw, pitch };
            c.clearRect(0, 0, N, N);
            B.folded(c, m, m.atlas, N, N, view, t, 1.05);
            const camera = B.camera(m, N, N, view, t, 1.05);
            return (pos, color) => {
              const [x, y] = camera.toScreen(pos).map(Math.round),
                d = c.getImageData(x - 1, y - 1, 3, 3).data;
              let ok = 0;
              for (let j = 0; j < d.length; j += 4)
                if (
                  d[j + color] > 120 &&
                  d[j + color] > d[j + ((color + 1) % 3)] * 1.35 &&
                  d[j + color] > d[j + ((color + 2) % 3)] * 1.35
                )
                  ok++;
              if (ok < 6)
                throw Error(
                  `layer ${kdhxin} ${t} yaw ${yaw} target ${pos} color ${color} at ${x},${y}: ${d.slice(16, 20)}`,
                );
              checks++;
            };
          }
          for (const t of [0.545, 0.63, 0.67, 0.74, 0.82, 0.88, 0.925, 0.955, 0.98, 1])
            for (const [yaw, pitch] of [
              [0, -Math.PI / 2],
              [0.2, -1.33],
              [-0.2, -1.33],
            ]) {
              const sample = render(t, yaw, pitch);
              for (const side of [-1, 1]) {
                const at = (u, v) => [side < 0 ? left + u : right - u, yb, m.catchSide === 0 ? -v : v - D];
                sample(at(6, 18), t === 0.545 ? 2 : 1);
                if (t === 0.67 || t >= 0.925) {
                  sample(at(26, 40), t === 0.67 ? 1 : 0);
                  sample(at(6, 40), 1);
                }
              }
            }
          for (const t of [0.615, 0.91, 0.94, 0.97, 1])
            for (const [yaw, pitch] of [
              [0, Math.PI / 2],
              // Look across the hinge, not through the still upright lid and tongue.
              [Math.PI / 2, 1.27],
              [-Math.PI / 2, 1.27],
            ]) {
              const sample = render(t, yaw, pitch);
              for (const x of [left + 12, right - 12]) sample([x, yt, -D / 2], t === 0.615 ? 1 : 0);
            }
        }
        // Sample the actual overlap on the short wall. A coplanar glue
        // flap used to alternate with the printed wall in diagonal stripes.
        const micro=B.families.filter(f=>f.plates).flatMap(f=>f.styles)
          .find(s=>s.spec.rigKey==='Box31-849e0f36');
        if(micro){
          const box=B.prepare(B.sketch(B.selectStyle(B.defaults,micro)),{enabled:false});
          const ink=box.atlas.getContext('2d');
          ink.fillStyle='#06d250';
          ink.fillRect(0,0,box.w,box.h);
          ink.fillStyle='#f000e0';
          ink.fillRect(...box.rig.panels[4].rect);
          for(const t of [.46,.5,1])for(const view of [B.preset('front'),B.preset('under'),B.preset('product')]){
            c.clearRect(0,0,N,N);
            B.folded(c,box,box.atlas,N,N,view,t);
            const camera=B.camera(box,N,N,view,t);
            for(const x of [4,9,14])for(let y=105;y<=225;y+=10){
              const [u,v]=camera.toScreen([x,y,0]).map(Math.round);
              const [r,g,b,a]=c.getImageData(u,v,1,1).data;
              if(a<240 || g<=r || g<=b)throw Error(`glue seam at ${t} on ${backend} ${x},${y}: ${r},${g},${b},${a}`);
              checks++;
            }
          }
        }
        // Both film wings are visible before closure and under the cover
        // afterwards. Probe the same locations from above and obliquely.
        const sheets=B.families.filter(f=>f.plates).flatMap(f=>f.styles);
        for(const [key,wing] of [['Box31-38745d',7],['Box31-8415effc',6],['Box31-69f38e06',10]]){
          const style=sheets.find(s=>s.spec.rigKey===key);
          if(!style)continue;
          const box=B.prepare(B.sketch(B.selectStyle(B.defaults,style)),{enabled:false});
          const ink=box.atlas.getContext('2d'),tube=wing===10;
          ink.fillStyle='#06d250';
          ink.fillRect(0,0,box.w,box.h);
          ink.fillStyle='#f000e0';
          for(const i of [wing,12,4])ink.fillRect(...box.rig.panels[i].rect);
          for(const [t,view] of [[.62,{yaw:0,pitch:Math.PI/2}],[.95,B.preset('iso')],[1,B.preset('product')]]){
            c.clearRect(0,0,N,N);
            B.folded(c,box,box.atlas,N,N,view,t);
            const camera=B.camera(box,N,N,view,t);
            function sample(p,inside){
              const [u,v]=camera.toScreen(p).map(Math.round);
              const [r,g,b,a]=c.getImageData(u,v,1,1).data;
              if(a<240 || (inside ? r<=g || b<=g : g<=r || g<=b))
                throw Error(`film overlap ${key} ${backend} t=${t} at ${p} rgba=${[r,g,b,a]}`);
              checks++;
            }
            for(const x of [15,22,29,36])for(const d of [9,18,62,71])
              sample(tube?[49.825+d,64.35,x-49.825]:[x,64.35,-d],t<.95);
            if(t>=.95 && !tube)for(const x of [4,9,13])for(let y=75;y<=175;y+=10)sample([x,y,0],false);
          }
        }
        // Side ears are already flush during the wall swing. Verify the
        // printed wall from outside while the tray is down and after seating.
        const gift=sheets.find(s=>s.spec.rigKey==='Box31-d0048777');
        if(gift){
          const box=B.prepare(B.sketch(B.selectStyle(B.defaults,gift)),{enabled:false});
          const ink=box.atlas.getContext('2d'),view=B.preset('side');
          ink.fillStyle='#06d250';
          ink.fillRect(0,0,box.w,box.h);
          ink.fillStyle='#f000e0';
          for(const i of [12,13,19,20])ink.fillRect(...box.rig.panels[i].rect);
          for(const t of [.57,.59,.6,.8,1]){
            c.clearRect(0,0,N,N);
            B.folded(c,box,box.atlas,N,N,view,t,.5);
            const camera=B.camera(box,N,N,view,t,.5);
            const f=camera.faces.find(q=>q.rigFace===4);
            const [x,y,,h]=box.rig.panels[4].rect;
            for(const dx of [8,12,16,20])for(const dy of [6,10,h-6,h-10]){
              const p=f.o.map((v,j)=>v+f.u[j]*(x+dx)+f.v[j]*(y+dy));
              const [u,v]=camera.toScreen(p).map(Math.round);
              const [r,g,b,a]=c.getImageData(u,v,1,1).data;
              if(a<240 || g<=r || g<=b)throw Error(`gift ear overlap ${backend} at ${t} ${dx},${dy}`);
              checks++;
            }
          }
        }
        // Sample the printed end over the ears, and both sleeve walls
        // over their glue seams, before sliding and after seating.
        for(const [key,hidden,visible,angle,times,zoom] of [
          ['Box31-adb0f361',[63,66],[31],'side',[1],.8],
          ['Box31-9621b231',[36,37,40,41],[30],'side',[.85,.95,1],.75],
          ['Box31-bfb438f7',[0,17],[14,32],'front',[.65,.8,1],.6],
          ['Box31-7509a263',[29],[24],'front',[.62,.94,1],.42],
          ['Box31-7fc8de6f',[21],[20],'back',[.81,.94,1],.85],
          ['Box31-7fc8de6f',[2,5],[7],'top',[1],1],
        ]){
          const drawer=sheets.find(s=>s.spec.rigKey===key);
          if(!drawer)continue;
          const box=B.prepare(B.sketch(B.selectStyle(B.defaults,drawer)),{enabled:false});
          const ink=box.atlas.getContext('2d'),view=B.preset(angle);
          ink.fillStyle='#06d250';
          ink.fillRect(0,0,box.w,box.h);
          ink.fillStyle='#f000e0';
          for(const i of hidden)ink.fillRect(...box.rig.panels[i].rect);
          for(const t of times){
            c.clearRect(0,0,N,N);
            B.folded(c,box,box.atlas,N,N,view,t,zoom);
            const camera=B.camera(box,N,N,view,t,zoom);
            for(const i of visible){
              const f=camera.faces.find(q=>q.rigFace===i);
              const [x,y,w,h]=box.rig.panels[i].rect;
              const xs=key==='Box31-adb0f361'?[8,16,24,32,38]:angle==='top'?[.55,w-.55]:angle==='side'?[12,32,52]:[w-24,w-16,w-8];
              const ys=angle==='side'?[6,11,h-6,h-11]:[h-6,h-12,h-18];
              for(const dx of xs)for(const dy of ys){
                const p=f.o.map((v,j)=>v+f.u[j]*(x+dx)+f.v[j]*(y+dy));
                const [u,v]=camera.toScreen(p).map(Math.round);
                const [r,g,b,a]=c.getImageData(u,v,1,1).data;
                if(a<240 || g<=r || g<=b)throw Error(`drawer face ${i} ${backend} at ${t} ${dx},${dy} rgba=${[r,g,b,a]}`);
                checks++;
              }
            }
          }
        }
        // Track an off-centre printed mark from the cropped sheet through
        // the same three layouts as the Illustrator smoke test.
        const samples=[['lock',{slian:1,schxin:2,hegk:5,csk:0}],['kit',{slian:8,kitStyle:1}]];
        const film=sheets.find(s=>s.label==='胶片直插盒');
        if(film)samples.push(['film',B.selectStyle(B.defaults,film)]);
        const marks={};
        for(const [layout,p] of samples){
          const m=B.sketch(p),svg=B.drawingSVG(m,{dims:true,bleed:3});
          B.prepare(m,{enabled:false});
          const panel=m.kit?'外套前板':'正面';
          const face=frame=>frame.faces.find(f=>f.name===panel);
          const [l,top,w,h]=face(B.camera(m,N,N,B.preset('front'),0)).rect;
          const u=l+.37*w,v=top+.61*h,ink=m.atlas.getContext('2d');
          ink.fillStyle='#c500de';
          ink.fillRect(u-3,v-3,6,6);
          marks[layout]=0;
          function probe(ctx,x,y,step){
            const [r,g,b,a]=ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data;
            if(r<105||g>85||b<110||a<200)
              throw Error([layout,backend,step,'UV',u,v,'rgba',r,g,b,a].join(' '));
            marks[layout]++;
          }
          const crop=B.cropped(m);
          probe(crop.getContext('2d'),u*crop.width/m.w,v*crop.height/m.h,'crop');
          for(const t of [0,.48,.64,.8,1])for(const angle of ['product','under']){
            const view=B.preset(angle);
            Object.assign(view,B.fitFrame(m,N,N,view,t));
            const camera=B.camera(m,N,N,view,t,view.z);
            const [x,y]=camera.toScreen(B.folding.pos(face(camera),u,v));
            c.clearRect(0,0,N,N);
            B.folded(c,m,m.atlas,N,N,view,t,view.z);
            probe(c,x,y,angle+' '+t);
          }
          if(B.drawingSVG(m,{dims:true,bleed:3})!==svg)throw Error(layout+' SVG changed during preview');
        }
        Box31.hasWebGL = hardware;
        return {overlaps:checks,marks};
      }, backend);
      console.log('Verified rendered overlaps and sheet marks:', backend, layers);
    }
    // Screen-space affine interpolation can pass all the corner checks yet slide
    // the middle of a texture by dozens of pixels. Probe small printed crosses.
    const checkUV = () => {
      const B = Box31,
        m = B.prepare(B.sketch({ slian: 2 }), { enabled: false });
      const a = m.atlas.getContext('2d'),
        c = document.createElement('canvas');
      c.width = 640;
      c.height = 560;
      const out = c.getContext('2d', { willReadFrequently: true });
      const targets = [];
      for (const dx of [25, 60, 95])
        for (const dy of [30, 80, 130]) {
          const u = m.xs[0] + dx,
            v = m.ys[0] + dy;
          targets.push([u, v, 0]);
          a.fillStyle = '#c500de';
          a.fillRect(u - 1.7, v - 1.7, 3.4, 3.4);
        }
      let count = 0;
      for (const [yaw, pitch] of [
        [0.48, 0.3],
        [-0.66, -0.43],
        [0.8, -0.22],
        [-0.49, 0.55],
      ]) {
        const view = { yaw, pitch, x: 8, y: -5 };
        for (const z of [0.91, 1.23]) {
          const f = B.camera(m, c.width, c.height, view, 1, z);
          out.clearRect(0, 0, c.width, c.height);
          B.folded(out, m, m.atlas, c.width, c.height, view, 1, z);
          for (const p of targets) {
            const [x, y] = f.toScreen(p).map(Math.floor);
            const [r, g, b, alpha] = out.getImageData(x, y, 1, 1).data;
            if (r < 105 || g > 85 || b < 110 || alpha < 230)
              throw Error(`UV drift at ${p} ${yaw}/${pitch}/${z} : ${r},${g},${b}`);
            count++;
          }
        }
      }
      return count;
    };
    // Compare actual pixels in the middle of the front wall, away from edge AA.
    // A directional variance test catches a missing UV frequency or swapped axes.
    const checkFinish = () => {
      const B = Box31,
        c = document.createElement('canvas');
      c.width = c.height = 384;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const paper = B.prepare(B.sketch({ slian: 1 }), { enabled: false });
      const flute = B.prepare(B.sketch({ slian: 6 }), { enabled: false });
      const render = (m, id, finish = 'natural', grain = 'vertical') => {
        const chosen = B.chooseStock(m.p, id),
          key = B.stockOf(chosen).key;
        m.stock = B.stockOf({ ...chosen, [key + 'Finish']: finish, [key + 'Grain']: grain });
        ctx.clearRect(0, 0, 384, 384);
        B.folded(ctx, m, m.atlas, 384, 384, B.preset(m === paper ? 'product' : 'front'), 1, 1.5);
        const data = ctx.getImageData(176, 176, 32, 32).data;
        let value = 0,
          dx = 0,
          dy = 0;
        for (let i = 1; i < data.length; i += 4) {
          if (data[i + 2] !== 255) throw Error('missing front wall');
          value += data[i];
          if (i % 128 >= 4) dx += Math.abs(data[i] - data[i - 4]);
          if (i >= 128) dy += Math.abs(data[i] - data[i - 128]);
        }
        return [value, dx, dy].map((v) => v / 1024);
      };
      const white = render(paper, 'white')[0],
        kraft = render(paper, 'kraft')[0],
        matte = render(paper, 'kraft', 'matte')[0],
        gloss = render(paper, 'kraft', 'gloss')[0];
      const v = render(flute, 'b'),
        h = render(flute, 'b', 'natural', 'horizontal');
      if (
        !(white > kraft + 30 && gloss > kraft + 3 && kraft >= matte && v[1] > v[2] + 1 && h[2] > h[1] + 1)
      )
        throw Error(JSON.stringify({ white, kraft, matte, gloss, v, h }));
      return [white, kraft, matte, gloss, ...v, ...h];
    };
    const gpuStock = await page.evaluate(checkFinish);
    const uvChecks = await page.evaluate(checkUV);
    assert.equal(uvChecks, 72);
    console.log('Perspective UV marks:', uvChecks);
    // Measure the transforms used for the round fruit in physical sheet units.
    // This detects distortions baked into the sample before 3D projection.
    const motifs = await page.evaluate(() => {
      const proto = CanvasRenderingContext2D.prototype,
        ellipse = proto.ellipse;
      let sheet,
        count = 0;
      try {
        proto.ellipse = function (...args) {
          const { a, b, c, d } = this.getTransform();
          const sx = sheet.w / this.canvas.width,
            sy = sheet.h / this.canvas.height;
          if (Math.abs(Math.hypot(a * sx, b * sy) - Math.hypot(c * sx, d * sy)) > 1e-6)
            throw Error('stretched sample motif');
          count++;
          return ellipse.apply(this, args);
        };
        for (const hzgd2 of [90, 160, 225]) {
          sheet = Box31.sketch({ slian: 2, hzgd2 });
          Box31.prepare(sheet, { enabled: true, sample: true });
        }
      } finally {
        proto.ellipse = ellipse;
      }
      return count;
    });
    assert(motifs > 100);
    console.log('Uniform sample transforms:', motifs);
    // Exercise real pointer capture and native wheel events, not just the matrix math.
    await page.selectOption('#angle', 'iso');
    await stage(100);
    await page.evaluate(() => {
      const original = Box31.folded;
      Box31.folded = (...args) => {
        const [ctx, m, , w, h, view, t, z] = args;
        if (ctx.canvas.id === 'model') {
          const f = Box31.camera(m, w, h, view, t, z);
          window.shot = {
            ...view,
            scale: f.s,
            distance: f.distance,
            orientation: f.cam,
            center: f.toScreen(f.center),
            point: f.toScreen(f.faces[1].poly[0]),
          };
        }
        return original(...args);
      };
    });
    await page.click('#fit3d');
    await wait();
    const read = () => page.evaluate(() => window.shot);
    const first = await read(),
      box = await page.locator('#model').boundingBox();
    const x = Math.round(box.x + box.width / 2),
      y = Math.round(box.y + box.height / 2);
    const swipe = async (button, dx, dy, startX = x, startY = y) => {
      await page.mouse.move(startX, startY);
      await page.mouse.down({ button });
      await page.mouse.move(startX + dx, startY + dy, { steps: 5 });
      await page.mouse.up({ button });
      await page.waitForFunction(() => !document.querySelector('#model').dataset.orbit);
      await wait();
    };
    assert(Number.isFinite(first.distance));
    assert.equal(await page.inputValue('#lens'),'135');
    for(const lens of ['70','100','200','135']){
      await page.selectOption('#lens',lens);
      await wait();
      const current=await read();
      assert(Math.abs(current.distance/first.distance-Number(lens)/135)<.001);
      assert.equal(current.scale,first.scale);
    }
    assert.deepEqual(await read(),first);
    for (const t of [0, 12, 38, 58, 82, 90, 95, 100]) {
      await stage(t);
      assert.deepEqual(await read(), first, 'camera/face moved during manual scrub');
    }
    await page.locator('#model').focus();
    await page.keyboard.press('f');
    await wait();
    const wide = await read();
    assert(wide.wide && wide.scale < first.scale);
    await stage(0);
    assert.deepEqual(await read(), wide);
    await stage(100);
    assert.deepEqual(await read(), wide);
    await page.keyboard.press('f');
    await wait();
    assert.deepEqual(await read(), first);
    for (const name of ['iso', 'front', 'back', 'top', 'bottom', 'under', 'product']) {
      await page.selectOption('#angle', name);
      await wait();
      assert.equal((await read()).distance, first.distance, 'preset changed the lens: ' + name);
    }
    assert.deepEqual(await read(), first);
    await page.keyboard.down('Alt');
    await swipe('right', 30, 0);
    assert((await read()).z > 1);
    await swipe('right', -30, 0);
    await page.keyboard.up('Alt');
    assert(Math.abs((await read()).z - 1) < 1e-5);
    await page.click('#fit3d');
    await wait();
    await swipe('middle', 53, -27);
    const pan = await read();
    assert.equal(pan.x, 53);
    assert.equal(pan.y, -27);
    assert.equal(pan.yaw, first.yaw);
    assert.equal(pan.pitch, first.pitch);
    await swipe('left', 89, 19);
    const turn = await read();
    assert(Math.abs(turn.yaw-pan.yaw+89*Math.PI/Math.max(480,Math.round(box.height)))<1e-6);
    await page.waitForTimeout(130);
    assert.deepEqual(await read(),turn,'orbit drifted after release');
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+50,y+Math.ceil(box.height*.75));
    await page.mouse.move(x,y);
    await page.mouse.up();
    await wait();
    assert.deepEqual(await read(),turn,'drag to pole and back lost origin');
    assert.equal(turn.scale, first.scale);
    const close = (a, b) => Math.abs(a - b) < 0.01;
    assert(
      turn.center.every((n, i) => close(n, pan.center[i])),
      'pivot moved during rotation',
    );
    await page.mouse.move(x - 35, y + 60);
    await page.mouse.wheel(0, -220);
    await page.waitForFunction(() => window.shot.z > 1);
    const enlarged = await read();
    const anchor = [x - 35 - box.x, y + 60 - box.y];
    assert(
      enlarged.point.every((n, i) => close(n, anchor[i] + (turn.point[i] - anchor[i]) * enlarged.z)),
      'zoom drift',
    );
    await page.mouse.wheel(0, 220);
    await page.waitForFunction(() => window.shot.z < 1.001);
    assert(
      (await read()).point.every((n, i) => close(n, turn.point[i])),
      'zoom round trip',
    );
    await page.keyboard.down('Shift');
    await swipe('left', -12, 32);
    await page.keyboard.up('Shift');
    assert(close((await read()).x, 41));
    await page.mouse.dblclick(x, y);
    await wait();
    assert.deepEqual(await read(), first, 'reset did not restore view');
    // Reproduce the actual footer selector and the shortcut above the preview.
    await page.click('#checkBottom');
    await wait();
    assert.equal(await page.inputValue('#angle'), 'under');
    const under = await read();
    assert(close(under.orientation[1], 0.5), 'bottom preset too steep');
    await stage(16);
    assert.deepEqual((await read()).orientation, under.orientation, 'fold slider rotated the chosen view');
    await stage(100);
    assert.equal(await page.locator('#freeOrbit').count(), 0);
    const poleDrag = Math.ceil(Math.max(480, box.height) / 2) + 2;
    await swipe('left', 0, -poleDrag);
    assert(close((await read()).pitch, -Math.PI / 2), 'perspective stopped short of bottom');
    await stage(50);
    assert(close((await read()).pitch, -Math.PI / 2), 'folding changed the viewing angle');
    await page.selectOption('#angle', 'front');
    await wait();
    assert.equal((await read()).distance, first.distance);
    await swipe('left', 0, poleDrag);
    assert(close((await read()).pitch, Math.PI / 2), 'front preset stopped short of top');
    await stage(100);
    await page.selectOption('#angle', 'bottom');
    await wait();
    assert(close((await read()).orientation[1], 1));
    await page.selectOption('#angle', 'top');
    await wait();
    assert(close((await read()).orientation[1], -1));
    await page.click('#fit3d');
    await stage(16);
    const startAngle = await read();
    await swipe('left', 15, 0);
    const held = await read();
    assert(close(held.orientation[1], startAngle.orientation[1]), 'jump when taking over');
    await stage(100);
    assert.deepEqual((await read()).orientation, held.orientation, 'manual angle drifted during folding');
    await page.click('#fit3d');
    await wait();
    assert.deepEqual(await read(), first, 'restore after custom orbit');
    await swipe('left', 0, poleDrag);
    assert(close((await read()).pitch, Math.PI / 2), 'reset restricted orbit');
    await page.click('#spin');
    await wait();
    await swipe('left', 22, 0);
    assert.equal(
      await page.getAttribute('#spin', 'aria-pressed'),
      'false',
      'manual rotation must stop auto spin',
    );
    await page.click('#fit3d');
    await wait();
    await page.mouse.move(x,y);
    await page.keyboard.down('Space');
    await swipe('left', 71, 18);
    const rotated=await read();
    assert(rotated.pivot && rotated.objectYaw!==0 && rotated.objectPitch!==0);
    assert.equal(rotated.yaw,first.yaw);
    assert.deepEqual(rotated.center,first.center);
    await page.keyboard.up('Space');
    await wait();
    assert.equal((await read()).pivot,false);
    await page.click('#objectMode');
    await swipe('middle',12,26);
    assert((await read()).position.some(v=>Math.abs(v)>0));
    assert.equal((await read()).panX,0);
    await page.click('#objectMode');
    await page.click('#grid');
    await wait();
    assert.equal((await read()).grid,false);
    await page.click('#grid');
    await page.click('#fit3d');
    await wait();
    const plan = page.locator('#plan'),
      area = await plan.boundingBox();
    const planPixels = () => plan.evaluate((c) => c.toDataURL());
    const before = await planPixels();
    await swipe('middle', 35, -20, area.x + 130, area.y + 140);
    assert((await planPixels()) !== before, '2D drawing did not pan');
    assert.deepEqual(await read(), first, '2D pan moved the 3D preview');
    await page.click('#fit2d');
    await wait();
    assert((await planPixels()) === before, '2D reset did not restore drawing');
    console.log(
      'Camera: 2D and 3D middle drag, rotation, cursor zoom, Shift drag, reset, manual override OK',
    );
    await page.setViewportSize({ width: 320, height: 500 });
    await page.click('nav button[data-mode=fold]');
    await snap('narrowBottom');
    assert(
      await page.locator('#fold .pane-foot').evaluate((el) => el.scrollWidth <= el.clientWidth),
      'orbit controls overflow the narrow dock',
    );
    assert(!errors.length, errors.join(','));
    console.log('Slot alpha, highlights, folding views OK');
    const host = await browser.newPage({ viewport: { width: 1100, height: 755 } });
    host.on('pageerror', (e) => errors.push(e.message));
    await host.addInitScript(() => {
      window.calls = [];
      window.__adobe_cep__ = {
        evalScript(src, cb) {
          window.calls.push(src);
          if(src.startsWith('Box31Host.update('))return setTimeout(()=>cb('OK:linked'),15);
          if (src.includes('Box31Host.readWindows')) {
            const loop=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]].map(p=>[p,p,p]);
            return cb('OK:'+JSON.stringify([loop(100,110,165,190),loop(130,130,145,150)]));
          }
          if(src.startsWith('Box31Host.capture(')){
            const args=JSON.parse('['+src.slice('Box31Host.capture('.length,-1)+']');
            const doc=window.testDocument||'doc-A';
            if(args[7].source && args[7].source!==doc)return cb('ERROR:文档已变化');
            setTimeout(()=>cb('OK:'+doc+'|'+encodeURIComponent(doc+'.ai')+'|verified|C:\\Temp\\box31_123_456.png'),15);
            return;
          }
          setTimeout(()=>cb('OK:'),15);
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
    await host.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    });
    await host.goto(url);
    await host.waitForFunction(() => document.querySelector('#metrics').textContent.includes('374.5'));
    assert.equal(await host.evaluate(() => Box31.hasWebGL()), false);
    await host.setViewportSize({width:310,height:480});
    await host.waitForFunction(()=>document.querySelector('#opt-hzgd2').getBoundingClientRect().bottom<=innerHeight);
    assert(await host.evaluate(()=>[...document.querySelectorAll('#dims input')].every(input=>{
      const b=input.getBoundingClientRect();
      return b.left>=0 && b.right<=innerWidth && b.top>document.querySelector('#sectionLinks').getBoundingClientRect().bottom &&
        b.height>=30 && b.bottom<=innerHeight;
    })),'Primary dimensions should be visible in a docked CEP panel');
    assert(await host.evaluate(()=>{
      const controls=['#undo','#redo','nav [data-mode="flat"]','nav [data-mode="fold"]','#create','#export'];
      let right=0;
      return controls.every(selector=>{
        const b=document.querySelector(selector).getBoundingClientRect();
        const fits=b.left>=right && b.width>=28 && b.right<=innerWidth && b.bottom<=document.querySelector('header').getBoundingClientRect().bottom;
        right=b.right;
        return fits;
      });
    }),'Docked toolbar buttons must remain separate and clickable');
    await host.screenshot({path:'tests/results/docked-panel.png'});
    // Return to a material control even if changing a select rebuilt the form.
    const panelScroll=()=>host.locator('aside').evaluate(el=>el.scrollTop);
    await host.click('#sectionLinks [data-section="materials"]');
    const materialScroll=await panelScroll();
    await host.click('#editGauge');
    assert.equal(await host.evaluate(()=>document.activeElement.id),'opt-zzhd2');
    await host.locator('#paramBack').press('Enter');
    assert.equal(await host.evaluate(()=>document.activeElement.id),'editGauge');
    assert(Math.abs(await panelScroll()-materialScroll)<2);
    await host.click('#findParam');
    await host.fill('#paramQuery','开窗');
    await host.keyboard.press('Enter');
    assert.equal(await host.evaluate(()=>document.activeElement.id),'opt-hzkc');
    await host.selectOption('#opt-hzkc','1');
    assert.match(await host.getAttribute('#paramBack','aria-label'),/返回材质/);
    assert(await host.locator('#sectionLinks').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await host.click('#paramBack');
    assert.equal(await host.inputValue('#opt-hzkc'),'1');
    assert(await host.isHidden('#opt-hzkc'));
    assert(Math.abs(await panelScroll()-materialScroll)<2);
    assert.equal(await host.getAttribute('#sectionLinks [data-section="materials"]','aria-current'),'location');
    await host.click('#undo');
    assert.equal(await host.inputValue('#opt-hzkc'),'0');
    await host.click('#redo');
    assert.equal(await host.inputValue('#opt-hzkc'),'1');
    await host.click('#undo');
    assert.equal(await host.inputValue('#opt-hzkc'),'0');
    assert(await host.isHidden('#paramBack'));
    await host.click('#findParam');
    await host.click('#clearParamQuery');
    await host.selectOption('#paramScope','防尘翼');
    assert(await host.locator('#paramMatches').evaluate(el=>el.children.length>=7 &&
      el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1));
    await host.fill('#paramQuery','防尘翼高');
    assert(await host.locator('#paramFinder').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight && el.scrollWidth<=el.clientWidth;
    }));
    await host.keyboard.press('Enter');
    assert(await host.locator('#opt-zsjg').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return document.activeElement===el && rect.top>=document.querySelector('#sectionLinks').getBoundingClientRect().bottom &&
        rect.bottom<=innerHeight;
    }));
    await host.fill('#opt-zsjg','-30');
    await host.click('#sectionLinks [data-section="materials"]');
    assert(await host.isDisabled('#create') && await host.isDisabled('#grab') && await host.isDisabled('#export'));
    assert.match(await host.innerText('#alertMessage'),/防尘翼高 0 mm.*纸厚 0.5 mm/);
    assert.match(await host.innerText('#heldCaption'),/上次有效预览.*防尘翼高 30 mm/);
    assert(await host.locator('#alert').evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return rect.left>=0 && rect.right<=innerWidth && rect.bottom<=document.querySelector('aside').getBoundingClientRect().top;
    }));
    await host.click('#locateProblem');
    assert.equal(await host.evaluate(()=>document.activeElement.id),'opt-zsjg');
    assert.equal(await host.inputValue('#opt-zsjg'),'-30');
    await host.fill('#opt-zsjg','-2');
    await host.waitForSelector('#alert',{state:'hidden'});
    assert(await host.isEnabled('#create') && await host.isEnabled('#grab') && await host.isEnabled('#export'));
    await host.click('#manualToggle');
    assert(await host.locator('#manualReview').evaluate(e=>{
      const b=e.getBoundingClientRect();
      return b.top>=document.querySelector('#sectionLinks').getBoundingClientRect().bottom &&
        b.bottom<=innerHeight && e.scrollWidth<=e.clientWidth;
    }));
    // Keep the comparison open while editing the fields below it. The
    // added row must not move the active input, even on a cancelled edit.
    await host.locator('#basicGroup summary').press('Enter');
    const tongue=host.locator('#opt-gsgd');
    await host.waitForFunction(()=>{
      const rect=document.querySelector('#opt-gsgd').getBoundingClientRect();
      return rect.height && rect.bottom<=innerHeight;
    });
    await tongue.focus();
    const tongueY=()=>tongue.evaluate(el=>el.getBoundingClientRect().top);
    const initialY=await tongueY(), initialValue=await tongue.inputValue();
    await tongue.fill('19');
    assert.equal(await host.locator('#manualRows > div').count(),2);
    assert(Math.abs(await tongueY()-initialY)<2,'adding a manual value moved the input');
    await tongue.fill('');
    await tongue.press('Enter');
    assert.equal(await tongue.inputValue(),initialValue);
    assert.equal(await host.locator('#manualRows > div').count(),1);
    assert(Math.abs(await tongueY()-initialY)<2,'cancelling an edit moved the input');
    assert(await host.locator('#toast').evaluate(el=>!el.hidden &&
      el.getBoundingClientRect().bottom<=document.querySelector('aside').getBoundingClientRect().top));
    await host.click('#basicGroup summary');
    await host.click('#manualRows [data-restore="zsjg"]');
    assert.equal(await host.inputValue('#opt-zsjg'),'0');
    assert(await host.isHidden('#manualToggle'));
    assert.equal(await host.evaluate(()=>window.calls.length),0);
    await host.click('#extra summary');
    await host.click('#guides summary');
    const longName='印刷样品'.repeat(7);
    await host.fill('#productName',longName);
    await host.click('#guides summary');
    assert.equal(await host.getAttribute('#guideSummary','title'),'无出血 · '+longName);
    assert(await host.locator('aside').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await host.setViewportSize({width:1100,height:755});
    await host.click('#guides summary');
    await host.fill('#productName','柚子气泡水');
    await host.check('#bleed');
    await host.fill('#bleedMM', '4');
    assert.equal(await host.innerText('#guideSummary'),'4 mm · 柚子气泡水');
    await host.click('#create');
    const drawing = await host.evaluate(() => JSON.parse(window.calls[0].slice('Box31Host.create('.length, -1)));
    assert.equal(drawing.pens.cut.width, 1.2);
    assert(drawing.list.some((it) => it.type === 'bleed'));
    assert(drawing.list.filter((it) => it.type === 'cut').every((it) => it.ps.length === 2));
    const byRole=role=>drawing.labels.filter(q=>q.role===role).map(q=>q.text);
    assert.deepEqual(byRole('total'), ['374.5 mm','312 mm']);
    assert.deepEqual(byRole('part').slice(0,5),['15','120','60','120','59.5']);
    assert(byRole('part').includes('160'));
    assert(byRole('header').some(text=>text.includes('柚子气泡水')));
    assert(drawing.topMargin>drawing.bottom);
    await host.uncheck('#bleed');
    await host.evaluate(() => { window.calls.length = 0; });
    assert.equal(await host.evaluate(checkUV), 72, 'software projection lost artwork registration');
    const cpuStock = await host.evaluate(checkFinish);
    assert(
      cpuStock.every((x, i) => Math.abs(x - gpuStock[i]) < 1.5),
      `WebGL / software material mismatch ${gpuStock} vs ${cpuStock}`,
    );
    console.log('Material and flute pixel samples (WebGL / software):', gpuStock, cpuStock);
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
    const requestArgs=c=>JSON.parse('['+c.slice('Box31Host.capture('.length,-1)+']');
    assert.equal(requestArgs(calls[0])[6],drawing.registration);
    assert.equal(requestArgs(calls[1])[7].source,'doc-A');
    assert.equal(await host.textContent('#artName'),'doc-A.ai');
    assert.match(await host.textContent('#syncState'),/刀模标识匹配/);
    await host.screenshot({ path: 'tests/results/linked.png' });
    await host.selectOption('#stock', 'kraft');
    await host.selectOption('#finish', 'gloss');
    assert(await host.isChecked('#live'), 'same thickness/finish must not drop the live artwork');
    await host.click('#undo');
    assert(await host.isChecked('#live'));
    await host.selectOption('#stock', 'light');
    assert(!(await host.isChecked('#live')), 'changed gauge must detach live artwork');
    await host.check('#live');
    await host.waitForSelector('#syncState[data-live="true"]');
    await host.fill('#opt-hzcd2', '135');
    assert(!(await host.isChecked('#live')));
    assert(!errors.length, errors.join(','));
    await host.click('#windowGroup summary');
    await host.click('#readOpening');
    await host.waitForSelector('#clearOpening',{timeout:3000});
    assert.match(await host.innerText('#windowSummary'),/AI · 2 条轮廓/);
    assert((await host.textContent('#openingStatus')).includes('2 条闭合轮廓'));
    await host.selectOption('#opt-windowFilm','2');
    await host.click('#create');
    const output=await host.evaluate(()=>JSON.parse(window.calls.filter(s=>s.includes('Box31Host.create')).pop().slice('Box31Host.create('.length,-1)));
    assert.equal(output.windows.length, 2);
    assert(output.windows.every(it=>it.closed));
    await host.click('#clearOpening');
    assert(await host.isHidden('#clearOpening'));
    assert.equal(await host.innerText('#windowSummary'),'未开窗');
    await host.click('#undo');
    assert(await host.isVisible('#clearOpening'));
    assert.match(await host.innerText('#windowSummary'),/AI · 2 条轮廓/);
    assert(!errors.length, errors.join(','));
    await host.click('#clearOpening');
    assert.equal(await host.evaluate(()=>calls.filter(c=>c.startsWith('Box31Host.update(')).length),0);
    await host.check('#pushDie');
    await host.click('#create');
    await host.waitForFunction(()=>document.querySelector('#pushStatus').textContent.includes('已关联'));
    await host.check('#live');
    await host.waitForSelector('#syncState[data-live="true"]');
    const countBeforeInvalid=await host.evaluate(()=>calls.filter(c=>c.startsWith('Box31Host.update(')).length);
    await host.fill('#opt-hzcd2','');
    await host.locator('#opt-hzcd2').pressSequentially('3500');
    assert(await host.isDisabled('#export'));
    await host.locator('#opt-hzcd2').blur();
    assert.equal(await host.inputValue('#opt-hzcd2'),'135');
    await host.waitForTimeout(450);
    assert.equal(await host.evaluate(()=>calls.filter(c=>c.startsWith('Box31Host.update(')).length),countBeforeInvalid);
    await host.fill('#opt-hzcd2','152');
    await host.waitForFunction(()=>document.querySelector('#pushStatus').textContent.includes('已同步'));
    await host.click('#dimensions');
    await host.waitForFunction(()=>calls.some(c=>c.startsWith('Box31Host.update(')&&c.includes('"labels":[]')));
    await host.waitForFunction(()=>{
      const idx=calls.findLastIndex(c=>c.startsWith('Box31Host.update('));
      return calls.slice(idx+1).some(c=>c.startsWith('Box31Host.capture(')&&c.includes('refresh'));
    });
    assert(await host.isChecked('#live'));
    await host.uncheck('#pushDie');
    await host.waitForFunction(()=>calls.some(c=>c.startsWith('Box31Host.release(')));
    const updates=()=>host.evaluate(()=>calls.filter(c=>c.startsWith('Box31Host.update(')).length);
    const sent=await updates();
    await host.fill('#opt-hzcd2','164');
    await host.waitForTimeout(180);
    assert.equal(await updates(),sent);
    assert(!errors.length, errors.join(','));
    {
    await host.selectOption('#method',{index:1});
    await host.selectOption('#region','objects');
    await host.click('#pickObjects');
    const sheet=await host.locator('#plan').boundingBox();
    const sx=sheet.x+sheet.width*.5,sy=sheet.y+sheet.height*.5;
    await host.mouse.move(sx,sy);
    await host.mouse.down();
    await host.mouse.move(sx-56,sy-40,{steps:4});
    await host.mouse.up();
    await host.waitForFunction(()=>document.querySelector('#objectTip').textContent.includes('已读取'));
    const request=await host.evaluate(()=>calls.find(c=>c.startsWith('Box31Host.capture("objects"')));
    const args=JSON.parse('['+request.slice('Box31Host.capture('.length,-1)+']');
    assert(args[5][2]<0 && args[5][3]<0 && args[6].startsWith('Box31-'));
    assert.equal(args[7].source,'doc-A');
    assert(await host.isVisible('#plateSave'));
    await host.mouse.move(sx+6,sy+8);
    await host.mouse.down();
    await host.mouse.move(sx+70,sy+45,{steps:4});
    await host.mouse.up();
    await host.waitForFunction(()=>document.querySelector('#objectTip').textContent.includes('已读取'));
    const multi=await host.evaluate(()=>calls.filter(c=>c.startsWith('Box31Host.capture("objects"')).pop());
    const boxes=JSON.parse('['+multi.slice('Box31Host.capture('.length,-1)+']')[5];
    assert.equal(boxes.length,2);
    assert.deepEqual(boxes[0],args[5]);
    await host.evaluate(()=>window.testDocument='doc-B');
    await host.click('#grab');
    await host.waitForFunction(()=>document.querySelector('#artName').textContent==='doc-B.ai');
    await host.waitForSelector('#plateSave',{state:'hidden'});
    assert.match(await host.textContent('#objectTip'),/文档已变化/);
    await host.click('#pickObjects');
    await host.waitForFunction(()=>document.querySelector('#objectTip').textContent.includes('已读取 doc-B.ai'));
    assert(await host.isVisible('#plateSave'));
    await host.fill('#opt-hzcd2','168');
    await host.waitForSelector('#plateSave',{state:'hidden'});
    assert(!errors.length, errors.join(','));
    console.log('CEP UI: complete object bounds, registration and mask invalidation OK');
    }
    console.log('CEP UI: opt-in document push, measurements, stop OK');
    console.log('CEP UI: bind, refresh, preserve alignment, detach and compound opening OK');
    await host.reload();
    await host.click('#library');
    await host.selectOption('#category','7');
    await host.click('#templates [data-style="7-0"]');
    await host.check('#pushDie');
    await host.click('#guides summary');
    await host.check('#bleed');
    await host.fill('#bleedMM','5');
    await host.click('#create');
    const status=text=>host.waitForFunction(text=>document.querySelector('#pushStatus').textContent.includes(text),text,{timeout:4000});
    const writes=()=>host.evaluate(()=>window.calls.filter(s=>/^Box31Host\.(create|release|update)\(/.test(s)).map(s=>s.split('(')[0]));
    await status('已关联');
    if(await host.locator('#referenceData').evaluate(el=>el.textContent.length>2)){
      await host.click('#library');
      await host.click('#toggleRefs');
      await host.fill('#query','精装折叠书型盒');
      await host.click('#templates button');
      await host.click('#refAI');
      await host.click('#outputRisk [value="cancel"]');
      await host.waitForSelector('#refAI:enabled');
      assert.deepEqual(await writes(),['Box31Host.create'],'library cancellation must not release a live document');
      await host.click('#backRef');
      await host.click('#closeCatalog');
    }
    await host.fill('#bleedMM','6');
    await status('同步已暂停');
    await host.click('#create');
    await host.waitForSelector('#outputRisk');
    await host.keyboard.press('Escape');
    await host.waitForSelector('#outputRisk',{state:'hidden'});
    assert(await host.isChecked('#pushDie'));
    assert.deepEqual(await writes(),['Box31Host.create'],'cancel must keep the original binding');
    await host.fill('#bleedMM','5');
    await status('已同步');
    assert.equal(await updates(),0,'returning to last safe drawing should not rewrite it');
    await host.fill('#bleedMM','6');
    await status('同步已暂停');
    await host.fill('#productName','待确认');
    await host.waitForTimeout(500);
    assert.equal(await updates(),0);
    await host.fill('#bleedMM','4');
    await status('已同步');
    assert.equal(await updates(),1);
    await host.fill('#bleedMM','6');
    await status('同步已暂停');
    await host.click('#create');
    await host.click('#acceptRisk');
    await host.waitForFunction(()=>window.calls.filter(s=>s.startsWith('Box31Host.create(')).length===2);
    await host.waitForSelector('#create:enabled');
    await status('同步已暂停');
    await host.fill('#bleedMM','7');
    await host.waitForTimeout(500);
    assert.equal(await updates(),1,'one-off confirmation leaked into live updates');
    await host.uncheck('#bleed');
    await status('已同步');
    assert.equal(await updates(),2);
    await host.uncheck('#pushDie');
    assert(!errors.length, errors.join(','));
    console.log('CEP UI: overlapping bleeds pause writes, preserve links and resume only when safe OK');
    await host.reload();
    await host.waitForFunction(()=>document.querySelector('#metrics').textContent.includes('374.5'));
    await host.check('#pushDie');
    await host.click('#create');
    await status('已关联');
    await host.click('#findParam');
    await host.fill('#paramQuery','防尘翼高');
    await host.keyboard.press('Enter');
    await host.fill('#opt-zsjg','-30');
    await status('同步已暂停');
    assert(await host.isVisible('#heldCaption'));
    await host.click('#dimensions');
    await host.waitForTimeout(420);
    assert.deepEqual(await writes(),['Box31Host.create']);
    await host.fill('#opt-zsjg','-2');
    await status('已同步');
    assert.equal(await updates(),1);
    assert(await host.isHidden('#heldCaption'));
    await host.uncheck('#pushDie');
    await host.fill('#opt-zsjg','-30');
    await host.waitForSelector('#heldCaption');
    await host.click('#library');
    await host.selectOption('#category','2');
    await host.click('#templates [data-style="2-2"]');
    await host.waitForFunction(()=>document.querySelector('#metrics').textContent.includes('等待有效尺寸'));
    assert(await host.isHidden('#heldCaption') && await host.isDisabled('#create'));
    assert(await host.locator('#plan').evaluate(c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean)),
      'a different style must not inherit a stale preview');
    await host.click('#undo');
    await host.waitForSelector('#heldCaption');
    await host.click('#undo');
    await host.waitForSelector('#heldCaption',{state:'hidden'});
    assert(await host.isEnabled('#create'));
    assert(!errors.length, errors.join(','));
    console.log('CEP UI: held geometry cannot sync, switching invalid styles clears unrelated preview OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
