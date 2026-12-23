const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require(
  path.join(
    require('node:child_process').execSync('npm root -g').toString().trim(),
    '@playwright/cli/node_modules/playwright',
  ),
);
for (const k of ['engine', 'paper', 'catalog', 'materials', 'assembly', 'contour', 'surfaces', 'fold'])
  require('../panel/' + k);
const B = Box31;
const near = (x, y) => assert(Math.abs(x - y) < 0.00001, x + ' != ' + y);
for (const fam of B.families.slice(0, 3))
  for (const s of fam.styles) {
    const p = B.selectStyle(B.defaults, s, true);
    const key = ['', 'schxin', 'kdhxin'][s.t];
    for (let j = 0; j < (B.options[key]?.length || 1); j++)
      for (let side = 1; side <= (s.t ? 2 : 1); side++) {
        const q = { ...p, [key]: j, hzkc: side, hzkc2: side };
        const a = B.sketch(q),
          b = B.sketch({ ...q, windowX: -3, windowY: 5 });
        near(a.shift[0], 0);
        near(a.shift[1], 0);
        const old = B.bounds([a.windowCut]),
          moved = B.bounds([b.windowCut]);
        near(moved[0], old[0] - 3);
        near(moved[1], old[1] + 5);
        assert.equal(B.svg(b), B.svg(B.sketch({ ...b.p, windowFilm: 0 })));
        assert.deepEqual(
          a.list.filter((o) => o !== a.windowCut),
          b.list.filter((o) => o !== b.windowCut),
        );
      }
  }
for (const s of B.families.slice(9).flatMap((f) => f.styles)) {
  const m = B.sketch(B.selectStyle(B.defaults, s, true));
  if (m.cup) near(2 * m.cup.half * m.cup.outer, Math.PI * m.p.cupTop + m.p.lap);
  if (m.product === 'label') near(m.w + m.p.labelGap, m.p.jarD * Math.PI);
  if (m.scores) near(m.w, 2 * (m.p.bandW + m.p.bandH) + m.p.bandTab);
  for (const t of [0, 0.52, 0.84, 0.99, 1]) {
    const fs = B.pieces(m, t);
    if (m.scores) {
      for (let i = 1; i < fs.length; i++)
        for (let j = 0; j < 3; j++) {
          near(fs[i - 1].poly[1][j], fs[i].poly[0][j]);
          near(fs[i - 1].poly[2][j], fs[i].poly[3][j]);
        }
      if (t === 1) near(fs[4].poly[1][2], -m.p.zzhd2);
    }
    for (const f of fs) {
      near(Math.hypot(...f.n), 1);
      for (const [i, [x, y, z]] of f.poly.entries()) {
        assert(Number.isFinite(x + y + z));
        if (t === 0 && f.uv) {
          near(x, f.uv[i][0]);
          near(y, f.uv[i][1]);
          near(z, 0);
        }
        if (t === 1 && m.product === 'label' && !f.solid) near(Math.hypot(x - m.w / 2, z), m.p.jarD / 2);
      }
    }
  }
}
for (const pouchStyle of [0, 1]) {
  const m = B.sketch({ slian: 7, pouchStyle, zipper: 1, hang: 1 });
  let prev = 0;
  for (const t of [0.68, 0.8, 0.92, 1]) {
    const fs = B.camera(m, 620, 610, B.preset('product'), t, 1).faces;
    let height = 0;
    for (const f of fs.filter((f) => f.name === '正膜')) {
      for (const [i, [x, y]] of f.uv.entries()) {
        const z = f.poly[i][2];
        if (y <= 47 || x <= 5 || x >= 145) near(z, 0);
        height = Math.max(height, z);
      }
    }
    assert(height > prev);
    prev = height;
  }
  assert(prev > 15 && prev < 21);
}
// An optional cut across a carton corner must also interrupt its score.
for (const slian of [1, 2])
  for (const hzkc of [1, 2]) {
    const m = B.sketch({ slian, hzkc, windowShape: 3, wrapWindow: 17, kcgd4: 96 });
    const [x, y, u, v] = B.bounds([m.windowCut]);
    near(u - x, 117);
    near(v - y, 96);
    assert.equal(B.outline(m).rings.length, 2);
    const axis = m.xs.find((q) => q > x && q < u);
    assert(axis);
    for (const it of m.list.filter((o) => o.type === 'crease')) {
      const [a, b, c, d] = B.bounds([it]);
      if (Math.abs(axis - a) + Math.abs(axis - c) < 0.001) assert(b >= v - 0.001 || d <= y + 0.001);
    }
  }
for (const pouchStyle of [0, 1, 2, 3, 4, 5])
  for (const bagWindow of [1, 2])
    for (const windowShape of [0, 1, 2]) {
      const m = B.sketch({ slian: 7, pouchStyle, bagWindow, windowShape, zipper: 1, hang: 2, windowY: -400 });
      const [x, y, u, v] = B.bounds([m.windowCut]);
      assert.equal(B.outline(m).rings.length, m.pouch.sheets.length + (m.pouch.fin ? 1 : 3));
      assert((bagWindow === 2 && m.pouch.joined ? m.h - v : y) >= (m.pouch.fin ? 6.99 : 48.99));
      for (const t of [0, 0.38, 0.66, 0.75, 0.88, 1]) {
        const f = B.camera(m, 500, 600, B.preset('under'), t);
        assert(f.points.every((p) => f.toScreen(p).every(Number.isFinite)));
        if (t > 0.66 && pouchStyle === 2) assert(f.faces.some((q) => q.name === '展开底褶'));
      }
    }
(async () => {
  require('node:fs').mkdirSync('tests/results', { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 930 } });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (c) => {
      if (c.type() === 'error' || c.text().includes('3D preview:')) errors.push(c.text());
    });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'panel/index.html')).href);
    const wait = () =>
      page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const snap = async (name) => {
      await wait();
      await page.screenshot({ path: 'tests/results/' + name + '.png' });
    };
    const choose = async (t, j = 0) => {
      await page.click('#library');
      await page.selectOption('#category', String(t));
      await page.click('[data-style="' + t + '-' + j + '"]');
      await wait();
      assert.equal(await page.isDisabled('#play'), false);
    };
    await page.evaluate(() => {
      const orig = Box31.folded;
      Box31.folded = (...args) => {
        window.sheet = args[1];
        return orig(...args);
      };
    });
    assert.equal(await page.locator('#opt-dkzj').count(), 0);
    await page.click('#windowGroup summary');
    await page.selectOption('#opt-hzkc', '1');
    await wait();
    assert.equal(await page.inputValue('#opt-windowFilm'), '1');
    const pos = await page.evaluate(() => {
      const rect = document.querySelector('#plan').getBoundingClientRect();
      const pad = Math.min(51, Math.max(34, rect.width * 0.084));
      const s = Math.min((rect.width - 2 * pad) / sheet.w, (rect.height - 2 * pad) / sheet.h);
      const [x, y, u, v] = Box31.bounds([sheet.windowCut]);
      return [
        rect.x + rect.width / 2 + ((x + u - sheet.w) * s) / 2,
        rect.y + rect.height / 2 + ((y + v - sheet.h) * s) / 2,
      ];
    });
    await page.mouse.move(...pos);
    await page.mouse.down();
    await page.mouse.move(pos[0] + 4, pos[1] - 26, { steps: 3 });
    await page.mouse.up();
    await wait();
    assert(Number(await page.inputValue('#opt-windowY')) < -10);
    await page.click('#undo');
    assert.equal(await page.inputValue('#opt-windowY'), '0');
    await page.selectOption('#opt-windowFilm', '2');
    await snap('window');
    assert.deepEqual(
      await page
        .evaluate(() => {
          const [x, y, r, b] = Box31.bounds([sheet.windowCut]);
          return [Box31.cropped(sheet), Box31.previewCrop(sheet)].map(
            (c) =>
              c
                .getContext('2d')
                .getImageData(((x + r) * c.width) / (2 * sheet.w), ((y + b) * c.height) / (2 * sheet.h), 1, 1)
                .data[3],
          );
        })
        .then((pair) => [pair[0], pair[1] > 100 && pair[1] < 240]),
      [0, true],
    );
    await page.selectOption('#quality', '1536');
    await wait();
    assert(await page.evaluate(() => sheet.atlas.width <= 1536));
    await page.selectOption('#quality', '4096');
    await wait();
    assert(await page.evaluate(() => sheet.atlas.width > 3000));
    await page.selectOption('#quality', '3000');
    await page.selectOption('#opt-hzkc', '0');
    assert.equal(await page.inputValue('#method'),'无工艺');
    const boxDrag=async(x1,y1,x2,y2)=>{
      const rect=await page.locator('#plan').boundingBox();
      await page.mouse.move(rect.x+rect.width*x1,rect.y+rect.height*y1);
      await page.mouse.down();
      await page.mouse.move(rect.x+rect.width*x2,rect.y+rect.height*y2,{steps:3});
      await page.mouse.up();
      await wait();
    };
    await page.keyboard.down('Control');
    const startRect=await page.locator('#plan').boundingBox();
    await page.mouse.move(startRect.x+180,startRect.y+210);
    await page.mouse.down();
    await page.mouse.move(startRect.x+260,startRect.y+330);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await page.inputValue('#method'),'无工艺');
    await boxDrag(.2,.4,.2,.4);
    assert.equal(await page.inputValue('#method'),'无工艺');
    await boxDrag(.128,.375,.37,.483);
    assert.equal(await page.inputValue('#method'),'烫金');
    assert.equal(await page.inputValue('#region'),'auto');
    assert.equal(await page.getAttribute('#pickBox','aria-pressed'),'false');
    assert.equal(await page.locator('.finishLayer').count(),1);
    assert(await page.evaluate(()=>sheet.effect?.selections.values().next().value?.count>0));
    await page.selectOption('#method',{index:6});
    await wait();
    const count=()=>page.evaluate(()=>sheet.effect?.selections.values().next().value?.count||0);
    const selected=await count();
    assert(selected>0,'front logo not detected');
    const printMask=()=>page.evaluate(()=>Box31.blackPlate(sheet));
    const originalMask=await printMask();
    await page.click('#eraseFinish');
    await boxDrag(.12,.37,.38,.49);
    assert.equal(await count(),0);
    await page.click('#pickBox');
    await boxDrag(.37,.483,.128,.375);
    assert.equal(await count(),selected,'old removal blocks re-adding the same logo');
    assert(originalMask===await printMask(),'black plate did not recover');
    await page.click('#undoBox');await wait();
    assert.equal(await count(),0,'undo re-add should restore removal');
    await page.click('#undoErase');await wait();
    assert.equal(await count(),selected);
    await boxDrag(.51,.445,.40,.395);
    await page.keyboard.up('Control');
    assert(await count()>selected,'second area replaced the first');
    assert.match(await page.innerText('#boxCount'),/^2 /);
    assert.equal(await page.getAttribute('#pickBox','aria-pressed'),'true');
    assert(await page.evaluate(()=>sheet.effect?.fields.width>0));
    const planPixels=()=>page.evaluate(()=>document.querySelector('#plan').toDataURL());
    const result=await planPixels();
    await page.keyboard.press('Escape');await wait();
    assert(result===await planPixels(),'released marquee stayed on the canvas');
    await page.keyboard.down('Control');
    await boxDrag(.51,.445,.40,.395);
    await page.keyboard.up('Control');
    assert.match(await page.innerText('#boxCount'),/^3 /);
    assert.equal(await page.getAttribute('#pickBox','aria-pressed'),'false');
    await page.click('#undoBox');
    await page.click('[data-section="finishing"]');
    await snap('finish-auto');
    await page.click('#toneChoices [aria-label="玫瑰金"]');await wait();
    assert.equal(await page.innerText('#toneName'),'玫瑰金');
    assert.match(await page.innerText('.finishLayer.current'),/玫瑰金/);
    await snap('rose-gold');
    assert(result!==await planPixels(),'tone did not update the flat preview');
    await page.click('#undoBox');
    assert.match(await page.innerText('#boxCount'),/^1 /);
    await wait();assert.equal(await count(),selected);
    await page.click('#clearBoxes');await wait();
    assert(await page.evaluate(()=>!sheet.effect));
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('#pickBox','aria-pressed'),'false');
    await page.selectOption('#region','text');
    await page.fill('#words', '春日限定');
      await page.fill('#letterY', '3000');
      const emptyExports=[];
      const unexpected=dl=>emptyExports.push(dl.suggestedFilename());
      page.on('download',unexpected);
      await page.click('#plateSave');
      await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('没有可加工区域'));
      assert.deepEqual(emptyExports,[]);
      page.off('download',unexpected);
    await page.fill('#letterY', '10');
    await snap('foil');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#plateSave')]);
    assert(dl.suggestedFilename().endsWith('mm.png'));
    assert.match(dl.suggestedFilename(),/玫瑰金/);
    await page.click('#toneChoices [aria-label="经典金"]');
    await page.selectOption('#region', 'pick');
    await wait();
    await page.mouse.click(pos[0], pos[1]);
    await wait();
    await page.click('#pickBox');
    await page.mouse.move(pos[0] - 62, pos[1] - 80);
    await page.mouse.down();
    await page.mouse.move(pos[0] + 62, pos[1] + 12, { steps: 3 });
    await page.mouse.up();
    await wait();
    assert.deepEqual(
      await page.evaluate(() => {
        const { plate } = sheet.effect,
          ctx = plate.getContext('2d');
        return [75, 255].map(
          (x) => ctx.getImageData((plate.width * x) / sheet.w, plate.height / 2, 1, 1).data[0],
        );
      }),
      // The sampled background continues outside the box. No clipped patch.
      [0, 0],
    );
    assert.match(await page.innerText('#inkResult'),/跨框忽略/);
    assert.match(await page.inputValue('#inkHex'),/^#[0-9A-F]{6}$/);
    await page.selectOption('#inkScope','one');
    await page.click('#allInk');
    await wait();
    assert.match(await page.innerText('#inkResult'),/已选 1 个色块/);
    await page.fill('#inkHex','#245fff');
    await page.press('#inkHex','Tab');
    assert.equal(await page.innerText('#inkRGB'),'RGB 36 95 255');
    assert.deepEqual(await page.evaluate(()=>{
      const atlas=document.createElement('canvas');
      atlas.width=120;atlas.height=40;
      const c=atlas.getContext('2d'),clip=new Path2D();
      clip.rect(0,0,120,40);
      c.fillStyle='white';c.fillRect(0,0,120,40);
      c.fillStyle='#245fff';
      for(const x of [10,40,70])c.fillRect(x,10,18,20);
      c.fillStyle='#255fff';c.fillRect(98,10,18,20);
      const m={atlas,clip,w:120,h:40};
      const sample=opts=>{
        const {mask}=Box31.finishPlate(m,{kind:1,source:'pick',color:[36,95,255],tolerance:0,...opts});
        return [12,42,72,102].map(x=>mask.data[(120*15+x)*4]);
      };
      const alpha=document.createElement('canvas');
      alpha.width=120;alpha.height=40;
      const a=alpha.getContext('2d');
      a.fillStyle='white';a.fillRect(40,10,18,20);
      a.fillStyle='black';a.fillRect(70,10,18,20);
      c.fillStyle='#cb3231';c.fillRect(40,10,18,20);
      const auto=areas=>sample({source:'auto',areas,color:null});
      const boxes=[[4,5,74,29],[118,35,-55,-30]];
      const edits=[{area:[5,5,88,30]},{area:[5,5,88,30],erase:true},
        {area:[61,34,-25,-29]},{area:[68,5,9,30]}];
      const areas=edits.filter(e=>!e.erase).map(e=>e.area);
      const measured=[auto([boxes[0]]),auto(boxes),auto([boxes[0],boxes[0]]),
        auto([boxes[0],[77,5,41,29]])];
      c.fillStyle='#245fff';c.fillRect(40,10,18,20);
      return [sample({source:'auto',areas,edits}),sample({areas,edits}),
        sample({source:'objects',image:alpha,areas,edits:edits.slice(0,3)}),
        ...measured,sample({source:'objects',image:alpha}),sample({area:[5,0,73,40]}),sample({area:[78,40,-73,-40]}),
        sample({point:[45,15],single:true}),sample({tolerance:1}),sample({skip:[[5,0,73,40]]})];
    }),[[0,255,0,0],[0,255,0,0],[0,255,0,0],
      [255,255,0,0],[255,255,255,255],[255,255,0,0],[255,255,0,255],
      [0,255,255,0],[255,255,0,0],[255,255,0,0],[0,255,0,0],[255,255,255,255],[0,0,255,0]]);
    await snap('picked');
    await page.selectOption('#region', 'mask');
    await page.setInputFiles('#mask', {
      name: 'plate.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="100" height="200"/></svg>',
      ),
    });
    await page.waitForFunction(
      () => window.sheet?.effect && document.querySelector('#loadMask').textContent === 'plate.svg',
    );
    assert.deepEqual(
      await page.evaluate(() => {
        const { plate } = sheet.effect,
          ctx = plate.getContext('2d');
        return [0.2, 0.8].map((x) => ctx.getImageData(plate.width * x, plate.height * 0.5, 1, 1).data[0]);
      }),
      [255, 0],
    );
    // The second mask overlaps the first. Removing a region must reveal the
    // first finish and leave white on the independently exported second plate.
    await page.click('#addFinish');
    assert.equal(await page.getAttribute('#pickBox','aria-pressed'),'false');
    await boxDrag(.13,.37,.34,.47);
    assert.match(await page.innerText('#boxCount'),/尚未框选/);
    await page.click('#fit2d');
    await page.selectOption('#method',{index:2});
    await page.selectOption('#region','mask');
    await page.setInputFiles('#mask',{name:'silver.svg',mimeType:'image/svg+xml',
      buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>')});
    await page.waitForFunction(()=>document.querySelector('#loadMask').textContent==='silver.svg');
    const materials=async expected=>{
      await wait();
      assert.deepEqual(await page.evaluate(()=>{
        const map=sheet.effect.fields,ctx=map.getContext('2d');
        return [.2,.8].map(x=>ctx.getImageData(map.width*x,map.height*.5,1,1).data[0]);
      }),expected);
    };
    await materials([2,2]);
    await page.click('#toneChoices [aria-label="枪灰银"]');
    await materials([34,34]);
    await page.locator('.finishLayer:not(.current) button:first-child').click();
    await page.click('#toneChoices [aria-label="玫瑰金"]');
    await page.locator('.finishLayer:not(.current) button:first-child').click();
    assert.equal(await page.innerText('#toneName'),'枪灰银');
    await page.click('#lowerFinish');
    await materials([22,34]);
    await page.locator('.finishLayer:not(.current) button:first-child').click();
    assert.equal(await page.innerText('#toneName'),'玫瑰金');
    await page.click('#toneChoices [aria-label="经典金"]');
    await page.locator('.finishLayer:not(.current) button:first-child').click();
    await page.click('#toneChoices [aria-label="亮银"]');
    await materials([6,2]);
    await page.click('#raiseFinish');
    await materials([2,2]);
    await page.click('.finishLayer.current .text');
    await materials([6,0]);
    await page.click('.finishLayer.current .text');
    await page.click('#eraseFinish');
    await page.keyboard.press('Escape');
    await page.keyboard.down('Control');
    const rect=await page.locator('#plan').boundingBox();
    await page.mouse.move(rect.x+rect.width*.48,rect.y+rect.height*.65);
    await page.mouse.down();
    await page.mouse.move(rect.x+rect.width*.03,rect.y+rect.height*.35,{steps:4});
    await page.mouse.up();
    await page.keyboard.up('Control');
    await materials([6,2]);
    await page.click('#pickBox');
    await boxDrag(.48,.65,.03,.35);
    await materials([2,2]);
    await page.click('#undoBox');
    await materials([6,2]);
    await snap('finish-layers');
    const [plate]=await Promise.all([page.waitForEvent('download'),page.click('#plateSave')]);
    assert.match(plate.suggestedFilename(),/烫银_层2/);
    const url='data:image/png;base64,'+require('fs').readFileSync(await plate.path()).toString('base64');
    assert.deepEqual(await page.evaluate(async url=>{
      const img=new Image();img.src=url;await img.decode();
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      return [.2,.8].map(x=>ctx.getImageData(c.width*x,c.height/2,1,1).data[0]);
    },url),[255,0]);
    await page.click('#undoErase');
    await materials([2,2]);
    await page.click('#deleteFinish');
    await materials([6,0]);
    assert.equal(await page.innerText('#loadMask'),'plate.svg');
    await page.click('#deleteFinish');
    await wait();
    assert.equal(await page.locator('.finishLayer').count(),0);
    assert(await page.evaluate(()=>!sheet.effect));
    for (const [t, j, name] of [
      [9, 1, 'cup'],
      [10, 0, 'juice'],
      [10, 1, 'jar'],
      [11, 0, 'sleeve'],
      [7, 0, 'puffed'],
    ]) {
      await choose(t, j);
      assert.equal(await page.isHidden('#extra'), t !== 7);
      await snap(name);
      if (t === 9) assert.equal(await page.inputValue('#opt-cupHeight'), '110');
      await page.selectOption('#angle', 'under');
      await page.locator('#progress').evaluate((e) => {
        e.value = 86;
        e.dispatchEvent(new Event('input'));
      });
      await snap(name + '86');
      await page.click('#closeBox');
      await page.selectOption('#angle', 'product');
    }
    const pixels=()=>page.locator('#model').evaluate(c=>c.toDataURL());
    const studio=await pixels();
    await page.click('#axes');await wait();
    assert.notEqual(studio,await pixels());
    await page.click('#axes');
    for(const look of ['soft','sun','rim']){
      await page.selectOption('#lightPreset',look);await wait();
      assert.notEqual(studio,await pixels(),look);
      await snap('lights-'+look);
    }
    assert.equal(await page.innerText('#lightSummary'),'主光 90%');
    assert(await page.isHidden('#keyPower'));
    await page.click('#lightDetails summary');
    await page.locator('#keyPower').press('ArrowRight');
    assert.equal(await page.inputValue('#lightPreset'),'custom');
    await page.click('#lightDetails summary');
    assert.equal(await page.innerText('#lightSummary'),'主光 91%');
    await page.click('#resetLight');await wait();
    assert.equal(await page.innerText('#lightSummary'),'主光 100%');
    assert.equal(await page.inputValue('#lightPreset'),'studio');
    assert.equal(await page.inputValue('#softness'),'40');
    const foilCheck = async () => {
      const result = await page.evaluate(() => {
        const B=Box31;
        const m=B.prepare(B.sketch({slian:1,zzhd2Stock:'cotton'}),{enabled:false,quality:1800});
        const c=document.createElement('canvas');
        c.width=480;c.height=260;
        const ctx=c.getContext('2d');
        const draw=(params={})=>{
          ctx.clearRect(0,0,c.width,c.height);
          B.folded(ctx,m,m.atlas,c.width,c.height,{...B.preset('product'),yaw:.42,pitch:.29,...params},1,5);
          return ctx.getImageData(70,130,245,58).data;
        };
        const plate=(kind,tone=0)=>B.finishPlate(m,{kind,tone,text:'INSPIRE',x:0,y:0,size:20,font:'Arial',source:'text'});
        const diff=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
        plate(1);
        const black=B.blackPlate(m), gold=draw();
        const values=[diff(gold,draw({lamp:75})),diff(gold,draw({roughness:.9})),
          diff(gold,draw({texture:0})),diff(gold,draw({relief:0}))];
        plate(2);
        values.push(diff(gold,draw()));
        plate(3);
        const pressed=draw();
        plate(4);
        values.push(diff(pressed,draw()));
        plate(1);
        const colors=[];
        for(let k=1;k<=7;k++){
          plate(k);
          const base=draw();
          plate(k,2);
          colors.push(diff(base,draw()));
          if(black!==B.blackPlate(m))throw Error('color changed black plate '+k);
        }
        plate(1,2);
        colors.push(diff(draw(),draw({lamp:75})));
        plate(1);
        const changes=[{softness:0},{fillLight:1.5},{rimLight:1.5},{keyPower:0},{ambient:0}].map(v=>
          v.rimLight ? diff(draw({lamp:-120}),draw({...v,lamp:-120})) : diff(gold,draw(v)));
        return {values,changes,colors,same:B.blackPlate(m)===black};
      });
      assert(result.colors.every(x=>x>.1),JSON.stringify(result.colors));
      console.log('Finish shades and rose gold lighting',result.colors);
      assert(result.changes.every(x=>x>.01),JSON.stringify(result.changes));
      assert(result.same,'Preview parameters must not alter black plate');
      assert(result.values.every((v,i)=>v>[3,1,1,.15,4,.25][i]),JSON.stringify(result));
      console.log('Light, roughness, grain, bevel, silver, emboss differences',result.values);
    };
    const reflectionCheck = async () => {
      await foilCheck();
      const result = await page.evaluate(() => {
        const m = Box31.prepare(Box31.sketch({ slian: 7, bagWindow: 1, windowShape: 2 }), {
          enabled: false,
          quality: 750,
        });
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 460;
        const c = canvas.getContext('2d');
        const draw = (lamp) => {
          c.clearRect(0, 0, 460, 460);
          Box31.folded(c, m, m.atlas, 460, 460, { ...Box31.preset('front'), lamp }, 1);
          return c.getImageData(191, 208, 62, 44).data;
        };
        const a = draw(0),
          b = draw(90);
        return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
      });
      assert(result > 3, 'Window must respond to the studio light: ' + result);
    };
    await reflectionCheck();
    await choose(7, 2);
    await page.selectOption('#opt-bagWindow', '1');
    await page.selectOption('#opt-windowShape', '2');
    await snap('stand-up');
    await page.selectOption('#angle', 'side');
    await snap('puffed-side');
    await page.evaluate(() => {
      Box31.hasWebGL = () => false;
    });
    await page.selectOption('#angle', 'iso');
    await snap('puffed-software');
    await reflectionCheck();
    const alpha=await page.evaluate(()=>{
      const B=Box31,registration=B.registration(B.sketch({slian:1}));
      const loop=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]].map(p=>[p,p,p]);
      const paths=[loop(125,130,145,150),loop(95,110,165,190)];
      const m=B.prepare(B.sketch({slian:1,customWindow:{paths,registration}}),{enabled:false,quality:1200});
      return [B.cropped(m),B.previewCrop(m)].map(c=>{
        const ctx=c.getContext('2d');
        return [88,110,135,158].map(x=>ctx.getImageData(x*c.width/m.w,140*c.height/m.h,1,1).data[3]);
      });
    });
    assert.deepEqual(alpha[0],[255,0,255,0]);
    assert(alpha[1][1]>0 && alpha[1][1]<100 && alpha[1][1]===alpha[1][3] && alpha[1][2]===255);
    await choose(10);
    await snap('juice-software');
    assert.deepEqual(errors, []);
    console.log('Windows, product UVs, pouch profiles, preview controls, plate registration, downloads OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
