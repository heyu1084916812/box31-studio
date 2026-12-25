// Portable, versioned project data. Never serialize a live controller or Illustrator binding.
(function(B){
  'use strict';
  const version=1, format='Box31', error='项目数据不完整或数值无效。';
  const finite=(n,min=-100000,max=100000)=>Number.isFinite(n) && n>=min && n<=max;
  const string=(value,max)=>typeof value==='string' && value.length<=max;
  function requireValue(ok,message=error){if(!ok)throw Error(message);}
  function structure(p,preset=false){
    const style=B.currentStyle(p);
    return {format,version,style:style.label,extension:!!style.sheet,
      params:{...p,customWindow:preset?null:p.customWindow}};
  }
  function parameters(data){
    requireValue(data?.format===format && data.version===version,'请选择当前版本支持的盒型工作台项目。');
    const input=data.params, p={...B.defaults};
    requireValue(input && Number.isInteger(input.slian));
    for(const [key,initial] of Object.entries(B.defaults)){
      const value=input[key];
      if(value===undefined && (/^plateStyle/.test(key) || ['sheetWidth','sheetHeight','plateL','plateW','plateH','keepRatio'].includes(key)))continue;
      if(key==='customWindow'){
        requireValue(value===null || (string(value?.registration,512)&&Array.isArray(value.paths)));
      }else if(typeof initial==='string'){
        requireValue(string(value,40));
        if(key.endsWith('Grain'))requireValue(['vertical','horizontal'].includes(value));
        if(key.endsWith('Finish'))requireValue(['natural','matte','gloss'].includes(value));
      }else{
        requireValue(finite(value,-3000,5000));
        if(B.options[key])requireValue(Number.isInteger(value) && value>=0 && value<B.options[key].length);
        const range=B.gaugeRange[key];
        if(range)requireValue(finite(value,...range));
      }
      p[key]=value;
    }
    const style=B.families[p.slian]?.styles[p[B.styleKeys[p.slian]]];
    requireValue(style && style.label===data.style && !!style.sheet===data.extension,
      '找不到匹配的刀模，请检查扩展刀模库和项目版本。');
    requireValue(B.dimensionKeys(p.slian,p).every(key=>finite(p[key],10,style.sheet?5000:3000)));
    for(const t of [0,1,6,7,8])B.stockOf({...p,slian:t});
    p.autoSize=input.autoSize!==false;
    for(const group of ['sizePins','sized']){
      p[group]={};
      for(const [key,value] of Object.entries(input[group]||{})){
        requireValue(Object.prototype.hasOwnProperty.call(B.defaults,key) && typeof value==='boolean');
        p[group][key]=value;
      }
    }
    return p;
  }
  // Limit decoding to locally embedded PNG pixels, including when opening
  // someone else's file. No path resolution, SVG execution or remote URLs.
  function pngSize(url){
    requireValue(typeof url==='string' && url.startsWith('data:image/png;base64,iVBORw0KGgo') && url.length>60,
      '项目图像需要内嵌 PNG 数据。');
    const header=atob(url.slice(22,54));
    const d=new DataView(Uint8Array.from(header,c=>c.charCodeAt(0)).buffer);
    const w=d.getUint32(16),h=d.getUint32(20);
    requireValue(w && h && w<=32767 && h<=32767 && w*h<=8e7,'项目图像尺寸超出范围。');
    return w*h;
  }
  function layers(state,validControl){
    const list=state?.layers;
    requireValue(Array.isArray(list) && list.length<=128 && Number.isInteger(state.active) && list[state.active]);
    const pair=p=>Array.isArray(p) && p.length===2 && p.every(n=>finite(n));
    for(const layer of list){
      requireValue(layer && typeof layer.hidden==='boolean' && string(layer.file,1024));
      validControl(layer.values);
      requireValue(layer.values.region!=='objects');
      requireValue(Array.isArray(layer.tones) && layer.tones.length===B.finishPalettes.length &&
        layer.tones.every((n,i)=>n===0 || (Number.isInteger(n) && B.finishPalettes[i]?.entries[n])));
      requireValue(layer.point===null || pair(layer.point));
      requireValue(layer.color===null || (Array.isArray(layer.color) && [3,4].includes(layer.color.length) &&
        layer.color.every(n=>Number.isInteger(n) && finite(n,0,255))));
      requireValue(Array.isArray(layer.edits) && layer.edits.length<=10000 && layer.edits.every(e=>
        ['auto','text','mask','pick'].includes(e.source) && typeof e.erase==='boolean' &&
        Array.isArray(e.area) && e.area.length===4 && e.area.every(n=>finite(n))));
    }
  }
  B.project={structure,parameters,requireValue,finite,string,pngSize,layers};
})(globalThis.Box31);
