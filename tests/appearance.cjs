const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(require('node:child_process').execSync('npm root -g').toString().trim(),
  '@playwright/cli/node_modules/playwright'));
const url = pathToFileURL(path.resolve(process.argv[2] || 'panel/index.html')).href;
fs.mkdirSync('tests/results', { recursive:true });

(async () => {
  const browser = await chromium.launch({ channel:'chrome', headless:true });
  try {
    const errors = [];
    const p = await browser.newPage({ viewport:{ width:1320, height:855 }, colorScheme:'light' });
    p.on('pageerror', e=>errors.push(e.message));
    p.setDefaultTimeout(10000);
    const frame = () => p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const theme = () => p.getAttribute('html','data-theme');
    const shot = async name => {
      await p.mouse.move(1,1);
      await frame();
      await p.screenshot({path:'tests/results/appearance-'+name+'.png', animations:'disabled'});
    };
    const option = (name,value) => p.check('#appearanceDialog [name="'+name+'"][value="'+value+'"]');
    const switchTo = async name => {
      await p.click('#sectionLinks [data-section="'+name+'"]');
      await frame();
      assert.equal(await p.getAttribute('[aria-current="location"]','data-section'),name);
    };
    const visibleSections = () => p.evaluate(()=>Array.from(document.querySelectorAll('aside > section'))
      .filter(s=>s.getClientRects().length).map(s=>s.id));
    const saved = async id => {
      await p.click('#export');
      const [download] = await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click('#'+id)]);
      const bytes = fs.readFileSync(await download.path());
      assert(bytes.length>1024);
      return bytes;
    };
    const ready = async () => {
      await p.waitForFunction(()=>document.querySelector('#metrics').textContent.includes('374.5'));
      await frame();
    };
    await p.goto(url);
    await ready();
    assert.equal(await theme(),'light');
    await shot('light');
    const exports = new Map();
    for (const id of ['saveSVG','saveArt','save3D']) exports.set(id,await saved(id));
    await p.emulateMedia({colorScheme:'dark'});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    await shot('dark');
    for (const [id,original] of exports)
      assert((await saved(id)).equals(original),id+' changed after switching themes');
    assert(await p.isDisabled('#undo'));
    console.log('System theme changed. SVG, cropped PNG and folded PNG are byte-identical.');

    // Mirror CEP skin changes without connecting to any Illustrator document.
    await p.addInitScript(()=>{
      window.hostShade=52;
      window.__adobe_cep__={
        getHostEnvironment(){
          const v=window.hostShade;
          if(v===null)throw Error('No host appearance');
          return JSON.stringify({appSkinInfo:{panelBackgroundColor:{color:{red:v,green:v,blue:v}}}});
        },
        addEventListener(name,listener) {
          if(name==='com.adobe.csxs.events.ThemeColorChanged')window.skinChanged=listener;
        },
        evalScript(src){throw Error('Unexpected Illustrator write '+src.slice(0,30));}
      };
    });
    await p.emulateMedia({colorScheme:'light'});
    await p.setViewportSize({width:360,height:880});
    await p.reload();
    await ready();
    assert.equal(await theme(),'dark');
    await shot('dock');
    await p.click('#appearance');
    await shot('preferences');
    assert.match(await p.innerText('#themeHint'),/Illustrator/);
    const skin = v => p.evaluate(value=>{window.hostShade=value;window.skinChanged();},v);
    await skin(215);
    assert.equal(await theme(),'light');
    await skin(44);
    assert.equal(await theme(),'dark');
    await skin(null);
    assert.equal(await theme(),'light');
    await option('theme','dark');
    await skin(221);
    assert.equal(await theme(),'dark');
    await option('browsing','section');
    await p.keyboard.press('Escape');
    assert.deepEqual(await visibleSections(),['die','sizes']);
    await p.reload();
    await ready();
    await skin(220);
    assert.equal(await theme(),'dark');
    assert.deepEqual(await visibleSections(),['die','sizes']);
    console.log('Host appearance, fallback, manual override and saved preferences OK');

    await p.fill('#opt-hzcd2','148');
    await p.click('#basicGroup summary');
    await p.fill('#opt-zkkd2','18');
    await p.click('#extra summary');
    await p.locator('#basicGroup').evaluate(e=>{
      document.querySelector('aside').scrollTop+=e.getBoundingClientRect().top-
        document.querySelector('#sectionLinks').getBoundingClientRect().bottom;
    });
    await shot('params');
    await p.setViewportSize({width:310,height:480});
    await switchTo('materials');
    assert.deepEqual(await visibleSections(),['materials']);
    await p.click('#editGauge');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'opt-zzhd2');
    assert.deepEqual(await visibleSections(),['die','sizes']);
    await p.click('#paramBack');
    assert.deepEqual(await visibleSections(),['materials']);
    assert.equal(await p.evaluate(()=>document.activeElement.id),'editGauge');
    await switchTo('artwork');
    assert.deepEqual(await visibleSections(),['artwork']);
    await switchTo('finishing');
    assert.deepEqual(await visibleSections(),['finishing']);
    await p.selectOption('#method',{index:1});
    await p.click('#findParam');
    await p.fill('#paramQuery','粘口宽度');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'opt-zkkd2');
    assert.equal(await p.inputValue('#opt-zkkd2'),'18');
    for (const width of [280,300,310,360,420,640,660,985,1140,1320]) {
      await p.setViewportSize({width,height:480});
      await frame();
      assert(await p.evaluate(()=>{
        const bar=document.querySelector('#sectionLinks'), panel=document.querySelector('aside');
        const buttons=Array.from(bar.querySelectorAll('button')).filter(b=>b.getClientRects().length);
        return bar.scrollWidth<=bar.clientWidth+1 && panel.scrollWidth<=panel.clientWidth+1 &&
          buttons.every(b=>b.getBoundingClientRect().width>=24 && b.scrollWidth<=b.clientWidth+1);
      }),'section buttons or form overflow at '+width);
    }
    await p.click('#paramBack');
    assert.deepEqual(await visibleSections(),['finishing']);
    assert.equal(await p.locator('#method').evaluate(e=>e.selectedIndex),1);
    await p.click('#appearance');
    await option('browsing','continuous');
    await p.click('#closeAppearance');
    assert.deepEqual(await visibleSections(),['die','sizes','materials','artwork','finishing']);
    assert.equal(await p.inputValue('#opt-hzcd2'),'148');
    await p.click('#undo');
    assert.equal(await p.inputValue('#opt-zkkd2'),'15');
    assert.deepEqual(errors,[]);
    console.log('Section navigation, material shortcut, search return, undo and ten panel widths OK');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
