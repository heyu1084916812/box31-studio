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
    assert.equal(await page.evaluate(()=>Box31.families.some(f=>f.plates)),false,
      'extension data parsed before opening the library');
    await snap('desktop');
    assert.equal(await page.innerText('#sizeHeading'),'盒身尺寸');
    assert.equal(await page.locator('#sizes #opt-zzhd2').count(),1);
    assert.equal(await page.isVisible('#opt-zkkd2'),false);
    assert.equal(await page.isVisible('#opt-zsjg'),false);
    for(const id of ['opt-hzkc','bleed','productName','keyPower'])assert(await page.isHidden('#'+id),id);
    assert.equal(await page.innerText('#windowSummary'),'未开窗');
    assert.equal(await page.innerText('#guideSummary'),'无出血');
    assert.equal(await page.locator('#sizes details:visible').count(),4);
    await page.click('#findParam');
    await page.fill('#paramQuery','不存在的参数');
    await page.keyboard.press('Enter');
    assert.match(await page.innerText('#findStatus'),/没有匹配/);
    await page.fill('#paramQuery','出血');
    assert.equal(await page.locator('#paramMatches [role=option]').count(),1,'disabled bleed size should be omitted');
    await page.fill('#paramQuery','盖舌');
    assert.equal(await page.locator('#paramMatches [role=option]').count(),2);
    assert.match(await page.innerText('#paramMatches [aria-selected=true]'),/盖舌高度/);
    const firstMatch=await page.getAttribute('#paramQuery','aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    assert.notEqual(await page.getAttribute('#paramQuery','aria-activedescendant'),firstMatch);
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.getAttribute('#paramQuery','aria-activedescendant'),firstMatch);
    // A part filter is exact. Broaden it without losing the keywords.
    await page.selectOption('#paramScope','防尘翼');
    assert.equal(await page.locator('#paramMatches [role=option]').count(),0);
    assert.equal(await page.getAttribute('#paramQuery','aria-activedescendant'),null);
    await page.keyboard.press('Enter');
    assert(await page.isVisible('#paramFinder'));
    assert.match(await page.innerText('#findElsewhere'),/2 项/);
    await page.click('#findElsewhere');
    assert.equal(await page.inputValue('#paramScope'),'');
    assert.equal(await page.inputValue('#paramQuery'),'盖舌');
    assert.equal(await page.locator('#paramMatches [role=option]').count(),2);
    await page.keyboard.press('Escape');
    assert(await page.isHidden('#paramFinder'));
    assert(await page.isHidden('#opt-gsgd'));
    assert(await page.isDisabled('#undo'));
    await page.locator('#sheetNotes button').filter({hasText:'粘口'}).click();
    const focused=()=>page.evaluate(()=>document.activeElement.id);
    assert.equal(await focused(),'opt-zkkd2');
    await page.fill('#opt-zkkd2','18');
    await page.click('#paramBack');
    assert(await page.isHidden('#paramBack'));
    assert(await page.isHidden('#opt-zkkd2'));
    assert.match(await page.innerText('#basicSummary'),/手动.*粘口.*18/);
    await page.click('#undo');
    assert.equal(await page.inputValue('#opt-zkkd2'),'15');
    assert.doesNotMatch(await page.innerText('#basicSummary'),/手动/);
    // Invalid input can include a valid prefix. Discard it along with its
    // derived values, without losing the redo stack from the previous edit.
    const length=page.locator('#opt-hzcd2');
    const beforeEdit=await page.innerText('#basicSummary');
    await length.fill('');
    await length.pressSequentially('3500');
    assert(await page.isDisabled('#export'));
    assert.match(await page.innerText('#alertMessage'),/长 L.*10 至 3000 mm/);
    assert.match(await page.innerText('#heldCaption'),/上次有效预览.*长 L/);
    assert(await page.isHidden('#locateProblem'),'incomplete edits roll back on blur');
    await length.blur();
    await wait();
    assert.equal(await length.inputValue(),'120');
    assert(await page.isHidden('#heldCaption'));
    assert.equal(await page.innerText('#basicSummary'),beforeEdit);
    assert(await page.isEnabled('#export'));
    assert(await page.isDisabled('#undo'));
    await page.click('#redo');
    assert.equal(await page.inputValue('#opt-zkkd2'),'18');
    await page.click('#undo');
    await page.click('#editGauge');
    assert.equal(await focused(),'opt-zzhd2');
    await page.locator('#opt-zzhd2').blur();
    await page.click('#sectionLinks [data-section="die"]');
    console.log('Inspector: compact groups, manual summary, measurement shortcuts, invalid edit and redo OK');
    await page.setViewportSize({width:1250,height:585});
    await page.click('#sectionLinks [data-section="materials"]');
    await wait();
    assert.equal(await page.getAttribute('#sectionLinks [data-section="materials"]','aria-current'),'location');
    const scrollState=()=>page.evaluate(()=>[document.querySelector('aside').scrollTop,
      document.querySelector('#finish').getBoundingClientRect().top]);
    const pos=await scrollState();
    assert(pos[0]>100);
    for (const finish of ['matte','natural']) {
      await page.focus('#finish');
      await page.selectOption('#finish',finish);
      await wait();
      const now=await scrollState();
      assert(now[0]>100 && Math.abs(now[1]-pos[1])<2,'sidebar jumped on finish');
    }
    await page.locator('#windowGroup summary').press('Enter');
    await page.focus('#opt-hzkc');
    const anchor = () => page.locator('#opt-hzkc').evaluate(e=>e.getBoundingClientRect().top);
    const beforeWindow = await anchor();
    await page.selectOption('#opt-hzkc','1');
    await wait();
    assert(Math.abs(await anchor()-beforeWindow)<2,'window control moved after a rebuild');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'opt-hzkc');
    assert.match(await page.innerText('#windowSummary'),/正面/);
    await page.selectOption('#opt-hzkc','0');
    await wait();
    assert.equal(await page.innerText('#windowSummary'),'未开窗');
    await page.click('#windowGroup summary');
    await page.click('#sectionLinks [data-section="die"]');
    await page.setViewportSize({width:1500,height:930});
    await page.click('#library');
    const familyCount = await page.locator('#category option').count();
    await page.click('#closeCatalog');
    await page.click('#library');
    assert.equal(await page.locator('#category option').count(), familyCount);
    const embedded = await page.locator('#referenceData').evaluate(el=>el.textContent.length>2);
    assert.equal(await page.isVisible('#toggleRefs'),embedded);
    if (embedded) {
      const total=await page.locator('#referenceData').evaluate(el=>JSON.parse(el.textContent).length);
      await page.click('#toggleRefs');
      const names=await page.locator('#refCategories option').allTextContents();
      assert.equal(names.reduce((n,text)=>n+Number(text.split('·').pop()),0),total);
      await page.fill('#query','围条');
      await page.click('#templates button');
      await snap('ref-collar');
      const download=page.waitForEvent('download');
      await page.click('#refSVG');
      const svg=fs.readFileSync(await (await download).path(),'utf8');
      for (const layer of ['CUT','CREASE','HALFCUT','DIMENSION']) assert(svg.includes('LAYER_'+layer));
      await page.click('#backRef');
      await page.fill('#query','分步折叠');
      const numRigs=await page.evaluate(()=>Object.keys(JSON.parse(document.getElementById('rigData').textContent||'{}')).length);
      assert.equal(await page.locator('#templates button').count(),numRigs);
      await page.fill('#query','362080');
      assert.equal(await page.locator('#templates button').count(),1);
      await page.click('#templates button');
      assert.match(await page.innerText('#refTitle'),/ 362080$/);
      await snap('ref-double');
      await page.click('#usePlate');
      await wait();
      assert.match(await page.innerText('#styleName'),/362080/);
      assert.equal(await page.inputValue('#opt-sheetWidth'),'787.8');
      const animated=await page.evaluate(()=>!!Box31.families.flatMap(f=>f.styles)
        .find(s=>s.sheet?.title.endsWith(' 362080'))?.spec.rig);
      assert.equal(await page.isVisible('#playbar'),animated);
      if (animated) {
        await page.click('#unfold');
        await page.locator('#progress').evaluate(e=>{e.value=82;e.dispatchEvent(new Event('input'));});
        await snap('double-doors-82');
        assert.equal(await page.innerText('#foldPhase'),'合拢双门');
        await page.click('#closeBox');
        await snap('double-doors-closed');
        await page.selectOption('#opt-keepRatio','0');
        await wait();
        assert(await page.isHidden('#playbar'));
        await page.selectOption('#opt-keepRatio','1');
        await wait();
        assert(await page.isVisible('#playbar'));
      }
      await page.fill('#opt-sheetWidth','393.9');
      await wait();
      assert.equal(await page.inputValue('#opt-sheetHeight'),'115.3');
      await page.click('#undo');
      assert.equal(await page.inputValue('#opt-sheetWidth'),'787.8');
      await page.click('#reset');
      await page.click('#library');
      const bottoms=['微坑自动锁底盒','卡纸自动锁底盒','微坑吊口挂盒'];
      if(animated)for(const title of [...bottoms,'胶片自动锁底盒','胶片扣底盒','卡纸扣底盒','胶片管式组合盒']){
        await page.fill('#query', title);
        await page.click('#templates [data-plate]');
        await wait();
        const scrub=async t=>{
          await page.locator('#progress').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));},t);
          await wait();
        };
        if(bottoms.includes(title)){
          assert.match(await page.innerText('#netHint'),/42%–58% 底舌弯曲后回落/);
          await scrub(46);
          assert.equal(await page.innerText('#checkBottom'),'查看锁底');
          await page.click('#checkBottom');
          assert.equal(await page.inputValue('#angle'),'under');
          assert.equal(await page.inputValue('#progress'),'46');
          await page.click('#checkBottom');
          assert.equal(await page.inputValue('#angle'),'product');
          await scrub(58);
          assert.equal(await page.innerText('#checkBottom'),'查看锁底');
          await scrub(59);
          assert(await page.isHidden('#checkBottom'));
          assert.match(await page.innerText('#foldPhase'),title==='微坑吊口挂盒'?/折回吊口/:/阶段/);
        }
        await scrub(85);
        if(title!=='微坑自动锁底盒' && title!=='微坑吊口挂盒'){
          assert.equal(await page.innerText('#checkBottom'),'查看插舌');
          await page.click('#checkBottom');
          assert.equal(await page.inputValue('#angle'),'tuck');
          assert.equal(await page.inputValue('#progress'),'85');
          await scrub(100);
          assert.equal(await page.innerText('#checkBottom'),'返回');
          await page.click('#checkBottom');
          assert.equal(await page.inputValue('#angle'),'product');
          assert.equal(await page.inputValue('#progress'),'100');
        }else assert(await page.isHidden('#checkBottom'));
        await page.click('#library');
      }
      if(animated)for(const [id,phases] of [
        ['36018006',[[28,'折入包边'],[49,'围框合拢'],[58,'包合粘口'],[70,'套入底托'],[95,'合上盒盖']]],
        ['微坑飞机盒（外插）',[[12,'收拢前后耳'],[22,'立起侧壁'],[52,'卡入侧衬'],[60,'折入盖翼'],[73,'合上盒盖'],[94,'插入外耳']]],
        ['微坑立牌展示盒',[[10,'立起背板'],[18,'立起侧壁'],[41,'卡入侧衬'],[48,'收拢前耳'],[62,'折回立牌'],[80,'折入前衬'],[98,'卡入前衬']]],
        ['160031',[[14,'围合盒身'],[23,'折入底翼'],[34,'插入底舌'],[42,'底舌复位'],[55,'收拢短衬'],[75,'立起盖侧壁'],[87,'折入长衬'],[96,'套入上盖']]],
        ['128130',[[20,'立起盒壁'],[32,'围合外套'],[45,'折入内衬'],[57,'折入包边'],[80,'合上翻盖'],[95,'推入外套']]],
        ['156410',[[20,'立起盒壁'],[32,'折入侧耳'],[48,'收拢侧衬'],[70,'卡入前衬'],[84,'预折上盖'],[96,'盖舌对位']]],
        ...['112030','112031'].map(id=>[id,[[45,'阶段 4 / 9'],[80,'阶段 7 / 9'],[96,'阶段 9 / 9']]]),
        ['微坑手提礼箱',[[12,'围合盒身'],[32,'收拢盒底'],[48,'预折提手'],[66,'压低盒盖'],[80,'套入提手'],[92,'提手复位']]],
        ['微坑安全扣盒',[[18,'折入底翼'],[28,'插入底盖'],[45,'扣合底锁'],[60,'折入上翼'],[72,'插入上盖'],[95,'扣合顶锁']]],
        ['微坑吊口挂盒',[[22,'围合盒身'],[38,'展开锁底'],[63,'折回吊口'],[75,'折入侧翼'],[95,'插入盖舌']]],
        ['110090',[[20,'围合盒身'],[34,'折入底翼'],[54,'插入底舌'],[68,'底舌复位'],[84,'合拢内盖'],[95,'合拢心形盖']]],
        ['102010',[[24,'围合盒身'],[38,'折入底翼'],[57,'插入底舌'],[73,'底舌复位'],[82,'预折上盖'],[95,'插入盖舌']]],
        ['10263002',[[22,'围合盒身'],[33,'折入左翼'],[43,'插入左舌'],[61,'预折右盖'],[77,'折入右翼'],[95,'插入右舌']]],
        ['16101203',[[20,'折入侧耳'],[42,'立起盒壁'],[55,'折入短衬'],[66,'折入长衬'],[80,'翻转上盖'],[95,'套入上盖']]],
        ['卡纸抽屉盒',[[10,'围合外套'],[20,'立起抽屉'],[35,'折入短衬'],[60,'折入长衬'],[81,'对齐套口'],[95,'推入抽屉']]],
        ['603950',[[45,'立起侧壁'],[68,'围合内托'],[85,'合上翻盖'],[96,'包合前盖']]],
        ['362081',[[30,'立起内托'],[52,'折入包边'],[65,'放入内托'],[90,'合拢双门']]],
        ['36011001',[[25,'折入包边'],[45,'围合内框'],[60,'放入内框'],[72,'立起书脊'],[87,'合上翻盖'],[96,'扣合尖盖']]],
        ['361011',[[45,'收拢内托'],[66,'贴合内衬'],[78,'立起书脊'],[89,'合上翻盖'],[96,'扣合前盖']]],
        ['36601204',[[25,'折入侧耳'],[35,'立起盒壁'],[47,'收拢包边'],[66,'折入内衬'],[90,'套入上盖']]],
        ['362010',[[20,'折入套口'],[39,'立起盒壁'],[52,'围合外套'],[64,'合上端盖'],[80,'折入内衬'],[92,'套合抽屉']]],
        ['603651',[[30,'收拢包边'],[43,'立起侧壁'],[54,'围合盒身'],[62,'折入侧衬'],[75,'内衬贴底'],[94,'推入抽屉']]],
        ['36201104',[[25,'折入套口'],[37,'围合外套'],[48,'立起抽屉'],[65,'折入内衬'],[75,'放入底板'],[90,'推入抽屉']]],
        ['36021001',[[25,'折入套口'],[37,'收拢侧耳'],[50,'围合盒身'],[65,'合上端盖'],[90,'推入抽屉']]]
      ]){
        await page.fill('#query',id);
        await page.click('#templates [data-plate]');
        let end='折叠示意';
        if(id==='156410'){
          assert.match(await page.innerText('#netHint'),/没有插口刀线/);
          assert.equal(await page.innerText('#closeBox'),'对位');
          end='待核插口 · 未穿扣';
        }else if(id==='112030'||id==='112031'){
          assert.match(await page.innerText('#netHint'),/底部已合拢，心形盖片停在穿扣前/);
          assert.equal(await page.innerText('#closeBox'),'预折');
          end='预折 · 尚未装配';
        }
        for(const [t,phase] of [...phases,[100,end]]){
          await page.locator('#progress').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));},t);
          await wait();
          assert.equal(await page.innerText('#foldPhase'),phase,id+' at '+t+'%');
        }
        await page.click('#library');
      }
      await page.fill('#query','卡纸反插盒');
      await page.click('#templates [data-plate]');
      await wait();
      assert.equal(await page.inputValue('#opt-plateH'),'150');
      assert(await page.isVisible('#playbar'));
      await page.fill('#opt-plateH','165');
      await wait();
      assert.match(await page.innerText('#metrics'),/294.54/);
      await snap('plate-tuck');
      await page.click('#library');
      await page.fill('#query','三边封底折袋');
      await page.click('#templates [data-plate]');
      await wait();
      assert.equal(await page.inputValue('#opt-fillLevel'),'100');
      await page.fill('#opt-plateL','165');
      await wait();
      assert.match(await page.innerText('#metrics'),/165 × 400/);
      await page.click('#library');
    }
    await page.fill('#query','RTE');
    await page.click('#templates [data-style="1-0"]');
    assert.equal(await page.inputValue('#opt-schxin'),'1');
    await page.click('#reset');
    await page.click('#library');
    await snap('library-tuck');
    await page.fill('#query', '双插盒 圆孔插锁');
    assert.equal(await page.locator('#templates button').count(), 1);
    await page.click('#templates [data-style="1-5"]');
    await page.selectOption('#opt-schxin', '2');
    await page.selectOption('#opt-csk', '0');
    await page.click('#guides summary');
    await page.check('#bleed');
    await page.fill('#bleedMM', '25');
    await page.click('#guides summary');
    assert.match(await page.innerText('#guideSummary'),/请检查出血值/);
    assert(await page.isDisabled('#export'));
    assert.match(await page.innerText('#alertMessage'),/出血位.*0.1 至 20 mm/);
    await page.click('#locateProblem');
    assert.equal(await focused(),'bleedMM');
    await page.fill('#bleedMM','3.05');
    assert.match(await page.innerText('#alertMessage'),/0.1 mm 的步长/);
    await page.fill('#bleedMM', '3.5');
    assert(await page.isHidden('#alert'));
    assert.equal(await page.innerText('#guideSummary'),'3.5 mm');
    assert(await page.isEnabled('#export'));
    assert(await page.isVisible('#bleedKey'));
    for (const [angle, percent] of [['iso', 86], ['under', 86], ['under', 96], ['product', 100]]) {
      await page.selectOption('#angle', angle);
      await page.locator('#progress').evaluate((e, value) => {
        e.value = value;
        e.dispatchEvent(new Event('input'));
      }, percent);
      await wait();
      if (angle === 'iso') await snap('header-bleed');
      else await page.locator('#model').screenshot({ path: 'tests/results/header-' + percent + '.png' });
    }
    await page.click('#export');
    const pendingSVG = page.waitForEvent('download');
    await page.click('#saveSVG');
    const guides = fs.readFileSync(await (await pendingSVG).path(), 'utf8');
    assert.match(guides, /LAYER_BLEED/);
    assert.match(guides, /LAYER_DIMENSION/);
    assert.match(guides, />311.5 mm</);
    await page.uncheck('#bleed');
    await page.reload();
    await wait();
    console.log('status:', await page.locator('#metrics').textContent());
    assert.strictEqual(errors.length, 0);
    await page.fill('#opt-hzcd2', '145');
    await wait();
    assert((await page.locator('#metrics').textContent()).includes('424.5'));
    await page.click('#undo');
    await wait();
    assert((await page.locator('#metrics').textContent()).includes('374.5'));
    const pixels = (id) => page.locator('#' + id).evaluate((c) => c.toDataURL());
    const meanColor = () =>
      page.locator('#model').evaluate((c) => {
        const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0,
          red = 0,
          green = 0,
          blue = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 3] === 255) {
            red += data[i];
            green += data[i + 1];
            blue += data[i + 2];
            n++;
          }
        return [red / n, green / n, blue / n];
      });
    const plan = await pixels('plan'),
      white = await meanColor();
    assert(await page.isHidden('#grain'));
    await page.selectOption('#stock', 'kraft');
    await snap('kraft');
    assert((await pixels('plan')) === plan, 'material changed the artwork');
    const natural = await meanColor();
    assert(natural[1] < white[1] - 15, 'no kraft tint');
    await page.selectOption('#finish', 'gloss');
    await wait();
    const gloss = await meanColor();
    console.log('finish', natural, gloss);
    assert(gloss[1] > natural[1] + 2, 'no reflection change');
    await page.click('#undo');
    await wait();
    const undoColor = await meanColor();
    console.log('3D white, kraft, gloss, undo', white, natural, gloss, undoColor);
    assert.equal(await page.inputValue('#finish'), 'natural');
    assert(
      undoColor.every((v, i) => Math.abs(v - natural[i]) < 0.3),
      'undo changed material color',
    );
    await page.click('#redo');
    await wait();
    assert.equal(await page.inputValue('#finish'), 'gloss');
    await page.fill('#opt-zzhd2', '50');
    await wait();
    assert(await page.isDisabled('#export'));
    await page.fill('#opt-zzhd2', '0.65');
    await wait();
    assert(await page.isVisible('#restoreGauge'));
    assert.match(await page.innerText('#flat .inspect'), /^纸厚 · 0.65 mm$/);
    await page.click('#restoreGauge');
    await wait();
    assert.equal(await page.inputValue('#opt-zzhd2'), '0.5');
    await page.fill('#opt-hzcd2', '149');
    await choose(1, 1);
    assert.equal(await page.inputValue('#opt-hzcd2'), '149');
    assert.equal(await page.inputValue('#stock'), 'kraft');
    await choose(1, 1);
    assert.equal(await page.inputValue('#opt-hzcd2'), '149');
    await choose(8);
    await page.fill('#opt-kitL', '188');
    await page.selectOption('#stock', 'rigid');
    await choose(1);
    await page.click('#reset');
    await wait();
    assert.equal(await page.inputValue('#stock'), 'white');
    assert.equal(await page.inputValue('#opt-hzcd2'), '120');
    await choose(8);
    assert.equal(await page.inputValue('#opt-kitL'), '188');
    assert.equal(await page.inputValue('#stock'), 'rigid');
    await page.click('#reset');
    await choose(1);
    await page.locator('#progress').evaluate((e) => {
      e.value = 46;
      e.dispatchEvent(new Event('input'));
    });
    await snap('half');
    for (let t = 0; t < 6; t++) {
      await choose(t);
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
    const extended=await page.evaluate(()=>Box31.families.filter(f=>f.plates).length);
    assert.equal(await page.locator('#category option').count(), 12+extended);
    const ids = [];
    for (let t = 0; t < 12; t++) {
      await page.selectOption('#category', String(t));
      ids.push(
        ...(await page
          .locator('#templates button')
          .evaluateAll((buttons) => buttons.map((b) => b.dataset.style))),
      );
    }
    assert.equal(ids.length, 85);
    assert.equal(new Set(ids).size, 85);
    await page.selectOption('#category', '6');
    assert.equal(await page.locator('#templates button').count(), 4);
    await snap('library');
    await page.click('#templates button:has-text("0202")');
    await wait();
    assert.match(await page.innerText('#metrics'), /950 × 360/);
    assert(await page.isVisible('#grain'));
    const flatBoard = await pixels('plan'),
      vertical = await pixels('model');
    await page.selectOption('#grain', 'horizontal');
    await wait();
    assert((await pixels('plan')) === flatBoard, 'grain changed flat artwork');
    assert((await pixels('model')) !== vertical, 'missing corrugated grain');
    await page.selectOption('#stock', 'auto');
    await page.fill('#opt-caseL', '550');
    await wait();
    assert.equal(await page.inputValue('#opt-board'), '3.5');
    assert.match(await page.innerText('#stockNote'), /C 瓦/);
    await page.fill('#opt-board', '3.2');
    await page.fill('#opt-caseL', '280');
    await wait();
    assert.equal(await page.inputValue('#stock'), 'c');
    assert.equal(await page.inputValue('#opt-board'), '3.2');
    await page.click('#reset');
    await wait();
    assert.match(await page.innerText('#styleName'), /0202/);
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
    await choose(6, 3);
    await page.click('#closeBox');
    await snap('wrap');
    await page.click('#library');
    await page.selectOption('#category', '7');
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
    await choose(7, 1);
    await page.click('#closeBox');
    await wait();
    assert.match(await page.innerText('#metrics'), /150 × 400/);
    assert((await page.isVisible('#sealKey')) && (await page.isVisible('#creaseKey')));
    const checks = await page.evaluate(() => {
      const B = Box31;
      let marks = 0;
      for (const family of B.families)
        for (const style of family.styles) {
          const params = B.selectStyle(B.defaults, style);
          if (params.slian < 6 || style.sheet) continue;
          const m = B.prepare(B.sketch({ ...params, zipper: 1, hang: 1, bagRadius: 4 }), {
            enabled: true,
            sample: true,
          });
          for (const key of [
            ...B.dimensionKeys(params.slian, m.p),
            ...B.catalogFields(m.p).flat(),
            m.stock.key,
          ]) {
            if (!B.inspect(m, key).used) throw Error('missing inspection: ' + key);
            marks++;
          }
          if (!m.pouch) continue;
          const crop = B.cropped(m),
            ctx = crop.getContext('2d');
          function alpha(x, y) {
            return ctx.getImageData((x * crop.width) / m.w, (y * crop.height) / m.h, 1, 1).data[3];
          }
          if (m.pouch.fin) {
            if (alpha(160,40)!==255 || alpha(4,40)!==255) throw Error('missing web/fin');
            continue;
          }
          if (alpha(75, 8) !== 0 || alpha(75, 40) !== 255) throw Error('pouch hole mask');
          if (m.pouch.joined) {
            if (alpha(75, m.h-8) !== 0) throw Error('back hole');
          } else if (m.pouch.side) {
            if (alpha(225,8)!==0 || alpha(150,40)!==255) throw Error('side-fold web');
          } else if (alpha(155, 100) !== 0 || alpha(235, 8) !== 0 || alpha(235, 40) !== 255)
            throw Error('pouch film mask');
        }
      return marks;
    });
    console.log('New controls, highlights and film alpha:', checks);
    await page.click('#extra summary');
    await page.click('#library');
    await page.fill('#query', '天地盖');
    assert.equal(await page.locator('#templates button:not([data-plate])').count(), 6);
    await page.click('#templates button[data-style="8-0"]');
    await wait();
    assert.equal(await page.innerText('#styleName'), '天地盖');
    await page.selectOption('#stock', 'grey');
    await wait();
    assert.equal(await page.inputValue('#opt-kitGauge'), '1.5');
    const patch = async (part, color) => {
      const event = page.waitForEvent('filechooser');
      await page.click(`[data-part="${part}"]`);
      const picker = await event;
      await picker.setFiles({
        name: part + '.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="350" height="200"><path fill="${color}" d="M0 0H350V200H0Z"/></svg>`,
        ),
      });
      await page.waitForSelector(`[aria-label="移除${part}图稿"]`);
      await wait();
    };
    await patch('底托', '#e61f28');
    await patch('上盖', '#205dd9');
    const sample = async () =>
      page
        .locator('#model')
        .evaluate((c) => Array.from(c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data));
    await page.selectOption('#angle', 'top');
    await wait();
    let px = await sample();
    assert(px[2] > px[0] * 2);
    await page.selectOption('#angle', 'bottom');
    await wait();
    px = await sample();
    assert(px[0] > px[2] * 2);
    await page.click('[aria-label="移除上盖图稿"]');
    await page.click('[aria-label="移除底托图稿"]');
    for (const [j, stage, name] of [
      [0, 93, 'lid'],
      [1, 90, 'drawer'],
      [2, 94, 'book'],
    ]) {
      await choose(8, j);
      await page.locator('#progress').evaluate((e, t) => {
        e.value = t;
        e.dispatchEvent(new Event('input'));
      }, stage);
      await wait();
      await page.click('#fit3d');
      await page.click('#frameAll');
      await wait();
      await page.click('#closeBox');
      await wait();
      await page.locator('#progress').evaluate((e, t) => {
        e.value = t;
        e.dispatchEvent(new Event('input'));
      }, stage);
      await snap(name);
      assert(!(await page.isDisabled('#play')));
    }
    await page.click('#closeBox');
    await page.setViewportSize({ width: 345, height: 580 });
    await page.click('#library');
    await page.selectOption('#category', '2');
    await snap('library-narrow');
    assert(
      await page.evaluate(() => {
        const d = document.querySelector('#catalog');
        return d.scrollWidth <= d.clientWidth;
      }),
    );
    await page.click('#templates [data-style="2-4"]');
    await page.selectOption('#stock', 'paperE');
    assert.equal(await page.inputValue('#opt-kdhxin'), '3');
    await wait();
    assert(!(await page.isDisabled('#play')));
    await page.setViewportSize({ width: 1500, height: 930 });
    await page.click('#reset');
    await choose(1);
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
    await page.locator('aside').evaluate((el) => (el.scrollTop = 0));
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
    // A read-only comparison, including filtered parts. A restore is one
    // history action even when the saved value equals the recommendation.
    await page.setViewportSize({width:1140,height:755});
    await page.reload();
    await page.click('#fitSize');
    assert(await page.isHidden('#manualToggle'));
    await page.click('#basicGroup summary');
    await page.fill('#opt-zkkd2','18');
    await page.fill('#opt-gsgd','20');
    await page.fill('#opt-gsbg','6.5');
    await page.click('#basicGroup summary');
    assert.equal(await page.innerText('#manualCount'),'手动 3 项');
    const toggleY=()=>page.locator('#manualToggle').evaluate(el=>el.getBoundingClientRect().top);
    const beforeReview=await toggleY();
    await page.click('#manualToggle');
    assert(Math.abs(await toggleY()-beforeReview)<2,'opening a visible comparison moved the form');
    const restore=key=>page.locator('#manualRows [data-restore="'+key+'"]');
    assert.equal(await restore('zkkd2').innerText(),'15 mm');
    assert.equal(await restore('gsbg').innerText(),'10 mm');
    await restore('gsgd').click();
    assert.equal(await page.inputValue('#opt-gsgd'),'16');
    assert.equal(await page.inputValue('#opt-gsbg'),'6.5');
    assert.equal(await restore('gsbg').innerText(),'8 mm');
    assert.equal(await page.inputValue('#opt-zkkd2'),'18');
    await page.click('#undo');
    assert.equal(await page.inputValue('#opt-gsgd'),'20');
    assert.equal(await restore('gsbg').innerText(),'10 mm');
    await page.click('#redo');
    await page.fill('#opt-hzkd2','72');
    assert.equal(await restore('zkkd2').innerText(),'18 mm');
    await restore('zkkd2').press('Enter');
    assert.equal(await page.innerText('#manualCount'),'手动 1 项');
    await page.click('#undo');
    assert.equal(await page.innerText('#manualCount'),'手动 2 项');
    await page.click('#redo');
    await page.fill('#opt-hzkd2','80');
    assert.equal(await page.inputValue('#opt-zkkd2'),'20');
    await page.locator('#manualRows button').filter({hasText:'盖舌半径'}).click();
    assert.equal(await focused(),'opt-gsbg');
    assert(await page.isHidden('#manualReview'));
    await page.fill('#opt-gsbg','6');
    await page.click('#paramBack');
    assert.equal(await focused(),'manualEdit-gsbg');
    assert.match(await page.innerText('#manualEdit-gsbg'),/6 mm/);
    await page.click('#undo');
    assert.match(await page.innerText('#manualEdit-gsbg'),/6\.5 mm/);
    await page.click('#findParam');
    await page.selectOption('#paramScope','manual');
    await page.fill('#paramQuery','盖舌');
    await page.keyboard.press('Enter');
    assert(await page.isVisible('#paramBack'));
    await choose(7,0);
    assert(await page.isHidden('#paramBack'),'style changes must discard the return location');
    await page.click('#findParam');
    assert.equal(await page.inputValue('#paramScope'),'');
    assert.equal(await page.inputValue('#paramQuery'),'');
    await page.keyboard.press('Escape');
    await page.fill('#opt-seal','9');
    await page.click('#fitSize');
    assert(await page.isHidden('#manualToggle'));
    await page.click('#reset');
    await choose(1,0);
    assert.equal(await page.inputValue('#opt-gsbg'),'6.5');
    await page.click('#manualToggle');
    await restore('gsbg').click();
    assert(await page.isHidden('#manualToggle'));
    assert(await page.isHidden('#manualReview'));
    assert.equal(await page.inputValue('#opt-gsbg'),'10');
    console.log('Individual sizing recommendations, undo, dependent values and cross-template retention OK');

    // Resume even an unfiltered lookup at the bottom of the current list.
    await page.click('#findParam');
    await page.locator('#paramMatches [role=option]').filter({hasText:'产品名称'}).click();
    assert.equal(await focused(),'productName');
    await page.click('#findParam');
    const selectedRow=page.locator('#paramMatches [aria-selected=true]');
    assert.match(await selectedRow.innerText(),/产品名称/);
    assert(await selectedRow.evaluate(el=>{
      const row=el.getBoundingClientRect(), list=el.parentElement.getBoundingClientRect();
      return row.top>=list.top && row.bottom<=list.bottom+1;
    }));
    await page.click('#closeFinder');
    // Dock a wide panel mid-edit, then open a two-row part selector at the bottom edge.
    await choose(2,2);
    await page.click('#basicGroup summary');
    await page.focus('#opt-gsgd');
    await page.setViewportSize({width:310,height:480});
    await wait();
    const inPanel=selector=>page.locator(selector).evaluate(el=>{
      const b=(el.closest('label') || el).getBoundingClientRect();
      return b.height>0 && b.top>=document.querySelector('#sectionLinks').getBoundingClientRect().bottom &&
        b.bottom<=document.querySelector('aside').getBoundingClientRect().bottom;
    });
    assert.equal(await focused(),'opt-gsgd');
    assert(await inPanel('#opt-gsgd'),'docking hid the current input or its label');
    const nearBottom=selector=>page.locator(selector).evaluate(el=>{
      const panel=el.closest('aside');
      panel.scrollTop+=el.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom+12;
    });
    await nearBottom('#extra summary');
    await page.click('#extra summary');
    await page.waitForFunction(()=>document.querySelector('#opt-zsjg').getBoundingClientRect().bottom<=innerHeight);
    for(const selector of ['#extra summary','#paramParts','#opt-zsjg'])assert(await inPanel(selector),selector);
    await nearBottom('#paramParts');
    await page.click('#paramParts [data-part="扣底"]');
    assert(await inPanel('#paramParts') && await inPanel('#opt-tssl'),'switching parts left fields below the fold');
    await page.locator('#extra summary').press('Shift+Tab');
    assert.equal(await focused(),'opt-gsbg');
    assert(await inPanel('#opt-gsbg'),'sticky shortcuts covered the field label');
    console.log('Docked resize, part switching and keyboard navigation OK');

    // A structural conflict survives blur. Reach it even with the wrong part
    // selected and the containing group collapsed. Navigation must not edit it.
    await page.click('#paramParts [data-part="插锁"]');
    const lastSlot=await page.inputValue('#opt-ckgd');
    const heldPixels=selector=>page.locator(selector).evaluate(c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let ink=0,orange=0;
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]>200)ink++;
        if(data[i]===218 && data[i+1]===81 && data[i+2]===6)orange++;
      }
      return {ink,orange};
    });
    await page.fill('#opt-ckgd','0.2');
    await page.click('#paramParts [data-part="防尘翼"]');
    await page.click('#extra summary');
    await page.click('#sectionLinks [data-section="materials"]');
    assert.equal(await page.innerText('#alertMessage'),'插孔高度须大于纸厚 0.5 mm。');
    assert.equal(await page.innerText('#heldCaption'),'上次有效预览 · 插孔高度 '+lastSlot+' mm');
    assert(await page.isHidden('#toast'),'an earlier notification obscured the conflicting part');
    assert(await page.isHidden('#sheetMeta') && await page.isHidden('#sheetNotes'));
    const flatConflict=await heldPixels('#plan');
    assert(flatConflict.ink>1000 && flatConflict.orange>5,JSON.stringify(flatConflict));
    assert(await page.isDisabled('#saveSVG') && await page.isDisabled('#plateSave'));
    await snap('held-slot');
    assert(await page.isDisabled('#export'));
    await page.click('#locateProblem');
    assert.equal(await focused(),'opt-ckgd');
    assert(await inPanel('#opt-ckgd'));
    assert.equal(await page.inputValue('#opt-ckgd'),'0.2');
    assert.equal(await page.getAttribute('#opt-ckgd','aria-invalid'),'true');
    assert.equal(await page.getAttribute('#opt-ckgd','aria-describedby'),'alertMessage');
    await page.click('#paramBack');
    assert(await page.isHidden('#opt-ckgd'));
    assert(await page.isDisabled('#export'));
    await page.click('#undo');
    await wait();
    assert(await page.isHidden('#alert'));
    assert(await page.isHidden('#heldCaption') && await page.isEnabled('#export'));
    await page.click('#redo');
    await wait();
    await page.click('nav [data-mode="fold"]');
    await wait();
    const foldConflict=await heldPixels('#model');
    assert(foldConflict.ink>1000 && foldConflict.orange>5,JSON.stringify(foldConflict));
    assert(await page.isDisabled('#play') && await page.isDisabled('#save3D'));
    await snap('held-slot3d');
    await page.click('nav [data-mode="flat"]');
    await page.selectOption('#finish','matte');
    await wait();
    assert.equal(await page.getAttribute('#opt-ckgd','aria-invalid'),'true');
    await page.locator('#locateProblem').press('Enter');
    assert.equal(await focused(),'opt-ckgd');
    await page.fill('#opt-ckgd','3');
    await wait();
    assert(await page.isHidden('#alert'));
    assert(await page.isEnabled('#export'));
    assert.equal(await page.getAttribute('#opt-ckgd','aria-describedby'),null);
    assert.equal(await page.getAttribute('#opt-ckgd','aria-invalid'),null);
    assert(await page.isHidden('#heldCaption') && await page.isEnabled('#play'));
    assert.equal((await heldPixels('#plan')).orange,0);
    console.log('Actionable validation, filtered part navigation and conflict undo OK');
    // The default body framing clips both open lid slots at 35% in front view.
    await page.setViewportSize({width:1190,height:635});
    await page.reload();
    await choose(1,2);
    await page.click('#findParam');
    await page.fill('#paramQuery','插孔高度');
    await page.keyboard.press('Enter');
    const correctSlot=await page.inputValue('#opt-ckgd');
    for(const progress of [35,82,100]){
      await page.locator('#progress').evaluate((el,v)=>{
        el.value=v;
        el.dispatchEvent(new Event('input'));
      },progress);
      await page.fill('#opt-ckgd','0.2');
      await page.waitForSelector('#heldCaption');
      for(const angle of ['front','iso','under']){
        await page.selectOption('#angle',angle);
        await wait();
        for(const selector of ['#plan','#model']){
          const pixels=await heldPixels(selector);
          assert(pixels.ink>1000 && pixels.orange>4,selector+' conflict at '+progress+'% '+angle);
        }
        assert.equal(Number(await page.inputValue('#progress')),progress);
        assert(await page.isDisabled('#export'));
        if(progress===82 && angle==='iso')await snap('held-preview-82');
      }
      await page.fill('#opt-ckgd',correctSlot);
      await page.waitForSelector('#alert',{state:'hidden'});
      assert(await page.isEnabled('#export'));
    }
    console.log('Held previews keep orange markers in frame across nine poses and angles');
    await page.reload();
    await page.setViewportSize({width:310,height:480});
    await choose(7);
    await page.click('#guides summary');
    await page.check('#bleed');
    await page.click('nav [data-mode="fold"]');
    await page.fill('#bleedMM','6');
    await wait();
    assert.match(await page.innerText('#alertMessage'),/出血重叠 2 mm/);
    assert.match(await page.innerText('#bleedNote'),/10 mm.*5 mm/);
    await page.click('#locateProblem');
    assert.equal(await focused(),'bleedMM');
    const requestSVG=async()=>{
      await page.click('#export');
      await page.click('#saveSVG');
      await page.waitForSelector('#outputRisk');
    };
    let exports=0;
    page.on('download',()=>exports++);
    await requestSVG();
    assert.equal(await page.evaluate(()=>document.activeElement.value),'cancel');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#outputRisk',{state:'hidden'});
    await requestSVG();
    await snap('bleed-risk');
    const pending=page.waitForEvent('download');
    await page.click('#acceptRisk');
    const file=await pending;
    assert.equal((fs.readFileSync(await file.path(),'utf8').match(/id="bleed_\d+"/g)||[]).length,2);
    await requestSVG();
    await page.keyboard.press('Escape');
    await wait();
    assert.equal(exports,1);
    await page.fill('#bleedMM','5');
    assert(await page.isHidden('#alert'));
    await page.fill('#bleedMM','3');
    if(embedded){
      await page.setViewportSize({width:1200,height:800});
      await page.click('#library');
      await page.click('#toggleRefs');
      await page.fill('#query','精装折叠书型盒');
      await page.click('#templates button');
      await page.click('#refSVG');
      assert.match(await page.innerText('#riskTitle'),/出血重叠/);
      assert.match(await page.innerText('#riskMessage'),/精装折叠书型盒/);
      await page.keyboard.press('Escape');
      assert(await page.isVisible('#reference'));
      assert.equal(exports,1);
    }
    console.log('Bleed preflight: folded pane, cancel, single SVG confirmation and library original OK');
    assert(!errors.length);
    console.log('Browser OK');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
