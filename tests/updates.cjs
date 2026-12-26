'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(path.join(require('node:child_process').execSync('npm root -g').toString().trim(),
  '@playwright/cli/node_modules/playwright'));
const dir = 'tests/results/updates';
const url = file=>pathToFileURL(path.resolve(file)).href;
const html = process.argv[2] || '盒型工作台.html';
fs.mkdirSync(dir,{recursive:true});

(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    for (const [width,height] of [[310,480],[360,880],[1320,855]]) {
      const p = await browser.newPage({viewport:{width,height},colorScheme:'light'});
      p.setDefaultTimeout(6000);
      const errors = [];
      p.on('pageerror',e=>errors.push(e.message));
      const shot = name=>p.screenshot({path:dir+'/'+width+'-'+name+'.png',animations:'disabled'});
      const ready = async file=>{
        await p.goto(url(file));
        await p.waitForFunction(()=>document.querySelector('#metrics')?.textContent.includes('374.5'));
        await p.evaluate(()=>document.fonts.ready);
        await p.waitForTimeout(600);
      };
      await ready(html);
      assert.equal(await p.locator('#updateInfo').isVisible(),false);
      await shot('after');
      if (process.env.BOX31_COMPARE && fs.existsSync(dir+'/before.html')) {
        await ready(dir+'/before.html');
        await shot('before');
      }
      await p.addInitScript(()=>{
        const version=()=>document.title.split(' · ').pop();
        window.calls=[];
        window.__adobe_cep__={getSystemPath:()=> 'file:///C:/Test%20User/Roaming'};
        window.cep={
          process:{createProcess(...args){
            window.calls.push(args);
            window.statusData={id:'check'+calls.length,from:version(),version:'99.1.2',
              state:['offline','unpublished','ready'][calls.length-1],catalog:true,notes:'新刀模 <img src=x> 测试'};
            return {err:0};
          }},
          fs:{
            stat:name=>({err:name.endsWith('/Box31.exe')?0:3}),
            readFile:name=>{
              if(name.endsWith('/status.json')&&window.statusData)return {err:0,data:JSON.stringify(statusData)};
              if(name.endsWith('/catalog.json')){
                const refs=JSON.parse(document.getElementById('referenceData').textContent||'[]');
                const sample=['新建分类','新刀模001',[['cut',0,0,20,0],['cut',20,0,20,30],['cut',20,30,0,30],['cut',0,30,0,0]]];
                return {err:0,data:JSON.stringify({version:'99.1.2',refs:refs.concat([sample]),rigs:{}})};
              }
              return {err:3};
            }
          }
        };
      });
      await ready(html);
      await p.locator('#library').click();
      await p.locator('#closeCatalog').click();
      const before=await p.locator('#metrics').textContent();
      await p.locator('#help').click();
      await p.waitForFunction(()=>document.getElementById('updateMessage').textContent.includes('离线')).catch(async e=>{
        console.log(errors, await p.evaluate(()=>[window.calls,window.statusData,window.BoxHost?.active,document.getElementById('updateInfo')?.outerHTML]));
        throw e;
      });
      assert.deepEqual(await p.evaluate(()=>calls),[['C:\\Test User\\Roaming\\Box31\\Updates\\Box31.exe','--panel']]);
      const button = p.locator('#checkUpdate');
      await button.focus();
      assert(await button.evaluate(el=>el===document.activeElement));
      await button.press('Enter');
      assert(await button.isDisabled());
      await shot('checking');
      await p.waitForFunction(()=>document.getElementById('updateMessage').textContent.includes('公开版本'));
      await button.click();
      await p.waitForFunction(()=>document.getElementById('updateMessage').textContent.includes('已下载'));
      assert(await button.isEnabled());
      assert.equal(await p.locator('#updateMessage img').count(),0);
      assert(await p.locator('#guide').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await shot('ready');
      await p.locator('#dismiss').click();
      await p.locator('#library').click();
      assert(await p.evaluate(()=>Box31.families.at(-1).styles.at(-1).label==='新刀模001'));
      await p.locator('#closeCatalog').click();
      assert.equal(await p.locator('#metrics').textContent(),before);
      assert(await p.evaluate(()=>{
        // Refuse a reordered catalog before mutating the current lookup tables.
        const B=Box31, old=B.families.slice(), labels=B.options.slian.slice();
        const sheets=old.filter(f=>f.plates).flatMap(f=>f.styles.map(s=>s.sheet));
        try {
          B.installPlates(sheets.length>1 ? sheets.reverse() : [],{},true);
          return false;
        } catch (e) {
          return e.message.includes('刀模顺序') && old.every((f,i)=>B.families[i]===f) &&
            labels.every((label,i)=>B.options.slian[i]===label);
        }
      }));
      await p.locator('#library').click();
      await p.locator('#query').fill('新刀模001');
      assert.equal(await p.locator('#templates .template').count(),1);
      await p.locator('#closeCatalog').click();
      assert.equal(await p.locator('#metrics').textContent(),before);
      assert.deepEqual(errors,[]);
      await p.close();
    }
    console.log('Updates: simulated CEP, offline, focus, pending, safe notes, live catalog and unchanged drawing OK');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
