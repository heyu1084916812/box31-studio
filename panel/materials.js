// Stock specifications are local design presets, not a mill specification.
// A thickness lives only in its native die field. The stock/finish identity
// lives alongside it so families sharing a field also share the user's choice.
(function (B) {
  'use strict';
  const white = [255, 255, 255],
    ivory = [239, 235, 222],
    kraft = [192, 148, 96],
    liner = [166, 128, 85];
  const stocks = {};
  function define(id, name, gauge, face, back, sheen = 0.045) {
    stocks[id] = { id, name, gauge, face, back, sheen };
  }
  define('white', '白卡纸 · 350 g/m²', 0.5, white, ivory);
  define('light', '白卡纸 · 250 g/m²', 0.35, white, [245, 242, 231]);
  define('coated', '铜版卡 · 300 g/m²', 0.4, [254, 254, 255], [250, 248, 244], 0.15);
  define('kraft', '牛皮卡 · 350 g/m²', 0.5, kraft, liner, 0.02);
  define('paperE', '白面微坑 · E 瓦', 1.5, [252, 250, 244], liner);
  define('e', '牛皮瓦楞 · E 瓦', 1.5, kraft, liner, 0.02);
  define('whiteE', '白面瓦楞 · E 瓦', 2, [248, 245, 237], liner);
  define('b', '牛皮瓦楞 · B 瓦', 2.5, kraft, liner, 0.02);
  define('whiteB', '白面瓦楞 · B 瓦', 2.5, white, liner);
  define('c', '牛皮瓦楞 · C 瓦', 3.5, kraft, liner, 0.02);
  define('a', '牛皮瓦楞 · A 瓦', 4.5, kraft, liner, 0.02);
  define('be', '双瓦楞 · BE 瓦', 4.5, [212, 177, 126], liner, 0.02);
  define('bc', '双瓦楞 · BC 瓦', 6.5, [207, 171, 117], liner, 0.02);
  define('ab', '双瓦楞 · AB 瓦', 7.5, [207, 171, 117], liner, 0.02);
  define('pe', '复合膜 · 70 μm', 0.07, white, [240, 241, 244], 0.2);
  define('al', '铝箔膜 · 100 μm', 0.1, [238, 242, 248], [184, 190, 199], 0.28);
  define('heavy', '加厚铝箔膜 · 120 μm', 0.12, [229, 233, 240], [174, 181, 190], 0.24);
  define('grey', '裱纸灰板 · 1.5 mm', 1.5, [248, 244, 236], [169, 166, 157], 0.03);
  define('rigid', '裱纸灰板 · 2 mm', 2, [248, 244, 236], [161, 158, 149], 0.03);
  define('cotton', '棉纹纸 · 300 g/m²', 0.47, [250, 246, 236], [244, 240, 231], 0.025);
  define('pearl', '珠光卡 · 320 g/m²', 0.45, [248, 244, 242], ivory, 0.29);
  define('silver', '镭银卡 · 350 g/m²', 0.5, [218, 225, 233], ivory, 0.44);
  define('champagne', '香槟金卡 · 350 g/m²', 0.5, [249, 219, 163], ivory, 0.43);
  define('satin', '柔触哑膜 · 90 μm', 0.09, [248, 245, 241], ivory, 0.09);
  define('pet', '高亮 PET 复合膜 · 85 μm', 0.085, white, [231, 236, 239], 0.39);
  define('mirror', '镜面银膜 · 110 μm', 0.11, [215, 220, 229], [175, 178, 185], 0.58);
  define('bagKraft', '牛皮纸复合膜 · 140 μm', 0.14, kraft, ivory, 0.035);
  const cards = ['white', 'light', 'coated', 'kraft', 'cotton', 'pearl', 'silver', 'champagne'];
  const boards = ['whiteE', 'e', 'whiteB', 'b', 'c', 'a', 'be', 'bc', 'ab'];
  const groups = {
    zzhd1: boards,
    zzhd2: [...cards, 'paperE'],
    board: ['whiteB', ...boards.filter((k) => k !== 'whiteB')],
    filmGauge: ['al', 'pe', 'heavy', 'mirror', 'pet', 'satin', 'bagKraft'],
    kitGauge: [...cards, 'grey', 'rigid'],
  };
  B.gaugeRange = {
    zzhd1: [0.05, 9],
    zzhd2: [0.05, 4],
    board: [1, 9],
    filmGauge: [0.03, 0.5],
    kitGauge: [0.1, 4],
  };
  const keys = [
    'zzhd1',
    'zzhd2',
    'zzhd2',
    'zzhd2',
    'zzhd2',
    'zzhd1',
    'board',
    'filmGauge',
    'kitGauge',
    'zzhd2',
    'filmGauge',
    'zzhd2',
  ];
  for (const [key, ids] of Object.entries(groups)) {
    B.defaults[key + 'Stock'] = ids[0];
    B.defaults[key + 'Finish'] = 'natural';
    B.defaults[key + 'Grain'] = 'vertical';
  }
  // A deliberately simple, opt-in size rule. No payload, strength or load claims.
  function recommended(p, key) {
    const span = Math.max(...B.dimensionKeys(p.slian, p).map((k) => p[k]));
    if (key === 'filmGauge') return span <= 150 ? 'pe' : span <= 300 ? 'al' : 'heavy';
    if (key === 'kitGauge') return span <= 200 ? 'white' : span <= 350 ? 'grey' : 'rigid';
    if (key === 'zzhd2') return span <= 110 ? 'light' : 'white';
    return span <= 220 ? 'whiteE' : span <= 450 ? 'whiteB' : span <= 700 ? 'c' : 'bc';
  }
  const stockKey=p=>keys[p.slian] || B.families[p.slian].gauge;
  function stockOf(p) {
    const key = stockKey(p),
      ids = groups[key],
      selected = p[key + 'Stock'] || ids[0],
      finish = p[key + 'Finish'] || 'natural';
    const stock = stocks[selected === 'auto' ? recommended(p, key) : selected];
    if (!stock || !ids.includes(stock.id)) throw Error('该材质不适用于当前结构。');
    // A tiny, UV-anchored rib signal replaces a second large texture. These
    // illustrative pitches are not flute tooling specifications.
    const flute = boards.includes(stock.id) || stock.id === 'paperE';
    const pitch = flute ? Math.max(3.5, Math.min(9, stock.gauge * 2.2)) : 0;
    const grain = p[key + 'Grain'] || 'vertical';
    return {
      ...stock,
      key,
      fiber:
        stock.id === 'cotton'
          ? 0.195
          : stock.id === 'bagKraft' || stock.id === 'kraft'
            ? 0.15
            : flute ? 0.09 : key === 'filmGauge' ? 0.02
            : ['silver','champagne','coated','pearl'].includes(stock.id) ? 0.04 : 0.078,
      metal: ['al', 'heavy', 'mirror', 'silver', 'champagne'].includes(stock.id),
      selected,
      finish,
      flute,
      pitch,
      grain,
      choices: ids.map((id) => stocks[id]),
      custom: stock.gauge !== p[key],
      sheen: finish === 'matte' ? 0.008 : finish === 'gloss' ? 0.32 : stock.sheen,
    };
  }
  function syncStock(p) {
    const key = stockKey(p);
    if (p[key + 'Stock'] === 'auto') p[key] = stockOf(p).gauge;
    return p;
  }
  function fitStock(p) {
    syncStock(p);
    // A thick left-hinged hanger has an open boundary in the original V3.1
    // calculation. Use its corresponding right-hinged layout, never patch cuts.
    if (p.slian === 2 && [3, 4].includes(p.hegk3) && p.zzhd2 >= 0.8)
      p.kdhxin = { 0: 3, 1: 2, 4: 5 }[p.kdhxin] ?? p.kdhxin;
    return p;
  }
  function chooseStock(p, id) {
    const key = stockKey(p),
      next = { ...p, [key + 'Stock']: id };
    next[key] = stockOf(next).gauge;
    return fitStock(next);
  }
  function changeValue(p, key, value) {
    const gauge = stockKey(p);
    if (key === gauge && p[gauge + 'Stock'] === 'auto') p[gauge + 'Stock'] = stockOf(p).id;
    p[key] = value;
    if (B.families[p.slian].plates) B.resizePlate(p,key);
    return fitStock(p);
  }
  // The catalog owns the individual templates and their allowed fields.
  // Leave artwork, aperture positions, fill level and finish choices alone.
  function sizeCatalog(p,set,l,w,h,gauge){
    const t=p.slian, j=p[B.styleKeys[t]];
    if(t===6){
      if(j===3){
        const end=set('endDepth',0)||h;
        const wing=set('wingDepth',0)||Math.min(h+.8*gauge,w/2-gauge);
        set('endRadius',end/5,Math.min(10,(w-gauge)/2));
        set('wingRadius',wing/10,Math.min(5,(h-gauge)/2));
      }else{
        set('glue',Math.max(5*gauge,w/6),Math.min(w*.42,45));
        set('slot',Math.max(3,2*gauge+1),w/4);
        if(j===1)set('overlap',w/9,40);
      }
    }else if(t===7){
      const fin=j===5, short=Math.min(l,w);
      const seal=set('seal',Math.max(fin?5:3,short/30),fin?30:20);
      if(fin){set('finWidth',Math.max(5,l/15),25);return;}
      const hole=p.hang?set('holeY',Math.max(3,w*.04),10)+(p.hang===2?9:6):0;
      const tear=set('tear',Math.max(hole+2,seal+4,p.bagRadius+4,w/10),Math.min(35,w-seal-3));
      const zip=p.zipper?set('zipY',Math.max(tear+2,hole+1,seal+4),w-seal-8):0;
      const edge=zip?zip+set('zipW',Math.max(6,w*.05),Math.min(15,w-zip-seal-1)):seal;
      if(j===2)set('gusset',Math.max(seal,short*.15),Math.min(l/4,(w-edge)/3));
      if(j%3===0)set('doubleCut',Math.max(2,seal),10);
    }else if(t===8){
      const gap=set('clearance',Math.max(.3,gauge*.55),Math.min(2,Math.min(l,w,h)/6));
      const drop=[0,3,12,15].includes(j)?set('lidDrop',0)||h*.7:h;
      if(B.kitBase[j]===1 || j===14)set('sleeveTab',Math.max(3,w*.15),Math.min(25,w-4*gauge-.1));
      if(j===5)set('flapDrop',h*.6,h);
      if(j===8 || j===15)set('thumbRadius',Math.max(1,w/10),Math.min(15,l/3,w/3,drop*.8));
      if(j===9)set('doorGap',Math.max(.2,2*gap),w/3);
      if(j===10)set('beltWidth',Math.max(5,.4*l),l);
      if(j===12)set('cordD',5,Math.min(l/6,h/4,(drop-gauge-gap)/3));
      if(j===13)set('tieWidth',Math.max(2,w/10),Math.min(l/4,w/3));
      if(j===14)set('collarRise',Math.max(2,h*.35),h/2-gauge);
    }else if(t===9){
      set('lap',Math.max(3,l/16),Math.min(10,l/3));
    }else if(t===10){
      const free=(j ? .78 : .65)*w-h;
      set('fromBase',Math.max(Math.ceil(.4*w)/10,free/2),free);
      set('labelGap',Math.max(1,l*.05),5);
    }else if(t===11)set('bandTab',Math.max(3,w*.1),Math.min(25,w-.1));
  }
  function canSize(p){
    return !B.families[p.slian].plates && !(p.slian===8 && p.kitStyle===11);
  }
  // Starting dimensions in mm, constrained by fold clearance and stock.
  // Keep sizing opt-in at the editor boundary: opening a saved dieline,
  // inspecting a field or exporting a drawing must never resize it.
  function sizeValues(p, edited, only) {
    const t=p.slian, j=p[B.styleKeys[t]];
    const [l,w,h]=B.dimensionKeys(t,p).map(k=>p[k]);
    const gauge=p[stockKey(p)], pins=p.sizePins || {};
    const keep=key=>pins[key] || key===edited || (only && only!==key);
    const values={};
    function set(key, target, limit=Infinity){
      const mm=Math.min(Math.round(target*10),Math.floor((limit+1e-8)*10))/10;
      values[key]=keep(key) ? p[key] : Math.max(0,mm);
      return values[key];
    }
    const extra=p.scsjj?p.csjj4:0;
    const lock=(t===1 && [2,5,6].includes(j)) || (t===2 && j===2);
    const safety=(t===0 && [10,11,14,15].includes(j)) || (t===2 && j>=5) || (t===3 && j>=3 && j<=6);
    const pair=(t===0 && [9,11,13,15].includes(j)) || (t===2 && j===6) || (t===3 && [4,6].includes(j));
    if(t>=6){
      sizeCatalog(p,set,l,w,h,gauge);
    }else if(t===0){
      set('bjhd',Math.max(2*gauge,h/12),Math.min(w/5,12));
      set('ckkd',Math.max(gauge+1,h/15),Math.min(8,h/4));
      set('ckss',Math.max(gauge,h/30),Math.min(5,h/6));
    }else if(t===5){
      const glue=set('zkkd',Math.max(5*gauge,w*.23),Math.min(45,w*.45,h*.4));
      set('zkwj',glue/4,h/5);
      set('kckd',Math.max(3,2*gauge+1),w/5);
      set('xgbc',gauge/2);
      set('xwsj',1.5*gauge,w/5);
      set('cgjg',l===w?gauge:0);
      set('cgks',w*.15,20);
      set('cggs',w*.27,35);
    }else{
      const glue=set('zkkd2',Math.max(8,w/4,8*gauge),Math.min(25,w*.42,h*.45));
      set('zkwj2',glue*.4,h*.22);
      if(t===1 || (t===2 && j<5) || (t===4 && !j)){
        const lid=set('gsgd',Math.max(8,w*.267,5*gauge),Math.min(30,h*.38,l*.35));
        set('gsbg',lid/2,Math.min(10,l/6,lid/2));
        set('skkd',lid/2,l*.15);
        set('skgd',Math.max(2,6*gauge),lid/3);
      }
      if(t===1 || t===2 || t===4){
        // The two wings must clear one another on short, deep cartons.
        values.zsjg=keep('zsjg') ? p.zsjg :
          Math.min(0,Math.floor(((l-w)/2-gauge)*10)/10);
        if(t!==4 || !j){
          const edge=Math.min(w*.05,(w/2+values.zsjg)/5);
          for(const k of ['zbss','hbss','zbbg','hbbg','ckkd3'])set(k,edge,5);
          set('ckjg3',2*gauge,Math.min(2,w/10));
        }
      }
      if((t===2 && p.kdhxin<4) || (t===3 && p.sthxin!==2)){
        // Two half-width shoulders invert the centre tongue on deep boxes.
        const round=set('tsbg',3,Math.min(l,w)/10);
        set('tsys',l-w<=2*(round+gauge) ? 1 : 0);
      }
      if(t===3 && j<7){
        set('stkd',l*2/3,Math.min(110,l-4*gauge));
        set('stgd',Math.min(20,w/3),h*.4);
        set('ygbj',w/12,6);
      }
      if(t===4){
        set('kckd5',Math.max(2,6*gauge),w*.15);
        set('ngjg5',w/12,Math.min(h/4,8));
        if(j===2)set('wgjd5',w<50?1:4);
      }
    }
    if(lock || safety || (t===0 && [8,9,12,13].includes(j)) || (t===3 && j===2)){
      const available=(l-(pair?extra:0))/(pair?(safety?6:4):safety?3:2);
      const tongue=set('cskd',l/4,Math.min(40,available,lock?l-p.ckkdd-2*values.skkd-1:Infinity));
      const height=set('csgd',w*.283,Math.min(30,h*.4-gauge,w*.4));
      if(safety){
        set('bxbk',tongue*.5,20);
        set('bxcj',tongue*.2,6);
      }
      set('csbj',tongue/6,Math.min(5,height/3));
      if(lock){
        set('ckgd',Math.max(gauge+1,3),values.gsgd*.45);
        if(p.csk===2)set('cskk4',tongue*.43,tongue+p.ckkdd-1);
      }
    }
    return values;
  }
  function sizeToFit(p, edited) {
    if(!canSize(p) || p.autoSize===false) return p;
    const dims=B.dimensionKeys(p.slian,p), group=dims[0];
    const triggered=!edited || dims.includes(edited) || edited===stockKey(p);
    const values=sizeValues(p,edited);
    if(!triggered && edited in values)p.sizePins={...p.sizePins,[edited]:true};
    if(triggered || (p.sized?.[group] && (edited in values ||
      ['csk','ckkdd','csjj4','scsjj','kdhxin','sthxin','zipper','hang'].includes(edited)))){
      Object.assign(p,values);
      p.sized={...p.sized,[group]:true};
    }
    return p;
  }
  // Keys can be shared by styles that do not offer the same recommendations.
  function manualSizeKeys(p){
    if(!canSize(p) || !p.sizePins || p.autoSize===false)return new Set();
    return new Set(Object.keys(sizeValues(p)).filter(key=>p.sizePins[key]));
  }
  // This also drives the read-only comparison. Never mutate a history
  // snapshot, and keep overrides owned by other templates.
  function restoreSize(p,key) {
    if(!canSize(p))return p;
    const sizePins={...p.sizePins};
    if(key===undefined){
      for(const k of Object.keys(sizeValues(p)))delete sizePins[k];
      return sizeToFit({...p,autoSize:true,sizePins});
    }
    if(!sizePins[key] || p.autoSize===false)return p;
    delete sizePins[key];
    const next={...p,sizePins},group=B.dimensionKeys(p.slian,p)[0];
    // Before the first resize the template still has its original defaults.
    // Use the actual parent values and leave that preset intact.
    const linked=p.sized?.[group];
    const values=sizeValues(next,undefined,linked?undefined:key);
    if(!(key in values))return p;
    next[key]=values[key];
    if(linked){
      const before=sizeValues(p);
      for(const k of Object.keys(values))if(values[k]!==before[k])next[k]=values[k];
    }
    return next;
  }
  Object.assign(B,{sizeToFit,canSize,manualSizeKeys,restoreSize});
  function dieChanged(a, b) {
    return Object.keys(a).some(
      (k) => !/(Stock|Finish|Grain)$/.test(k) && !['windowFilm', 'fillLevel', 'autoSize', 'sizePins', 'sized'].includes(k) && a[k] !== b[k],
    );
  }
  // Specular response rotates with each folded face. This affects rendering only,
  // never the flat artwork, crop masks or engineering paths.
  function surface(stock, frame) {
    const { grain, pitch } = stock;
    const k = pitch ? (2 * Math.PI) / pitch : 0;
    const strength = k ? 0.043 * (frame.texture ?? 1) * Math.min(1, Math.max(0, (frame.s * pitch - 1.8) / 2)) : 0;
    return [grain === 'vertical' ? k : 0, grain === 'horizontal' ? k : 0, strength];
  }
  function sheen(stock, f, frame, side) {
    if (!stock) return 0;
    const h = f.n.reduce(
      (s, n, i) => s + n * frame.half[i],
      0,
    );
    return (
      Math.pow(Math.max(0, Math.min(1, side < 0 ? -h : h)), (stock.sheen > 0.15 ? 18 : 7)/(frame.spread||1)) *
      stock.sheen *
      (side < 0 ? 0.4 : 1)
    );
  }
  Object.assign(B, { stockOf, syncStock, fitStock, chooseStock, changeValue, dieChanged, sheen, surface });
})(globalThis.Box31);
