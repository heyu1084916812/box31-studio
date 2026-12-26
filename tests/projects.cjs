const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(path.join(require('child_process').execSync('npm root -g').toString().trim(),'@playwright/cli/node_modules/playwright'));
const url=require('node:url').pathToFileURL(path.resolve(process.argv[2]||'panel/index.html')).href;
for(const k of ['engine','paper','materials','catalog','assembly','contour','drafting','surfaces','fold','plates','rigs','project'])require('../panel/'+k);
const B=Box31,styles=B.families.flatMap(f=>f.styles);
if(fs.existsSync('panel/refs.json')){
  const sheets=require('../panel/refs.json').map(B.referenceSheet);
  const rigs=fs.existsSync('panel/rigs.json')?require('../panel/rigs.json'):{};
  styles.push(...B.installPlates(sheets,rigs).flatMap(f=>f.styles));
}
for(const style of styles){
  const p=B.selectStyle(B.defaults,style,true);
  const data=JSON.parse(JSON.stringify(B.project.structure(p)));
  const next=B.project.parameters(data);
  assert.equal(B.currentStyle(next),style);
  assert.equal(B.svg(B.sketch(next)),B.svg(B.sketch(p)),style.label);
}
console.log('Project parameters and unchanged dielines:',styles.length);
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1340,height:840}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.goto(url);
    const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const pick=async(t,j)=>{
      await p.click('#library');
      await p.selectOption('#category',String(t));
      await p.click('#templates [data-style="'+t+'-'+j+'"]');
      await wait();
    };
    const choose=async(selector,name,text)=>p.setInputFiles(selector,{name,mimeType:'application/json',buffer:Buffer.from(text)});
    const load=async json=>{
      await choose('#projectFile','测试.box31.json',json);
      await p.waitForFunction(()=>!document.querySelector('#projectDialog').hasAttribute('aria-busy'));
    };
    const confirm=async()=>{
      await p.waitForFunction(()=>!document.querySelector('#projectDialog').hasAttribute('aria-busy'));
      assert(await p.isVisible('#projectConfirm'),await p.innerText('#projectStatus'));
      await p.click('#applyProject');
      await p.waitForSelector('#projectDialog',{state:'hidden'});
      await wait();
    };
    const save=async target=>{
      const dl=p.waitForEvent('download');
      await p.click('#saveProject');
      const file=await dl;
      assert.match(file.suggestedFilename(),/\.box31\.json$/);
      if(target)await file.saveAs(target);
      return fs.readFileSync(target||await file.path(),'utf8');
    };
    const image=async(input,name,color)=>{
      await p.setInputFiles(input,{name,mimeType:'image/svg+xml',buffer:Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="80"><rect width="96" height="80" fill="'+color+'"/><circle cx="60" cy="40" r="14" fill="white"/></svg>')});
      await wait();
    };
    await p.fill('#opt-hzcd2','148');
    await p.click('#guides summary');
    await p.fill('#productName','橙汁 01');
    await p.check('#bleed');
    await p.fill('#bleedMM','4.5');
    await p.selectOption('#finish','matte');
    await p.selectOption('#lightPreset','soft');
    await image('#fileInput','logo.svg','#178321');
    await p.waitForSelector('#opt-scale');
    await p.fill('#opt-scale','123');
    await p.selectOption('#fit','cover');
    await p.selectOption('#method',{index:1});
    await p.selectOption('#region','text');
    await p.fill('#words','限定文字');
    await p.click('#toneChoices button:nth-child(3)');
    await p.click('#addFinish');
    await p.selectOption('#method',{index:2});
    await p.selectOption('#region','mask');
    await image('#mask','mask.svg','black');
    await p.waitForFunction(()=>document.querySelector('#loadMask').textContent==='mask.svg');
    await p.selectOption('#angle','front');
    await p.locator('#progress').evaluate(e=>{e.value='76';e.dispatchEvent(new Event('input'));});
    await p.click('#projects');
    await p.fill('#presetName','橙汁小盒');
    await p.click('#savePreset');
    assert.equal(await p.locator('#presetList .row').count(),1,await p.innerText('#projectStatus'));
    await p.waitForSelector('#restoreDraft');
    await p.waitForFunction(()=>document.querySelector('#draftLabel').textContent.includes('橙汁 01'));
    await p.waitForTimeout(1500);
    const sample=path.resolve('tests/results/项目验收/橙汁 01.box31.json');
    const json=await save(sample),project=JSON.parse(json);
    assert.equal(project.images.length,2);
    assert.equal(project.finishes.layers.length,2);
    assert(!json.includes('documentId') && !json.includes('Box31Host'));
    assert(project.images.every(s=>s.startsWith('data:image/png;base64,')));
    const pins=await p.evaluate(()=>localStorage.getItem('box31.presets.v1'));
    assert(!pins.includes('data:image') && !pins.includes('限定文字'));
    await p.reload();
    await p.waitForTimeout(1500);
    assert.equal(await p.inputValue('#opt-hzcd2'),'120');
    await p.click('#projects');
    await p.click('#restoreDraft');
    await confirm();
    assert.equal(await p.inputValue('#opt-hzcd2'),'148');
    assert.equal(await p.inputValue('#productName'),'橙汁 01');
    assert.equal(await p.innerText('#artName'),'logo.svg');
    assert.equal(await p.innerText('#loadMask'),'mask.svg');
    assert.equal(await p.inputValue('#opt-scale'),'123');
    assert.equal(await p.inputValue('#finish'),'matte');
    assert.equal(await p.inputValue('#fit'),'cover');
    assert.equal(await p.inputValue('#lightPreset'),'soft');
    assert.equal(await p.inputValue('#progress'),'76');
    assert.equal(await p.inputValue('#angle'),'front');
    assert.equal(await p.inputValue('#bleedMM'),'4.5');
    assert.equal(await p.locator('#finishLayers .finishLayer').count(),2);
    assert(await p.isDisabled('#undo'));
    await p.click('#projects');
    const again=JSON.parse(await save());
    for(const key of ['images','finishes','art','guides','camera','registration'])assert.deepEqual(again[key],project[key],key);
    await p.click('#closeProject');
    await p.fill('#opt-hzcd2','172');
    await p.click('#projects');
    for(const bad of ['{}','{',JSON.stringify({...project,version:99}),
      JSON.stringify({...project,params:{...project.params,slian:88}}),
      JSON.stringify({...project,guides:{...project.guides,bleed:1.25}}),
      JSON.stringify({...project,images:['https://invalid.example/unsafe.png']}),
      JSON.stringify({...project,registration:'wrong'})]){
      await load(bad);
      assert(await p.isHidden('#applyProject'));
      assert((await p.innerText('#projectStatus')).length);
      assert.equal(await p.inputValue('#opt-hzcd2'),'172');
    }
    await load(json);
    await p.click('#cancelProject');
    assert.equal(await p.inputValue('#opt-hzcd2'),'172');
    await p.click('.applyPreset');
    await confirm();
    assert.equal(await p.inputValue('#opt-hzcd2'),'148');
    assert.equal(await p.innerText('#artName'),'logo.svg');
    await p.click('#undo');
    assert.equal(await p.inputValue('#opt-hzcd2'),'172');
    await p.click('#projects');
    await load(json);
    await confirm();
    assert.equal(await p.inputValue('#opt-hzcd2'),'148');
    await p.click('#projects');
    const paths=[[[45,110],[65,110],[65,130],[45,130]].map(pt=>[pt,pt,pt])];
    const customWindow={registration:project.registration,paths};
    await load(JSON.stringify({...project,params:{...project.params,customWindow}}));
    await confirm();
    await p.locator('#windowGroup').evaluate(el=>el.open=true);
    assert(await p.isHidden('#readOpening'));
    await p.click('#clearOpening');
    assert(await p.isHidden('#clearOpening'));
    await p.click('#projects');
    await p.uncheck('#autoDraft');
    await p.click('#clearDraft');
    await p.click('#applyProject');
    await p.waitForSelector('#draftActions',{state:'hidden'});
    await p.click('#closeProject');
    await p.reload();
    await p.click('#projects');
    assert(!(await p.isChecked('#autoDraft')));
    assert(await p.isHidden('#draftActions'));
    await p.click('#closeProject');
    console.log('Artwork, text and mask layers, draft recovery, presets, undo, malformed files and cancellation OK');
    await pick(8,0);
    await p.click('#parts button');
    await image('#partFile','part.svg','#aa5588');
    await p.waitForFunction(()=>document.querySelector('#parts').textContent.includes('part.svg'));
    await p.click('#projects');
    const kit=await save();
    await p.reload();
    await p.click('#projects');
    await load(kit);
    await confirm();
    assert.match(await p.innerText('#parts'),/part\.svg/);
    if(await p.locator('#referenceData').evaluate(e=>e.textContent.length>2)){
      await p.click('#library');
      await p.click('#toggleRefs');
      await p.fill('#query','362080');
      await p.click('#templates button');
      await p.click('#usePlate');
      await p.fill('#opt-sheetWidth','810');
      await p.click('#projects');
      const plate=await save();
      await p.reload();
      await p.click('#projects');
      await load(plate);
      await confirm();
      assert.equal(await p.inputValue('#opt-sheetWidth'),'810');
      assert.match(await p.innerText('#styleName'),/362080/);
    }
    console.log('Kit artwork and extension library loading OK');
    await p.addInitScript(destination=>{
      window.destination=destination;
      window.calls=[];
      window.__adobe_cep__={evalScript(src,cb){
        window.calls.push(src);
        if(src.startsWith('Box31Host.capture('))return cb('OK:doc-A|test.ai|verified|/tmp/box31_123_456.png');
        setTimeout(()=>cb(src.startsWith('Box31Host.destination(')?'OK:'+window.destination:'OK:'),12);
      }};
      window.cep={fs:{
        writeFile(name,data,encoding){window.saved={name,data,encoding};return {err:0};},
        readFile(){
          const c=document.createElement('canvas'),ctx=c.getContext('2d');
          ctx.fillStyle='white';
          ctx.fillRect(0,0,100,50);
          return {err:0,data:c.toDataURL().split(',')[1]};
        },
        deleteFile(){}
      }};
    },sample);
    await p.reload();
    for(const width of [280,300,310,360,375,420,445,480,650,770,985,1140]){
      await p.setViewportSize({width,height:480});
      await wait();
      assert(await p.evaluate(()=>{
        let edge=0;
        for(const button of document.querySelectorAll('header button')){
          const box=button.getBoundingClientRect();
          if(!box.width)continue;
          if(box.left<edge-.1 || box.right>innerWidth)return false;
          edge=box.right;
        }
        return true;
      }),'toolbar at '+width);
    }
    await p.setViewportSize({width:310,height:480});
    await p.check('#pushDie');
    await p.click('#create');
    await p.waitForFunction(()=>document.querySelector('#pushStatus').textContent.includes('已关联'));
    await p.click('#projects');
    await p.evaluate(()=>{window.destination='';});
    await p.click('#saveProject');
    await p.waitForFunction(()=>document.querySelector('#projectStatus').textContent.includes('已取消保存'));
    assert.equal(await p.evaluate(()=>window.saved),undefined);
    const saveViaCEP=async()=>{
      await p.evaluate(name=>{window.destination=name;window.saved=null;},sample);
      await p.click('#saveProject');
      await p.waitForFunction(()=>!!window.saved);
      const saved=await p.evaluate(()=>window.saved);
      assert.equal(saved.encoding,'UTF8');
      assert.equal(saved.name,sample);
      return JSON.parse(saved.data);
    };
    await saveViaCEP();
    assert(await p.isChecked('#pushDie'));
    const open=async files=>{
      const chooser=p.waitForEvent('filechooser');
      await p.click('#openProject');
      await (await chooser).setFiles(files);
      await p.waitForFunction(()=>!document.querySelector('#projectDialog').hasAttribute('aria-busy'));
    };
    await open([]);
    assert(await p.isHidden('#projectConfirm'));
    await open(sample);
    await p.click('#cancelProject');
    assert(await p.isChecked('#pushDie'));
    assert(!await p.evaluate(()=>calls.some(s=>/^Box31Host\.(release|update)\(/.test(s))));
    await open(sample);
    await confirm();
    assert.equal(await p.inputValue('#progress'),'76');
    assert.equal(await p.inputValue('#bleedMM'),'4.5');
    assert.equal(await p.locator('#finishLayers .finishLayer').count(),2);
    await p.click('#projects');
    const restored=await saveViaCEP();
    for(const key of ['images','finishes','art','guides','registration'])assert.deepEqual(restored[key],project[key],key);
    // The 310 px dock opens a wide split view on its flat tab.
    assert.equal(project.camera.mode,'both');
    assert.deepEqual(restored.camera,{...project.camera,mode:'flat'});
    await p.click('#closeProject');
    await p.fill('#opt-hzcd2','157');
    assert.equal(await p.inputValue('#opt-hzcd2'),'157');
    await p.waitForTimeout(550);
    assert(!(await p.isChecked('#pushDie')));
    assert.equal(await p.evaluate(()=>calls.filter(s=>s.startsWith('Box31Host.release(')).length),1);
    assert.equal(await p.evaluate(()=>calls.filter(s=>s.startsWith('Box31Host.update(')).length),0);
    console.log('Simulated CEP: cancel, Chinese path, two finishes, no write after resize and 12 toolbar widths OK');
    await p.setViewportSize({width:1340,height:840});
    await p.reload();
    await p.selectOption('#method',{index:1});
    await p.selectOption('#region','objects');
    await p.click('#pickObjects');
    const sheet=await p.locator('#plan').boundingBox();
    const x=sheet.x+sheet.width*.5,y=sheet.y+sheet.height*.5;
    await p.mouse.move(x,y);
    await p.mouse.down();
    await p.mouse.move(x+52,y+42,{steps:4});
    await p.mouse.up();
    await p.waitForFunction(()=>document.querySelector('#objectTip').textContent.includes('已读取'));
    await p.click('#projects');
    await p.click('#saveProject');
    await p.waitForFunction(()=>!!window.saved);
    const captured=await p.evaluate(()=>saved.data);
    assert(!captured.includes('doc-A'));
    const copy=JSON.parse(captured),layer=copy.finishes.layers[0];
    assert.equal(layer.values.region,'mask');
    assert.deepEqual(await p.evaluate(async url=>{
      const im=new Image();
      im.src=url;
      await im.decode();
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.drawImage(im,0,0);
      return [1,180].map(x=>Array.from(ctx.getImageData(x,1,1,1).data));
    },copy.images[layer.mask]),[[0,0,0,255],[0,0,0,0]]);
    await p.check('#autoDraft');
    await p.waitForSelector('#restoreDraft');
    const lastValidDraft=await p.innerText('#draftLabel');
    await p.click('#closeProject');
    await p.fill('#opt-hzcd2','178');
    await p.waitForSelector('#plateSave',{state:'hidden'});
    await p.click('#projects');
    await p.waitForFunction(()=>document.querySelector('#projectStatus').textContent.includes('暂停自动保存'));
    assert.equal(await p.innerText('#draftLabel'),lastValidDraft);
    await p.click('#saveProject');
    assert.match(await p.innerText('#projectStatus'),/重新读取/);
    assert.equal(await p.evaluate(()=>saved.data),captured);
    await p.click('#restoreDraft');
    await confirm();
    assert.equal(await p.inputValue('#opt-hzcd2'),'120');
    assert.equal(await p.inputValue('#region'),'mask');
    assert.equal(await p.innerText('#loadMask'),'AI 对象快照');
    assert(await p.isVisible('#plateSave'));
    await p.selectOption('#method',{index:2});
    await p.click('#projects');
    await p.click('#saveProject');
    await p.waitForFunction(()=>document.querySelector('#projectStatus').textContent.includes('已保存项目'));
    const edited=await p.evaluate(()=>JSON.parse(saved.data));
    assert.notEqual(edited.finishes.layers[0].values.method,layer.values.method);
    assert.deepEqual(edited.images,copy.images);
    assert.deepEqual(errors,[]);
    console.log('Static Illustrator mask alpha, stale object rejection and restored black plate OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
