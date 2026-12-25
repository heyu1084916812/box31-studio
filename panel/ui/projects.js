window.Box31.ui.projects = function(app){
  'use strict';
  const {$,B,host,art,session,view,plan,notice}=app;
  const {structure,parameters,finite,string,requireValue:check,pngSize}=B.project;
  const dialog=$('projectDialog'), status=$('projectStatus');
  const presetKey='box31.presets.v1', optionKey='box31.autosave.v1';
  const lights=['lamp','elevation','keyPower','softness','fillLight','rimLight','ambient','intensity'];
  const controls=['angle','lens','lightPreset','texture','quality',...lights];
  const angles=['yaw','pitch','objectYaw','objectPitch'];
  const maxBytes=160*1024*1024;
  const encoded=new WeakMap();
  const tuple=(value,n)=>Array.isArray(value) && value.length===n && value.every(x=>finite(x));
  const fields=keys=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
  function checkFields(data,keys){
    for(const key of keys){
      const input=$(key), value=data[key];
      check(string(value,input.maxLength>0?input.maxLength:128));
      if(input.tagName==='SELECT')check(Array.from(input.options).some(o=>o.value===value));
      if(input.type==='range' || input.type==='number')
        check(value.trim()!=='' && finite(+value,input.min===''?-100000:+input.min,input.max===''?100000:+input.max));
    }
  }
  function report(message='',error=false){
    status.textContent=message;
    status.classList.toggle('error',error);
    if(message && dialog.open)status.scrollIntoView({block:'nearest'});
  }
  function valid(){
    return session.model?.ready && !session.problem && !session.held && !session.dirty &&
      !document.querySelector('input.invalid') && !B.checkOutput(session.model,plan.bleed).error;
  }
  function ready(){
    if(session.dirty)app.render.paint();
    check(valid(),'请先修正参数，再保存项目。');
  }
  // Assign stable, session-local identities before encoding. An orbit or a
  // dimension edit need not rasterize the same artwork again.
  let serial=0;
  function snapshot(){
    ready();
    const images=[];
    function collect(image,alpha=false){
      if(!image)return null;
      let cache=encoded.get(image);
      if(!cache){cache={id:++serial};encoded.set(image,cache);}
      images.push({image,alpha,cache});
      return images.length-1;
    }
    const patches=Object.entries(art.patches).map(([part,p])=>({part,name:p.name,image:collect(p.image)}));
    const data={...structure(session.params), registration:B.registration(session.model),
      guides:{productName:plan.productName||'',bleed:plan.bleed,lines:plan.lines,dims:plan.dims},
      art:{image:collect(art.image),name:art.image?$('artName').textContent:'',patches,
        enabled:art.enabled,x:art.x,y:art.y,scale:art.scale,fit:art.fit},
      finishes:app.finishes.snapshot(collect),
      camera:{controls:fields(controls),progress:session.progress,axes:view.axes,grid:view.grid,
        angles:angles.map(k=>view[k]),position:view.position.slice(),mode:session.mode}
    };
    B.project.layers(data.finishes,values=>checkFields(values,app.finishes.finishFields));
    const json=JSON.stringify(data);
    // A dock/undock changes the visible panes automatically. It must not
    // replace a previous session's draft with an untouched default box.
    const signature=JSON.stringify({...data,camera:{...data.camera,mode:undefined}})+
      '|'+images.map(({cache,alpha})=>cache.id+(alpha?'a':'')).join(',');
    return {json,images,signature};
  }
  async function encode({image,alpha,cache}){
    const key=alpha?'alpha':'png';
    if(cache[key])return cache[key];
    const canvas=document.createElement('canvas');
    canvas.width=image.naturalWidth||image.width;
    canvas.height=image.naturalHeight||image.height;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0);
    if(alpha){
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='black';
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    canvas.width=canvas.height=1;
    check(blob,'图稿尺寸过大，无法保存图片。');
    const url=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('无法读取图稿。'));
      reader.readAsDataURL(blob);
    });
    pngSize(url);
    cache[key]=url;
    return url;
  }
  async function pack(snap){
    const data=JSON.parse(snap.json);
    data.images=[];
    let total=0;
    for(const item of snap.images){
      const url=await encode(item);
      total+=pngSize(url);
      check(total<=16e7,'项目中的图片过大，请缩小后重试。');
      data.images.push(url);
    }
    const json=JSON.stringify(data);
    check(new Blob([json]).size<=maxBytes,'项目超过 160 MB，请减小图片尺寸。');
    return json;
  }
  function validateStructure(data,preset=false){
    if(data?.extension)app.library.loadExtensions();
    const p=parameters(data);
    if(preset)p.customWindow=null;
    const issue=app.validation.validate(p);
    check(!issue,issue?.message);
    const m=B.sketch(p);
    check(preset || B.registration(m)===data.registration,'刀模与当前版本不匹配，未替换当前项目。');
    const verified=B.checkOutput(m,preset?0:data.guides.bleed);
    check(!verified.error,verified.error);
    return p;
  }
  async function unpack(json){
    let data;
    try {data=JSON.parse(json.replace(/^\uFEFF/,''));}
    catch {throw Error('无法读取项目，请选择保存的 .box31.json 文件。');}
    check(data?.params && data.guides && data.camera && data.art && data.finishes,'项目内容不完整。');
    const params=validateStructure(data);
    const {guides,camera,art:saved,finishes,images}=data;
    check(string(guides.productName,28) && finite(guides.bleed,0,20) && Number.isInteger(guides.bleed*10) &&
      typeof guides.lines==='boolean' && typeof guides.dims==='boolean');
    check(tuple(camera.angles,4) && tuple(camera.position,3) && Math.hypot(...camera.position)<=1.00001 &&
      finite(camera.progress,0,1) && ['both','flat','fold'].includes(camera.mode) &&
      typeof camera.axes==='boolean' && typeof camera.grid==='boolean');
    checkFields(camera.controls,controls);
    B.project.layers(finishes,values=>checkFields(values,app.finishes.finishFields));
    check(string(saved.name,1024) && finite(saved.x,-3000,3000) && finite(saved.y,-3000,3000) &&
      finite(saved.scale,5,600) && typeof saved.enabled==='boolean' &&
      ['fill','contain','cover'].includes(saved.fit) && Array.isArray(saved.patches));
    check(Array.isArray(images) && images.length<=160 && images.reduce((sum,url)=>sum+pngSize(url),0)<=16e7);
    const decoded=[];
    for(const url of images){
      const image=new Image();
      image.src=url;
      try {await image.decode();}catch{throw Error('项目中的图片无法解码。');}
      check(image.naturalWidth*image.naturalHeight===pngSize(url));
      encoded.set(image,{id:++serial,png:url});
      decoded.push(image);
    }
    function picture(i){
      if(i===null)return null;
      check(Number.isInteger(i) && decoded[i]);
      return decoded[i];
    }
    const patches={};
    const parts=new Set(B.families[8].styles.flatMap(style=>B.kitParts(style.j)));
    for(const patch of saved.patches){
      check(parts.has(patch.part) && string(patch.name,1024) && !patches[patch.part] && patch.image!==null);
      patches[patch.part]={name:patch.name,image:picture(patch.image)};
    }
    for(const layer of finishes.layers)layer.mask=picture(layer.mask);
    const artState={image:picture(saved.image),name:saved.name,enabled:saved.enabled,fit:saved.fit,
      scale:saved.scale,x:saved.x,y:saved.y,quality:+camera.controls.quality,patches};
    return {params,artState,finishes,guides,camera};
  }
  function detach(){
    check(!app.sync.busy && !app.sync.linkedDie?.busy && !$('pushDie').disabled,'请等待当前 AI 操作完成。');
    app.playback.stop();
    app.sync.unbind();
    app.sync.endDie('');
    app.finishes.pick('');
  }
  function restore(project){
    detach();
    const {params,artState,guides,camera,finishes}=project;
    app.history.clear();
    session.model=null;
    session.problem='';
    session.params=params;
    app.viewport.resetPlan();
    app.viewport.resetView();
    app.artwork.restore(artState);
    app.sidebar.rebuildSidebar(true);
    $('productName').value=plan.productName=guides.productName;
    $('bleed').checked=!!guides.bleed;
    $('bleedMM').value=guides.bleed||3;
    $('bleed').onchange();
    for(const [button,key] of [['dimensions','dims'],['lines','lines']])
      $(button).setAttribute('aria-pressed',plan[key]=guides[key]);
    for(const id of controls)$(id).value=camera.controls[id];
    for(const id of [...lights,'texture'])$(id).oninput();
    $('lightPreset').value=camera.controls.lightPreset;
    $('lens').onchange();
    angles.forEach((key,i)=>view[key]=camera.angles[i]);
    view.position=camera.position;
    for(const key of ['grid','axes'])$(key).setAttribute('aria-pressed',view[key]=camera[key]);
    app.finishes.restore(finishes);
    app.playback.scrub(camera.progress);
    app.viewport.setMode(camera.mode);
    app.render.refresh();
    app.render.paint();
  }

  // A single local recovery slot. Do not write on startup, restore
  // automatically, or let an older image encode win a later edit.
  let dbPromise, timer, generation=0, previous='', draftFailure='';
  function database(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const request=indexedDB.open('box31.workbench',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('draft');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('本机草稿暂时不可用。'));
    });
    return dbPromise;
  }
  async function draftStore(op,key,value){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('draft',op==='get'?'readonly':'readwrite');
      const store=tx.objectStore('draft');
      let request;
      if(op==='get')request=store.get(key);
      else if(op==='clear')store.clear();
      else {
        store.put(key,'info');
        store.put(value,'data');
      }
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  function label(info){
    $('draftActions').hidden=!info;
    $('draftLabel').textContent=info ? info.title+' · '+new Date(info.time).toLocaleString('zh-CN',{hour12:false}) :
      '仅在本机保留最近一次有效修改，含图稿。';
  }
  function unavailable(reason){
    draftFailure=typeof reason==='string'?reason:'本机草稿无法写入，请用「保存项目」保留修改。';
    if(dialog.open)report(draftFailure,true);
  }
  function auto(){return $('autoDraft').checked;}
  try{$('autoDraft').checked=localStorage.getItem(optionKey)!=='off';}
  catch{$('autoDraft').checked=false;unavailable();}
  function title(){
    const p=session.params,style=B.currentStyle(p);
    const dims=B.dimensionKeys(p.slian,p).map(k=>B.fmt(p[k])).join(' × ');
    return [plan.productName,B.families[p.slian].name,style.label,dims+' mm'].filter(Boolean).join(' · ');
  }
  async function saveDraft(id){
    if(!auto() || !valid() || id!==generation)return;
    let snap;
    try{snap=snapshot();}catch(e){unavailable('已暂停自动保存。'+e.message);return;}
    if(snap.signature===previous){draftFailure='';return;}
    try{
      const info={title:title(),time:Date.now()};
      const json=await pack(snap);
      if(id!==generation || !auto() || !valid())return;
      await draftStore('put',info,json);
      previous=snap.signature;
      draftFailure='';
      label(info);
    }catch{unavailable();}
  }
  function scheduleDraft(){
    clearTimeout(timer);
    const id=++generation;
    if(auto())timer=setTimeout(()=>saveDraft(id),1250);
  }
  $('autoDraft').onchange=()=>{
    try{localStorage.setItem(optionKey,auto()?'on':'off');}
    catch{unavailable();return;}
    if(auto())previous='';
    scheduleDraft();
    report(auto()?'开启后将覆盖本机上一份草稿。':'已暂停自动保存，已有草稿仍可恢复。');
  };
  let pending=null, busy=false;
  function prompt(title,message,button,action){
    pending=action;
    $('pendingTitle').textContent=title;
    $('pendingMessage').textContent=message;
    $('applyProject').textContent=button;
    $('projectHome').hidden=true;
    $('projectConfirm').hidden=false;
    $('cancelProject').focus();
    report();
  }
  function home(){
    pending=null;
    $('projectHome').hidden=false;
    $('projectConfirm').hidden=true;
    report();
  }
  async function run(action){
    if(busy)return;
    busy=true;
    dialog.setAttribute('aria-busy','true');
    report();
    try{await action();}
    catch(e){report(e.message||'操作未完成，请检查项目文件和本机存储。',true);}
    finally{busy=false;dialog.removeAttribute('aria-busy');}
  }
  dialog.oncancel=e=>{if(busy)e.preventDefault();else if(pending){e.preventDefault();home();}};
  $('cancelProject').onclick=home;
  $('applyProject').onclick=()=>run(pending);
  $('closeProject').onclick=()=>{if(!busy)dialog.close();};
  $('clearDraft').onclick=()=>prompt('删除本机草稿？','已保存的项目文件和参数预设会保留。','删除',async()=>{
    clearTimeout(timer);
    generation++;
    await draftStore('clear');
    previous='';
    try{if(valid())previous=snapshot().signature;}catch{/* No valid snapshot yet. */}
    draftFailure='';
    label(null);
    home();
    report('草稿已删除。');
  });
  async function preview(json){
    check(typeof json==='string','找不到草稿，请重新打开项目菜单。');
    const project=await unpack(json);
    const {params,guides}=project;
    const heading=[guides.productName,B.families[params.slian].name,B.currentStyle(params).label].filter(Boolean).join(' · ');
    prompt(heading,'将替换当前方案及撤销记录，并结束 AI 关联。如需保留当前修改，请先取消并保存项目。','确认打开',()=>{
      restore(project);
      dialog.close();
      notice('已打开项目 · 未关联 AI 文档');
    });
  }
  $('restoreDraft').onclick=()=>run(async()=>preview(await draftStore('get','data')));
  $('openProject').onclick=()=>$('projectFile').click();
  $('projectFile').onchange=e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(file)run(async()=>{
      check(file.size<=maxBytes,'项目超过 160 MB。');
      report('正在读取项目…');
      await preview(await file.text());
    });
  };
  $('saveProject').onclick=()=>run(async()=>{
    report('正在打包项目…');
    const name=B.exportName(session.model,'项目',plan)+'.box31.json';
    const json=await pack(snapshot());
    const saved=await host.save(json,name);
    report(saved?(host.active?'已保存项目。':'已生成项目文件，请查看下载记录。'):'已取消保存。');
  });

  function presets(){
    const list=JSON.parse(localStorage.getItem(presetKey)||'[]');
    check(Array.isArray(list),'无法读取本机预设。');
    return list;
  }
  function savePresets(list){
    try{localStorage.setItem(presetKey,JSON.stringify(list));}
    catch{throw Error('无法保存预设，请检查本机存储空间。');}
    listPresets();
  }
  function listPresets(){
    const root=$('presetList');
    root.replaceChildren();
    for(const entry of presets()){
      const row=document.createElement('div'),apply=document.createElement('button'),
        caption=document.createElement('small'),remove=document.createElement('button');
      row.className='row';
      apply.className='applyPreset';
      apply.textContent=entry.name;
      caption.textContent=entry.label;
      apply.append(caption);
      apply.onclick=()=>prompt(entry.name,'替换结构和材质，移除当前导入的开窗并结束 AI 关联。保留图稿、工艺及出血设置。','应用预设',()=>{
        const params=validateStructure(entry.data,true);
        detach();
        app.history.applyParameters(params);
        dialog.close();
        notice('已应用预设，可撤销参数更改。');
      });
      remove.className='text';
      remove.textContent='删除';
      remove.setAttribute('aria-label','删除预设 '+entry.name);
      remove.onclick=()=>prompt('删除「'+entry.name+'」？','当前项目不会改变。','删除',()=>{
        savePresets(presets().filter(item=>item.name!==entry.name));
        home();
      });
      row.append(apply,remove);
      root.append(row);
    }
  }
  $('presetForm').onsubmit=e=>{
    e.preventDefault();
    run(()=>{
      ready();
      const name=$('presetName').value.trim(), list=presets();
      check(name,'请填写预设名称。');
      check(!list.some(item=>item.name===name),'预设名称已存在，请换个名称。');
      const data=structure(session.params,true);
      validateStructure(data,true);
      const p=session.params;
      const dims=B.dimensionKeys(p.slian,p).map(k=>B.fmt(p[k])).join(' × ');
      savePresets([{name,data,label:B.families[p.slian].name+' · '+dims+' mm'},...list]);
      $('presetName').value='';
      report('参数预设已保存到本机。');
    });
  };
  $('projects').onclick=()=>{
    if(session.dirty)app.render.paint();
    home();
    $('projectSheet').textContent=title();
    $('saveProject').disabled=$('savePreset').disabled=!valid();
    try{listPresets();}catch{report('本机预设不可用，仍可打开和保存项目文件。',true);}
    dialog.showModal();
    dialog.scrollTop=0;
    if(!valid())report('请先修正当前参数，再保存项目或预设。',true);
    else if(draftFailure)report(draftFailure,true);
    draftStore('get','info').then(label,unavailable);
  };
  // Record the initial UI before the first edit, without touching saved data.
  function baseline(){
    if(valid())previous=snapshot().signature;
  }
  return {scheduleDraft,baseline};
};
