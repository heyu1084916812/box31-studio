window.Box31.ui.finishes = function (app) {
  'use strict';
  const { $, B, art, host, notice, plan, session, view } = app;
  let inkPoint=null;
  const hexOf=rgb=>'#'+Array.from(rgb.slice(0,3),q=>q.toString(16).padStart(2,'0')).join('').toUpperCase();
  function showInk(){
    const hex=inkColor?hexOf(inkColor):'';
    $('inkSample').style.backgroundColor=hex;
    $('inkHex').value=hex;
    $('inkRGB').textContent=inkColor?'RGB '+Array.from(inkColor.slice(0,3)).join(' '):'等待取色';
    $('toleranceValue').textContent=$('tolerance').value;
  }
  function selectionInfo(){
    const stats=session.model?.effect?.selections?.get(currentFinish().id);
    $('inkResult').textContent=stats?'已选 '+stats.count+' 个色块'+(stats.partial?' · 跨框忽略 '+stats.partial+' 个':''):'';
  }
  $('plan').addEventListener('pointerleave',()=>{$('loupe').hidden=true;});
  $('plan').addEventListener('pointermove',e=>{
    const lens=$('loupe');
    if(picking!=='color'||!session.model?.ready||session.problem||e.buttons){lens.hidden=true;return;}
    const area=$('plan').getBoundingClientRect(),u=e.clientX-area.left,v=e.clientY-area.top;
    const x=Math.floor((u-plan.tx)/plan.s*session.model.atlas.width/session.model.w), y=Math.floor((v-plan.ty)/plan.s*session.model.atlas.height/session.model.h);
    if(x<0||y<0||x>=session.model.atlas.width||y>=session.model.atlas.height){lens.hidden=true;return;}
    const ctx=lens.querySelector('canvas').getContext('2d');
    ctx.imageSmoothingEnabled=false;
    ctx.clearRect(0,0,99,99);
    ctx.drawImage(session.model.atlas,x-5,y-5,11,11,0,0,99,99);
    lens.querySelector('span').textContent=hexOf(ctx.getImageData(49,49,1,1).data);
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeRect(45,45,9,9);
    ctx.strokeStyle='#182957';ctx.lineWidth=1;ctx.strokeRect(45,45,9,9);
    lens.style.left=Math.max(0,u+135>area.width?u-126:u+16)+'px';
    lens.style.top=Math.max(0,Math.min(area.height-136,v-65))+'px';
    lens.hidden=false;
  });
  let maskImage=null, picking='', marquee=null, inkColor=null;
  function activeBoxes(){return additions(currentFinish(),$('region').value);}
  function canAdd(){
    return ['auto','pick','objects'].includes($('region').value) ||
      scopedEdits(currentFinish(),$('region').value).some(e=>e.erase);
  }
  function boxTool(){return $('region').value==='objects'?'objects':'box';}
  function pick(action) {
    picking=action;
    $('loupe').hidden=true;
    marquee=null;
    if (action && session.mode==='fold') app.viewport.setMode(innerWidth<=980?'flat':'both');
    $('plan').classList.toggle('selecting',!!action);
    const layer=currentFinish(), n=activeBoxes().length;
    const removed=scopedEdits(layer,$('region').value).filter(e=>e.erase).length;
    const enabled=canAdd() || n>0,adding=action==='box'||action==='objects';
    if(adding || action==='erase')layer.removing=action==='erase';
    $('pickBox').hidden=!enabled;
    const restore=['text','mask'].includes($('region').value);
    $('boxToolName').textContent=restore?'框选恢复':'框选添加';
    $('pickBox').setAttribute('aria-pressed',adding);
    $('eraseFinish').setAttribute('aria-pressed',action==='erase');
    $('undoErase').disabled=!removed;
    $('undoErase').parentElement.hidden=!removed;
    $('finishTip').textContent='移除操作 '+removed+' 次';
    $('boxCount').parentElement.hidden=!enabled;
    $('boxCount').textContent=n?n+' 个选框':'尚未框选';
    $('undoBox').disabled=!n;
    $('clearBoxes').disabled=!n && !removed;
    $('pickHint').textContent=adding && restore?'拖框恢复本层被移除的部分。':
      action==='erase'?'Ctrl + 左键拖框移除，可连续操作。':
      action==='color'?'点击图稿取色，或改用自动框选。':
      adding?'Ctrl + 左键拖框添加，松手选中完整元素。':
      enabled&&!layer.removing?'Ctrl + 左键拖框添加。':'Ctrl + 左键拖框移除。';
    app.render.schedule();
  }
  const finishFields=['method','region','words','typeface','emSize','letterX','letterY','roughness','relief','tolerance','inkScope'];
  const initial=Object.fromEntries(finishFields.map(k=>[k,$(k).value]));
  const stack = B.createFinishLayers(initial);
  const { layers, current:currentFinish, scopedEdits, additions } = stack;
  let finishFrame = 0;
  function selectedTone(kind){
    return currentFinish().tones.get(B.finishPalettes[kind]) || 0;
  }
  function showTones(){
    const kind=$('method').selectedIndex, palette=B.finishPalettes[kind];
    if(!palette)return;
    const group=$('toneChoices'), tone=selectedTone(kind);
    $('toneLabel').textContent=palette.label;
    $('toneName').textContent=palette.entries[tone].name;
    group.classList.toggle('foil',[1,2,6,7].includes(kind));
    group.replaceChildren();
    palette.entries.forEach(({name,hex},index)=>{
      const swatch=document.createElement('button');
      swatch.title=name;
      swatch.setAttribute('aria-label',name);
      swatch.setAttribute('aria-pressed',index===tone);
      swatch.style.setProperty('--tone',hex);
      swatch.classList.toggle('clear',!index && !group.classList.contains('foil'));
      swatch.onclick=()=>{
        currentFinish().tones.set(palette,index);
        $('toneName').textContent=name;
        for(const button of group.children)button.setAttribute('aria-pressed',button===swatch);
        updateFinish();
      };
      group.append(swatch);
    });
  }
  function toneOf(spec){
    return B.finishPalettes[spec.kind]?.entries[spec.tone];
  }
  function storeFinish() {
    const s=currentFinish();
    for(const k of finishFields) s.values[k]=$(k).value;
    s.spec=processSpec();
  }
  function objectImage(layer) {
    return layer.captured===layer.revision && layer.objects && layer.documentId===art.documentId &&
      session.model && layer.registration===B.registration(session.model) ? layer.objects : null;
  }
  function finishSpecs() {
    storeFinish();
    return layers.map(s=>({...s.spec,hidden:s.hidden,
      image:s.spec.source==='objects'?objectImage(s):s.spec.image}));
  }
  function layerList() {
    const { active } = stack;
    const list=$('finishLayers');
    list.replaceChildren();
    const used=layers.length>1 || !!$('method').selectedIndex;
    $('finishActions').hidden=!used;
    $('raiseFinish').disabled=active===layers.length-1;
    $('lowerFinish').disabled=active===0;
    if (!used) return;
    for (let i=layers.length-1;i>=0;i--) {
      const s=layers[i], name=s.values.method;
      const row=document.createElement('div');
      row.className='finishLayer'+(active===i?' current':'')+(s.hidden?' muted':'');
      const sel=document.createElement('button'), dot=document.createElement('i'), label=document.createElement('span');
      sel.setAttribute('aria-pressed',active===i);
      const src=s.values.region==='auto'?'自动框选 · '+additions(s,'auto').length:s.values.region==='text'?s.values.words:s.values.region==='pick'?'取色':s.values.region==='objects'?'AI 对象':s.file||'蒙版';
      const tone=toneOf(s.spec);
      label.textContent=s.id+' · '+name+(tone?' · '+tone.name:'')+'　'+src;
      sel.title=label.textContent;
      dot.style.setProperty('--finish',tone?.hex||'#d2d8df');
      sel.append(dot,label);
      sel.onclick=()=>{storeFinish();stack.select(i);showCurrentLayer();};
      const mute=document.createElement('button');
      mute.className='text';
      mute.textContent=s.hidden?'显示':'隐藏';
      mute.setAttribute('aria-label',mute.textContent+'第 '+s.id+' 层');
      mute.onclick=()=>{s.hidden=!s.hidden;pick('');updateFinish();};
      row.append(sel,mute);
      list.append(row);
    }
  }
  function updateFinish() {
    storeFinish();
    layerList();
    $('plateSave').hidden=!B.printable(currentFinish().spec);
    if (!finishFrame) finishFrame=requestAnimationFrame(()=>{
      finishFrame=0;
      if (session.model && !session.dirty && !session.problem) { B.finishLayers(session.model,finishSpecs()); selectionInfo(); }
      app.render.schedule();
    });
  }
  function showObjectStatus() {
    const layer=currentFinish();
    $('objectTip').textContent=objectImage(layer)?'已读取 '+layer.documentName+' 的完整对象。修改图稿后请重新读取。':
      layer.objects?'刀线或文档已变化，请核对后重新读取。':'在展开图上框住完整文字、路径或编组。按 AI 图层原位置读取。';
  }
  function controls() {
    $('process').hidden=!$('method').selectedIndex;
    showTones();
    $('roughRow').hidden=[3,4].includes($('method').selectedIndex);
    $('lettering').hidden=$('region').value!=='text';
    $('maskControls').hidden=$('region').value!=='mask';
    $('objectsControls').hidden=$('region').value!=='objects';
    showObjectStatus();
    $('pickControls').hidden=$('region').value!=='pick';
    const src=$('region').value;
    currentFinish().removing=false;
    pick(!$('process').hidden && src==='pick' && !inkColor?'color':'');
    updateFinish();
  }
  function loadLayerFields() {
    const s=currentFinish();
    for(const k of finishFields) $(k).value=s.values[k];
    for(const k of ['roughness','relief']) {
      $(k+'Value').textContent=s.values[k]+'%';
      view[k]=Number(s.values[k])/100;
    }
    inkColor=s.spec?.color||null; maskImage=s.mask||null;
    inkPoint=s.spec?.point||null;
    showInk();
    $('loadMask').textContent=s.file||'选择蒙版文件';
  }
  function showCurrentLayer() {
    loadLayerFields();
    controls();
  }
  // Persist the controls and ordered edits only. Live Illustrator IDs,
  // pending requests and compositor buffers never leave the current session.
  function snapshot(encode) {
    storeFinish();
    return {active:stack.active,layers:layers.map(layer=>{
      const {spec,values,edits,tones,hidden}=layer;
      const objects=values.region==='objects';
      const mask=objects?objectImage(layer):layer.mask;
      if(objects && !mask && additions(layer,'objects').length)
        throw Error('工艺层 '+layer.id+' 的 AI 对象尚未就绪。请等待读取完成，或重新读取、清空选框后再保存。');
      return {
        values:{...values,region:objects?'mask':values.region},
        tones:B.finishPalettes.map(palette=>tones.get(palette)||0),
        hidden, color:spec.color?Array.from(spec.color):null, point:spec.point,
        file:objects?(mask?'AI 对象快照':''):layer.file||'',
        mask:encode(mask,objects),
        edits:edits.filter(edit=>edit.source!=='objects' && (!objects || edit.source!=='mask')).concat(
          objects?scopedEdits(layer,'objects').filter(e=>e.erase).map(e=>({...e,source:'mask'})):[])
      };
    })};
  }
  function restore(saved) {
    layers.length=0;
    for(const entry of saved.layers){
      const layer=stack.add(entry.values);
      Object.assign(layer,{hidden:entry.hidden,edits:entry.edits,mask:entry.mask,file:entry.file,
        spec:{color:entry.color,point:entry.point}});
      entry.tones.forEach((tone,i)=>{if(tone)layer.tones.set(B.finishPalettes[i],tone);});
      loadLayerFields();
      storeFinish();
    }
    stack.select(saved.active);
    showCurrentLayer();
    pick('');
  }
  $('addFinish').onclick=()=>{
    storeFinish();
    if (layers.length===1 && !currentFinish().spec.kind) {
      currentFinish().hidden=false;
      $('method').selectedIndex=1;$('region').value='auto';controls();return;
    }
    stack.add({ method: $('method').options[1].value });
    showCurrentLayer();
  };
  $('deleteFinish').onclick=()=>{
    stack.remove();
    showCurrentLayer();
  };
  for (const [id,d] of [['raiseFinish',1],['lowerFinish',-1]]) $(id).onclick=()=>{
    storeFinish();
    if (stack.move(d)) showCurrentLayer();
  };
  $('eraseFinish').onclick=()=>{
    if(picking==='erase'){currentFinish().removing=false;pick('');}
    else pick('erase');
  };
  $('undoErase').onclick=()=>{stack.undo($('region').value,true);pick(picking);updateFinish();};
  function changeBoxes(clear){
    if(clear)stack.clear($('region').value);
    else stack.undo($('region').value,false);
    if(clear && $('region').value==='pick'){
      inkColor=null;inkPoint=null;showInk();
    }
    if($('region').value==='objects')readObjects();
    pick($('region').value==='pick'&&!inkColor?'color':picking && canAdd()?boxTool():'');updateFinish();
  }
  $('undoBox').onclick=()=>changeBoxes(false);
  $('clearBoxes').onclick=()=>changeBoxes(true);
  $('inkHex').onchange=()=>{
    const value=$('inkHex').value.trim().replace(/^#/,'');
    if(!/^[a-f0-9]{6}$/i.test(value)){showInk();return notice('请输入 6 位十六进制色值。');}
    inkColor=value.match(/../g).map(x=>parseInt(x,16));
    inkPoint=null;$('inkScope').value='all';showInk();pick('');updateFinish();
  };
  $('inkScope').onchange=()=>{
    if($('inkScope').value==='one'&&!inkPoint){inkColor=null;showInk();pick('color');}
    updateFinish();
  };
  $('tolerance').oninput=()=>{showInk();updateFinish();};
  $('pickBox').onclick=()=>{
    if($('region').value==='pick'&&!inkColor){
      $('region').value='auto';controls();
    }else pick(boxTool());
  };
  $('pickInk').onclick=()=>pick('color');
  $('allInk').onclick=()=>{stack.clear($('region').value);pick(inkColor?'':'color');updateFinish();};
  function processSpec() {
    const kind=$('method').selectedIndex;
    return {kind,tone:selectedTone(kind),source:$('region').value,
      id:currentFinish().id,point:inkPoint,single:$('inkScope').value==='one',tolerance:$('region').value==='auto'?24:Number($('tolerance').value),
      color:inkColor,areas:activeBoxes(),edits:scopedEdits(currentFinish(),$('region').value),
      image:$('region').value==='objects'?objectImage(currentFinish()):maskImage,
      roughness:Number($('roughness').value)/100,relief:Number($('relief').value)/100, text:$('words').value, font:$('typeface').value,
      size:Math.max(.5,Math.min(300,Number($('emSize').value))), x:Number($('letterX').value),
      y:Number($('letterY').value)};
  }
  $('quality').onchange=()=>{
    art.quality=Number($('quality').value);
    app.render.refresh();
  };
  for (const id of finishFields.slice(0,7)) $(id).oninput=controls;
  $('pickObjects').onclick=()=>{
    if(activeBoxes().length){readObjects();updateFinish();}
    pick('objects');
  };
  // Coalesce drags while Illustrator is rendering a mask. Each response
  // covers the complete set of boxes and belongs to exactly one layer.
  async function readObjects(){
    const layer=currentFinish(),registration=B.registration(session.model);
    if(layer.registration && layer.registration!==registration){
      layer.objects=null;
      const latest=scopedEdits(layer,'objects').filter(e=>!e.erase).pop();
      layer.edits=layer.edits.filter(e=>e.source!=='objects' || e===latest);
    }
    layer.registration=registration;
    layer.revision=(layer.revision||0)+1;
    if(!additions(layer,'objects').length){
      layer.objects=null;
      showObjectStatus();
      return;
    }
    layer.sourceSheet=session.model;
    if(layer.reading)return;
    layer.reading=true;
    try{
      while(layers.includes(layer)&&additions(layer,'objects').length){
        const revision=layer.revision,boxes=additions(layer,'objects'),source=layer.sourceSheet;
        if(layer===currentFinish())$('objectTip').textContent='正在读取 AI 对象…';
        try{
          const image=new Image(), expected=art.documentId, artwork=art.image;
          const result=await host.capture('objects',source,'',app.sync.token,boxes.length===1?boxes[0]:boxes,expected);
          image.src=result.url;
          await image.decode();
          if(!layers.includes(layer))return;
          if(layer.revision!==revision)continue;
          if(!session.model||session.dirty||layer.registration!==B.registration(session.model))throw Error('刀模已改变，请重新框选。');
          if((art.documentId!==expected || art.image!==artwork) && art.documentId!==result.id)
            throw Error('取图来源已变化，请重新框选。');
          art.documentId=layer.documentId=result.id;
          layer.documentName=result.name;
          layer.objects=image;
          layer.captured=revision;
          if(layer===currentFinish())showObjectStatus();
        }catch(e){
          if(layer.revision!==revision)continue;
          layer.objects=null;
          if(layer===currentFinish())$('objectTip').textContent=e.message;
          notice(e.message);
        }
        updateFinish();
        break;
      }
    }finally{layer.reading=false;layer.sourceSheet=null;}
  }
  $('loadMask').onclick=()=>$('mask').click();
  $('mask').onchange=async e=>{
    const layer=currentFinish();
    const file=e.target.files[0];
    if(!file) return;
    e.target.value='';
    const url=URL.createObjectURL(file);
    try {
      const im=new Image();
      im.src=url;
      await im.decode();
      if(!im.naturalWidth || im.naturalWidth*im.naturalHeight>8e7) throw Error();
      if (!layers.includes(layer)) return;
      layer.file=file.name;
      layer.mask=im;
      if(layer===currentFinish()){maskImage=im;$('loadMask').textContent=file.name;}
      else if(layer.values.region==='mask')layer.spec.image=im;
      updateFinish();
    } catch { notice('请使用有效的黑白蒙版，像素总数不超过 8000 万。'); }
    finally { URL.revokeObjectURL(url); }
  };
  function exportSheet() {
    if (!art.quality || art.quality===3000) return session.model;
    const sheet=B.prepare(B.sketch(session.params),{...art,quality:3000});
    return sheet;
  }
  $('plateSave').onclick=async ()=>{
    if(session.dirty) app.render.paint();
    if(!session.model?.ready || !B.printable(processSpec()) || session.problem || $('export').disabled) return;
    try {
      const sheet={...exportSheet()};
      const spec=processSpec();
      const {mask}=B.finishPlate(sheet,spec);
      // The print channel is red. Neither the preview slopes nor alpha are coverage.
      let ink=0;
      while(ink<mask.data.length && !mask.data[ink])ink+=4;
      if(ink===mask.data.length)return notice('本层没有可加工区域，请检查选框、位置或蒙版。');
      const kind=$('method').value+'_层'+spec.id+'_'+toneOf(spec).name+'_'+B.fmt(sheet.w)+'x'+B.fmt(sheet.h)+'mm';
      await host.save(B.blackPlate(sheet),B.exportName(sheet,kind,plan)+'.png');
    } catch(e) { notice(e.message); }
  };
  // Return true for a point sample. A drag continues through pointer capture.
  function beginSelection(e, el, area, drag) {
    if(e.ctrlKey && (!picking || picking==='color')){
      const layer=currentFinish();
      drag.restorePick='';
      // Commit a new layer only after a real drag. A click or Esc is harmless.
      drag.quick=$('process').hidden || layer.hidden ||
        (!layer.removing && ['mask','text'].includes($('region').value));
      if(drag.quick){
        picking='quick';
        $('plan').classList.add('selecting');
      }else if(layer.removing && !picking)pick('erase');
      else if($('region').value==='pick' && !inkColor){
        $('region').value='auto';
        controls();
        pick('box');
      }else pick(boxTool());
    }
    if (picking) {
      const x=(e.clientX-area.left-plan.tx)/plan.s, y=(e.clientY-area.top-plan.ty)/plan.s;
      if(picking==='color') {
        const ctx=el.getContext('2d');
        ctx.save();
        ctx.resetTransform();
        const hit=ctx.isPointInPath(session.model.clip,x,y,'evenodd');
        ctx.restore();
        if(!hit){notice('请在刀模印刷区域内取色。');return true;}
        inkPoint=[x,y];
        const { atlas, w, h } = session.model;
        inkColor=atlas.getContext('2d').getImageData(x*atlas.width/w,y*atlas.height/h,1,1).data;
        showInk();
        pick(activeBoxes().length?'box':'');
        updateFinish();
        return true;
      }
      marquee=[x,y,0,0];
    }
    return false;
  }
  function moveSelection(e, el) {
    const area=el.getBoundingClientRect();
    marquee[2]=(e.clientX-area.left-plan.tx)/plan.s-marquee[0];
    marquee[3]=(e.clientY-area.top-plan.ty)/plan.s-marquee[1];
  }
  function endSelection(e, el, drag) {
    if (!marquee) return;
    if(e.type==='pointerup'){
      moveSelection(e, el);
      if(Math.min(Math.abs(marquee[2]),Math.abs(marquee[3]))*plan.s>=3){
        const areaBox=marquee;
        if(drag.quick){
          $('addFinish').click();
          app.sidebar.openSection('finishing');
        }
        stack.record($('region').value,areaBox,picking==='erase');
        if(picking!=='erase'){
          $('inkScope').value='all';
          if(picking==='objects')readObjects();
        }
        updateFinish();
      }
    }
    pick(drag.restorePick ?? picking);
  }
  function cancelSelection() {
    if (!picking) return false;
    pick('');
    return true;
  }
  return {
    snapshot,restore,finishFields,
    selectionInfo,
    get picking() { return picking; },
    get marquee() { return marquee; },
    pick,
    finishSpecs,
    updateFinish,
    showObjectStatus,
    processSpec,
    exportSheet,
    beginSelection,
    moveSelection,
    endSelection,
    cancelSelection,
  };
};
