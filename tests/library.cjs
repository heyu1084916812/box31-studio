const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
for (const name of ['engine','paper','catalog','materials','contour','drafting','plates','library-records'])
  require('../panel/'+name);

// Exercise the registration order without needing either optional data pack.
function identities() {
  const B = globalThis.Box31;
  const sample = (title, x) => B.referenceSheet(['测试',title,[
    ['cut',0,0,90,0],['cut',90,0,90,50],['cut',90,50,0,50],['cut',0,50,0,0],['crease',x,0,x,50],
  ]]);
  const [a,b] = B.installPlates([sample('甲',20),sample('乙',40)])[0].styles;
  assert.equal(B.registration(a.sheet),B.registration(b.sheet));
  const core = B.families[1].styles[0];
  const first = B.libraryIndex([core,a,b]);
  const direct = first.key(core,{schxin:0}), reverse = first.key(core,{schxin:1});
  assert.notEqual(direct,reverse);
  assert.deepEqual(first.get(reverse).options,{schxin:1});
  const key = first.key(a,{sheetWidth:100});
  assert.notEqual(key,first.key(b,{}));
  const moved = {...a,id:b.id,j:b.j,label:'新名称',sheet:sample('新名称',20)};
  const other = {...b,id:a.id,j:a.j};
  const reordered = B.libraryIndex([other,moved]);
  assert.equal(reordered.get(key).style,moved);
  assert.equal(reordered.key(moved,{sheetWidth:300}),key);
  assert(!B.libraryIndex([other]).get(key));
  assert(!B.libraryIndex([moved,a]).get(key));
  assert(!reordered.get(a.id));
  assert(!first.get(direct.replace('schxin=0','schxin=99')));
  const styles = B.families.flatMap(f => f.styles);
  const index = B.libraryIndex(styles);
  for (const style of styles) assert.equal(index.get(index.key(style,B.defaults)).style,style);
  for (const [t,j,options] of [[1,5,{schxin:3,csk:2}],[2,2,{kdhxin:4,csk:0}],
    [3,0,{sthxin:2}],[6,1,{seamSide:1}]]) {
    const style = B.families[t].styles[j];
    const id = index.key(style,{...B.defaults,...options,hzcd2:170,customWindow:{paths:[]}});
    assert.deepEqual(index.get(id),{style,options});
  }
  console.log('Library keys distinguish scores and closures, survive reordering and reject ambiguous records.');
}
identities();

const { chromium } = require(path.join(require('node:child_process').execSync('npm root -g').toString().trim(),
  '@playwright/cli/node_modules/playwright'));
const url = pathToFileURL(path.resolve(process.argv[2] || 'panel/index.html')).href;

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const p = await browser.newPage({viewport:{width:1320,height:855},colorScheme:'light'});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(7000);
    const open = () => p.click('#library');
    const search = q => p.fill('#query',q);
    const view = name => p.click('#libraryViews [data-view="'+name+'"]');
    const rows = p.locator('#templates .template');
    const row = id => rows.filter({has:p.locator('[data-style="'+id+'"]')});
    const star = id => row(id).locator('input');
    const choose = id => row(id).locator('button').click();
    const storage = name => p.evaluate(name=>JSON.parse(localStorage.getItem('box31.'+name+'.v1') || '[]'),name);
    const focus = selector => p.evaluate(q=>document.activeElement.matches(q),selector);
    const fits = async () => {
      assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll(
        '#catalog,#catalogTools,#libraryViews,#filters,#templates,.template,.template button,.template small'))
        .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.outerHTML.slice(0,70))),[]);
    };
    await p.goto(url);
    const embedded = await p.locator('#referenceData').evaluate(el=>el.textContent.length>2);
    await open();
    assert(await focus('#query'));
    await view('recent');
    assert(await p.isDisabled('#clearRecent'));
    await view('favorites');
    assert.equal(await rows.count(),0);
    await view('all');
    await search('不存在的刀模');
    assert.equal(await rows.count(),0);
    assert.match(await p.innerText('#catalogHint'),/没有找到/);
    await search('双插盒 圆孔插锁');
    assert.equal(await rows.count(),1);
    assert.equal(await row('1-5').count(),1);
    await search('0202');
    assert.equal(await row('6-1').count(),1);
    await search('362080');
    const headers = p.locator('#templates h3');
    if (embedded) {
      assert.deepEqual(await headers.allTextContents(),['精确匹配','相近结构 · 请核对刀线']);
      assert.match(await rows.first().innerText(),/362080\b/);
      assert.equal(await rows.count(),2);
      await p.click('#toggleRefs');
      await rows.first().locator('button').click();
      await p.keyboard.press('Escape');
      assert(await focus('#templates button'));
      assert(await p.isVisible('#catalog'));
      await search('36208');
      assert.deepEqual(await headers.allTextContents(),['编号部分匹配']);
      assert((await rows.count())>1);
      await search('礼盒 362080');
      assert.equal(await rows.count(),1);
      await view('all');
      await search('362011');
      // 36201103 and 36201104 have separate, unrelated parametric suggestions.
      assert.equal(await rows.count(),2);
      assert.equal(await row('8-4').count(),1);
      await search('12-0');
      assert.equal(await rows.count(),0);
    } else assert.match(await headers.innerText(),/相近结构/);
    await search('反插');
    assert.match(await row('1-0').innerText(),/异向双插/);
    assert.equal(await row('1-0').locator('button').getAttribute('aria-pressed'),'false');
    await star('1-0').focus();
    await p.keyboard.press('Space');
    assert(await star('1-0').isChecked());
    await p.keyboard.press('Escape');
    assert(await focus('#library'));
    assert(await p.isDisabled('#undo'));
    assert.equal(await p.inputValue('#opt-schxin'),'0');
    assert.deepEqual(await storage('recent'),[]);
    await open();
    await search('STE');
    assert(!(await star('1-0').isChecked()));
    await star('1-0').check();
    await choose('1-0');
    assert(await p.isDisabled('#undo'));
    await open();
    await search('自动扣底');
    assert.match(await row('2-0').innerText(),/右盖-自动扣底/);
    await star('2-0').check();
    await choose('2-0');
    assert.equal(await p.inputValue('#opt-kdhxin'),'5');
    await open();
    await search('TTSLB');
    await choose('2-0');
    assert.equal(await p.inputValue('#opt-kdhxin'),'2');
    await open();
    await search('RTE');
    await choose('1-0');
    await p.fill('#opt-hzcd2','165');
    await open();
    await view('favorites');
    assert.equal(await rows.count(),3);
    await search('直插');
    assert.equal(await rows.count(),1);
    await choose('1-0');
    assert.equal(await p.inputValue('#opt-schxin'),'0');
    assert.equal(await p.inputValue('#opt-hzcd2'),'165');
    await p.click('#undo');
    assert.equal(await p.inputValue('#opt-schxin'),'1');
    await p.click('#redo');
    assert.equal(await p.inputValue('#opt-schxin'),'0');
    assert.deepEqual(await storage('recent'),[
      'core:hegk:0:schxin=0','core:hegk:0:schxin=1','core:hegk3:0:kdhxin=2','core:hegk3:0:kdhxin=5',
    ]);
    await p.reload();
    await open();
    await view('recent');
    assert.equal(await rows.count(),4);
    assert.match(await rows.first().innerText(),/同向双插/);
    await rows.nth(1).locator('button').click();
    assert.equal(await p.inputValue('#opt-schxin'),'1');
    await open();
    await view('favorites');
    await choose('2-0');
    assert.equal(await p.inputValue('#opt-kdhxin'),'5');
    await open();
    await view('favorites');
    // Unstarring in this list removes the row and moves focus to its neighbour.
    await star('2-0').click();
    assert.equal(await row('2-0').count(),0);
    assert(await focus('.favorite input'));
    assert.equal(await rows.count(),2);
    await view('recent');
    assert.equal(await rows.count(),4);
    await p.click('#clearRecent');
    assert.equal((await storage('recent')).length,4);
    await p.click('#clearRecent');
    assert(await p.isDisabled('#clearRecent'));
    assert(await focus('#query'));
    assert.deepEqual(await storage('recent'),[]);
    assert.equal((await storage('favorites')).length,2);
    console.log('Search, variants, thumbnail selection, cancellation, undo, recent order and clearing OK');

    for (const [width,height] of [[280,480],[310,480],[360,880],[679,800],[680,800],[681,800],[1320,855]]) {
      await p.setViewportSize({width,height});
      await p.emulateMedia({colorScheme:width%2 ? 'dark':'light'});
      await view('all');
      await fits();
      for (const word of ['直插','反插','自动扣底','362080','礼盒']) {
        await search(word);
        await fits();
      }
      await view('favorites');
      await fits();
      await view('recent');
      await fits();
      await p.keyboard.press('Escape');
      assert(await focus('#library'));
      await open();
    }
    console.log('Library layout and focus at seven widths OK');

    await p.reload();
    await open();
    await p.selectOption('#category','2');
    await star('2-4').check();
    await choose('2-4');
    await p.selectOption('#stock','paperE');
    await open();
    await view('favorites');
    assert(await rows.first().locator('button').isDisabled());
    assert.match(await rows.first().innerText(),/纸厚/);
    await rows.first().locator('input').click();
    await p.click('#closeCatalog');
    assert.equal(await p.inputValue('#opt-kdhxin'),'3');
    await p.reload();
    await open();
    await view('recent');
    await p.click('#clearRecent');
    await p.click('#clearRecent');
    await view('all');

    if (embedded) {
      await search('卡纸反插盒');
      await rows.first().locator('input').check();
      await rows.first().locator('button').click();
      const id = (await storage('favorites'))[0];
      assert.match(id,/^plate:\d+:\d+:\d+$/);
      assert.deepEqual(await storage('recent'),[id]);
      const changePack = async mode => {
        await p.reload();
        await p.evaluate(mode=>{
          const el=document.getElementById('referenceData'), sheets=JSON.parse(el.textContent);
          const i=sheets.findIndex(s=>s[1]==='卡纸反插盒');
          const [item]=sheets.splice(i,1);
          item[1]='重命名的刀模';
          if (mode==='duplicate') sheets.unshift(item,item);
          if (mode==='move') sheets.splice(1,0,item);
          el.textContent=JSON.stringify(mode==='empty'?[]:sheets);
        },mode);
        await open();
        await view('favorites');
      };
      for (const mode of ['empty','missing','duplicate']) {
        await changePack(mode);
        assert(await rows.first().locator('button').isDisabled());
        assert.match(await rows.first().innerText(),/重新选款/);
        await view('recent');
        assert(await rows.first().locator('button').isDisabled());
        assert.equal((await storage('favorites'))[0],id);
        if (mode==='duplicate') {
          await view('all');
          await search('重命名的刀模');
          assert(await rows.first().locator('input').isDisabled());
        }
      }
      await changePack('move');
      await rows.first().locator('button').click();
      assert.equal(await p.innerText('#styleName'),'重命名的刀模');
      assert.deepEqual(await storage('recent'),[id]);
      await p.reload();
      await open();
      await view('recent');
      await rows.first().locator('button').click();
      assert.equal(await p.innerText('#styleName'),'卡纸反插盒');
      console.log('Reordered, renamed, duplicated, missing and restored extension sheets OK');
    }

    await p.addInitScript(()=>{
      window.calls=[];
      window.__adobe_cep__={evalScript(src,cb){ window.calls.push(src.split('(')[0]); cb('OK:'); }};
    });
    await p.reload();
    await p.check('#pushDie');
    await p.click('#create');
    await p.waitForFunction(()=>document.querySelector('#pushStatus').textContent.includes('已关联'));
    await open();
    await search('直插');
    await star('1-0').uncheck();
    await view('recent');
    await view('favorites');
    await p.click('#closeCatalog');
    await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(()=>window.calls),['Box31Host.create']);
    assert(await p.isChecked('#pushDie'));
    assert(await p.isDisabled('#undo'));

    await p.evaluate(()=>{
      localStorage.setItem('box31.favorites.v1',JSON.stringify(['12-0','core:hegk:0:schxin=3','core:hegk:0:schxin=3']));
      localStorage.setItem('box31.recent.v1','malformed');
    });
    await p.reload();
    await open();
    await view('favorites');
    assert.match(await p.innerText('#libraryWarning'),/重新选款/);
    assert.equal(await rows.count(),1);
    await choose('1-0');
    assert.equal(await p.inputValue('#opt-schxin'),'3');
    const latest = await p.evaluate(()=>{
      const records=Box31.libraryLists();
      const ids=Box31.families[0].styles.map(s=>'core:fjhxin:'+s.j);
      for (const id of ids) records.used(id);
      records.used(ids[7]);
      return records.lists.recent;
    });
    assert.equal(latest.length,12);
    assert.equal(latest[0],'core:fjhxin:7');
    assert.equal(new Set(latest).size,12);
    assert.equal(latest.at(-1),'core:fjhxin:5');
    assert.deepEqual(await storage('recent'),latest);
    console.log('Incompatible paper, legacy records, duplicate entries and 12-item cap OK');

    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied');}}));
    await p.reload();
    await open();
    await search('反插');
    await star('1-0').check();
    assert.match(await p.innerText('#libraryWarning'),/本次/);
    await view('favorites');
    await choose('1-0');
    assert.equal(await p.inputValue('#opt-schxin'),'1');
    await open();
    await view('recent');
    assert.equal(await rows.count(),1);
    assert.deepEqual(errors,[]);
    console.log('Simulated CEP: no writes on search/favorite/cancel. Session-only fallback OK');
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
