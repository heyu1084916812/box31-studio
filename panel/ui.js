(function (B) {
  'use strict';
  const $ = (id) => document.getElementById(id),
    all = (s) => Array.from(document.querySelectorAll(s)),
    host = window.BoxHost;
  const icons = {
    undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12',
    redo: 'm15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12',
    import: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    download: 'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
    split: 'M3 4h18v16H3zM12 4v16',
    flat: 'M3 8h18v8H3zM8 3h8v18H8z',
    cube: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
    down: 'm6 9 6 6 6-6',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    reset: 'M4 10a8.2 8.2 0 1 1 .6 6M4 4v6h6',
    rotate: 'M4 11c-6 5 2 9 8 9s14-4 8-9M8 16l4 4-4 3M12 2v11m-4-7 4-4 4 4',
    ruler: 'm3 15 12-12 6 6L9 21zM7 11l2.5 2.5M10 8l2 2m1-5 2.5 2.5',
    layers: 'm3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5',
    fit: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 8h8v8H8z',
    expand: 'M14 3h7v7m0-7-8 8M3 14v7h7m-7 0 8-8',
    image: 'M3 4h18v16H3zM3 16l6-6 7 7 3-3 2 2M15 8h1',
    capture: 'M8 3H3v5M3 16v5h5m8 0h5v-5m0-8V3h-5M7 7h10v10H7z',
    orbit:
      'M22 12c0 3-5 5-10 5S2 15 2 12s5-5 10-5 10 2 10 5ZM12 2c3 0 5 5 5 10s-2 10-5 10-5-5-5-10S9 2 12 2Z',
    play: 'M7 4v16l13-8z',
    pause: 'M6 4h4v16H6zM15 4h4v16h-4z',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 2.8m0 3v.1',
    close: 'M6 6l12 12M6 18 18 6',
  };
  function icon(el, id) {
    const prev = el.querySelector(':scope > svg');
    if (prev) prev.remove();
    if (!el.textContent.trim() && el.title) el.setAttribute('aria-label', el.title);
    const size = id === 'down' ? 14 : 16;
    el.insertAdjacentHTML(
      'afterbegin',
      `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play', 'pause'].includes(id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[id]}"/></svg>`,
    );
  }
  all('[data-icon]').forEach((el) => icon(el, el.dataset.icon));
  let p = { ...B.defaults, slian: 1, autoSize:true },
    m,
    problem = '',
    mode = 'both',
    lastWide = 'both',
    art = { patches: {}, enabled: true, sample: true, image: null, x: 0, y: 0, scale: 100, fit: 'fill' },
    progress = 1;
  const plan = { x: 0, y: 0, z: 1, lines: true, dims: true, bleed: 0 },
    view = { ...B.preset('product'), lens:Number($('lens').value),grid:true,axes:true,position:[0,0,0],pivot:false, objectYaw:0, objectPitch:0, panX:0,panY:0, wide: false, z: 1, x: 0, y: 0 };
  let fitKey = null;
  const history = [],
    future = [];
  let toastTimer,
    scheduled = false,
    playing = false,
    spinning = false,
    anim = 0,
    dirty = true;
  function notice(text) {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('toast').hidden = true), 4200);
  }
  function checkpoint(geometry = true) {
    if (geometry) changedDie();
    history.push({ ...p });
    if (history.length > 70) history.shift();
    future.length = 0;
    buttons();
  }
  function buttons() {
    $('undo').disabled = !history.length;
    $('redo').disabled = !future.length;
  }
  const sidebar = document.querySelector('aside');
  const shortcuts = all('#sectionLinks button');
  let sectionTarget;
  function markSection() {
    const edge = $('sectionLinks').getBoundingClientRect().bottom + 5;
    if (sectionTarget && Math.abs(sidebar.scrollTop-sectionTarget.scroll)>1) sectionTarget=null;
    const atEnd = sidebar.scrollTop>0 && sidebar.scrollTop + sidebar.clientHeight >= sidebar.scrollHeight - 1;
    const current = sectionTarget?.button || shortcuts.slice().reverse().find((b) =>
      atEnd || $(b.dataset.section).getBoundingClientRect().top <= edge);
    for (const b of shortcuts) b.setAttribute('aria-current', b === (current || shortcuts[0]) ? 'location' : 'false');
  }
  for (const b of shortcuts) b.onclick = () => {
    sidebar.scrollTop += $(b.dataset.section).getBoundingClientRect().top -
      $('sectionLinks').getBoundingClientRect().bottom;
    sectionTarget={button:b,scroll:sidebar.scrollTop};
    markSection();
  };
  sidebar.addEventListener('focusin', e=>{
    if (e.target.closest('section')) {
      sectionTarget={button:shortcuts.slice().reverse().find(b=>$(b.dataset.section).contains(e.target))||shortcuts[0],
        scroll:sidebar.scrollTop};
      markSection();
    }
  });
  sidebar.addEventListener('scroll', markSection, {passive:true});
  // Rebuilding the form can temporarily shrink the scroll range to zero.
  // Restore the control under the pointer, even if other rows came and went.
  function rebuildSidebar(reset) {
    const active = document.activeElement;
    const id = sidebar.contains(active) && active.id;
    const y = id && active.getBoundingClientRect().top;
    const scroll = sidebar.scrollTop;
    form();
    const next = id && $(id);
    if (reset) { sectionTarget=null; sidebar.scrollTop = 0; }
    else if (next && next.getClientRects().length) {
      if (active !== next) next.focus({ preventScroll: true });
      sidebar.scrollTop += next.getBoundingClientRect().top - y;
    } else sidebar.scrollTop = scroll;
    markSection();
  }
  function applyParameters(next, record = true, reset = false) {
    const geometry = B.dieChanged(p, next),
      switched = B.currentStyle(p) !== B.currentStyle(next);
    if (record) checkpoint(geometry);
    else if (geometry) changedDie();
    const old = p;
    p = next;
    if (switched || reset) {
      stop();
      resetView();
      resetPlan();
    }
    rebuildSidebar(switched || reset);
    if (switched) pick('');
    if (switched && B.currentStyle(p).sheet) scrub(1);
    if (old.kdhxin !== p.kdhxin && p.slian === 2 && p.zzhd2 >= 0.8 && [3, 4].includes(p.hegk3))
      notice('厚板吊孔已改用可闭合的右盖方向。');
    if (geometry || dirty || !m || old.fillLevel !== p.fillLevel || old.windowFilm !== p.windowFilm) refresh();
    else {
      // Tint/finish changes reuse the uploaded sheet and keep AI capture bound.
      m.p = m.plate && m.pouch ? {...p,bagW:m.dims[0],bagH:m.dims[2],seal:m.p.seal,hang:0,zipper:0} : m.pouch?.fin ? { ...p, zipper:0,hang:0,tear:0,bagRadius:0 } : { ...p };
      m.stock = B.stockOf(p);
      schedule();
    }
  }
  function travel(src, dst) {
    if (!src.length) return;
    dst.push(p);
    applyParameters(src.pop(), false);
    buttons();
  }
  $('undo').onclick = () => travel(history, future);
  $('redo').onclick = () => travel(future, history);
  $('reset').onclick = () => {
    // Reset the editable structure, not a different stock/dimension group or the artwork.
    const next = { ...p, customWindow:null, sizePins:{}, sized:{}, autoSize:true },
      stock = B.stockOf(p);
    for (const input of document.querySelectorAll('aside [id^="opt-"]')) {
      const key = input.id.slice(4);
      if (key in B.defaults) next[key] = B.defaults[key];
    }
    for (const suffix of ['Stock', 'Finish', 'Grain'])
      next[stock.key + suffix] = B.defaults[stock.key + suffix];
    const current=B.currentStyle(p);
    if (current.sheet) B.resetPlate(next,current);
    if (p.slian===9 || p.slian===10) next[B.styleKeys[p.slian]]=-1;
    applyParameters(B.selectStyle(next, B.currentStyle(p)), true, true);
  };
  const custom = {
    zzhd1: '纸张厚度',
    schxin: '盒盖方向',
    sthxin: '盒底样式',
    kdhxin: '盒盖与盒底',
    hzkc: '开窗',
    hzkc2: '开窗',
    tsgdzd: '凸舌高度模式',
    tssl: '凸舌数量',
    tsys: '凹舌样式',
    stco: '提扣样式',
    slxw: '箱尾样式',
    kcys: '开槽样式',
    zjyj: '开孔转角',
    kksl: '开孔数量',
    csk: '插孔样式',
    scsjj: '双扣间距',
    cskd: '插舌宽度',
    csgd: '插舌高度',
    ckgd: '插孔高度',
    llhd: '拉链厚度',
    lckd: '链齿宽度',
    tsgd: '凸舌高度',
    tsjg2: '顶盖加高',
    cmst: '翼盖侧边',
    csjj4: '双扣间距',
    zdsd: '孔宽模式',
    kkkd: '开孔宽度',
    ckkd: '插扣宽度',
    yssy: '盖舌位置',
    stgdd: '手提高度',
    x: '水平偏移',
    y: '垂直偏移',
    scale: '缩放 %',
  };
  let selected = '',
    mark = null,
    markModel = null,
    clearHint;
  function identify(key = '', linger = false) {
    clearTimeout(clearHint);
    selected = key;
    mark = null;
    markModel = null;
    if (linger) clearHint = setTimeout(() => identify(), 2400);
    schedule();
  }
  function updateInspection() {
    const input = selected && $('opt-' + selected);
    if (!input || problem || !m) {
      mark = null;
    } else if (markModel !== m || mark?.key !== selected) {
      mark = B.inspect(m, selected);
      markModel = m;
    }
    for (const tag of all('.inspect')) {
      tag.hidden = !mark || (!mark.used && ['hzkc','hzkc2'].includes(selected));
      if (mark) {
        const label = input.parentElement.firstChild.nodeValue.replace(/ (?:%|mm)$/, '');
        const value =
          input.tagName === 'SELECT'
            ? input.selectedOptions[0].textContent
            : B.fmt(Number(input.value)) + (['scale','fillLevel'].includes(selected) ? ' %' : ['zbss','hbss','ngjd5','wgjd5','ygjd'].includes(selected) ? '°' : ' mm');
        tag.textContent = label + ' · ' + (mark.used ? value : '当前样式未使用');
      }
    }
    const phase = m && !problem ? B.stage(m, progress) : '';
    const label = m && !problem ? B.foldPhase(m, progress) : '';
    const bottomView = ['under', 'bottom'].includes($('angle').value);
    const showLabel = !!label && (!phase || (!bottomView && progress >= 0.48));
    $('foldPhase').hidden = !showLabel;
    $('foldPhase').textContent = label;
    $('checkBottom').hidden = !phase;
    $('checkBottom').textContent = showLabel && phase ? '看盒底' : phase;
    $('checkBottom').setAttribute(
      'aria-label',
      ($('angle').value === 'under' ? '返回产品视角' : '斜看盒底') + ' · ' + phase,
    );
    $('checkBottom').setAttribute('aria-pressed', $('angle').value === 'under');
    $('checkBottom').title = $('angle').value === 'under' ? '返回产品视角' : '斜看盒底 · ' + phase;
  }
  B.options.ygbr=['关闭','自动避让'];
  B.tips.zsjg='防尘翼以盒宽的一半为基准，正数加长，负数缩短。';
  B.tips.ygbr='防尘翼伸入插锁范围时，按舌宽和舌高让出缺口。';
  function syncSizing(){
    $('sizing').hidden=!B.canSize(p);
    if($('sizing').hidden)return;
    $('autoSize').checked=p.autoSize!==false;
    for(const el of $('sizes').querySelectorAll('[id^="opt-"]')){
      const key=el.id.slice(4);
      if(document.activeElement!==el && !el.classList.contains('invalid'))el.value=p[key];
      const pinned=!!p.sizePins?.[key] && p.autoSize!==false;
      el.parentElement.classList.toggle('pinned',pinned);
      el.title=pinned?'手动设置，改尺寸时保留。点「重新推荐」可恢复自动计算。':'';
    }
    if($('dust').hidden)return;
    for(const key of ['zbss','hbss','zbbg','hbbg']){
      const el=$('opt-'+key);
      if(el)el.parentElement.hidden=p.hzkd2<31;
    }
    const height=p.hzkd2/2+p.zsjg;
    $('dustHeight').textContent='翼高 '+B.fmt(height)+' mm';
    const notch=height-(p.hzcd2-p.cskd)/2>1e-8;
    $('wingNote').textContent='翼高 = 盒宽一半 + 增减量。'+
      (p.hzkd2<31 && $('opt-zbss')?'窄翼的斜边角度与半径由刀模确定。':'')+(!$('opt-ygbr')?'':
      !notch?'当前未伸入插锁范围。':!p.ygbr?'已关闭避让，可能与插锁干涉。':
      '已避让插锁。舌宽决定缺口深度，舌高决定横向位置。');
  }
  $('autoSize').onchange=()=>{
    const next={...p,autoSize:$('autoSize').checked};
    applyParameters(B.sizeToFit(next));
  };
  $('fitSize').onclick=()=>applyParameters(B.sizeToFit({...p,autoSize:true,sizePins:{}}));
  function field(group, key, label, wide = false, source = p) {
    const lab = document.createElement('label');
    lab.textContent = label || custom[key] || B.labels[key] || key;
    if (wide) lab.className = 'wide';
    if (B.tips[key]) lab.title = B.tips[key];
    const values = B.options[key],
      el = document.createElement(values ? 'select' : 'input');
    el.id = 'opt-' + key;
    if (values) {
      values.forEach((name, i) =>
        el.add(new Option(name === '锁扣吊孔-无' ? '常规（无锁扣、吊孔）' : name, i)),
      );
      el.onchange = () => {
        applyParameters(B.sizeToFit(B.changeValue({ ...p }, key, Number(el.value)),key));
        identify(key, true);
      };
    } else {
      el.type = 'number';
      el.min =
        key === 'windowX' || key === 'windowY' ? -3000 : key === 'ckkdd'
          ? -10
          : source === art && key !== 'scale'
            ? -3000
            : B.dimensionKeys(p.slian, p).includes(key)
              ? 10
              : key === 'scale'
                ? 5
                : 0;
      el.max = key === 'scale' ? 600 : key === 'fillLevel' ? 100 : 3000;
      el.step =
        (source === p && p.slian >= 6) || ['windowX', 'windowY', 'zzhd1', 'zzhd2', 'xgbc', 'xwsj', 'ckkdd', 'ckgd'].includes(key)
          ? 0.1
          : 1;
      if(key==='zsjg')el.min=-3000;
      if(source===p && p.slian<=5 && ['basic','advanced','wingFields'].includes(group))el.step=.1;
      if (key==='bandH') el.step=.001;
      if (source===p && B.currentStyle(p).sheet && B.dimensionKeys(p.slian,p).includes(key)) {
        el.classList.add('plateDimension');
        el.step=.001;
        el.max=5000;
      }
      if (B.gaugeRange[key]) {
        el.step = key === 'filmGauge' ? 0.01 : 0.05;
        [el.min, el.max] = B.gaugeRange[key];
      }
      let recorded = false;
      el.onfocus = () => {
        recorded = false;
      };
      el.oninput = () => {
        const val = el.valueAsNumber;
        if (!Number.isFinite(val) || val < +el.min || val > +el.max) {
          el.classList.add('invalid');
          el.setAttribute('aria-invalid', 'true');
          updateWarnings();
          return;
        }
        el.classList.remove('invalid');
        el.removeAttribute('aria-invalid');
        if (source[key] === val) {
          updateWarnings();
          return;
        }
        if (source === p && !recorded) {
          checkpoint(key !== 'fillLevel');
          recorded = true;
        }
        if (source === p) {
          B.sizeToFit(B.changeValue(p, key, val),key);
          syncSizing();
          if (B.currentStyle(p).sheet && p.keepRatio) {
            for (const other of ['sheetWidth','sheetHeight'])
              if (key!==other && $('opt-'+other)) $('opt-'+other).value=p[other];
          }
          syncStockFields();
        } else source[key] = val;
        refresh();
      };
      el.onblur = () => {
        if (el.classList.contains('invalid')) {
          el.value = source[key];
          el.classList.remove('invalid');
          el.removeAttribute('aria-invalid');
          updateWarnings();
        }
      };
      el.onkeydown = (e) => {
        if (e.key === 'Enter') el.blur();
        if (e.shiftKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault();
          el.value = B.fmt(
            Math.max(
              +el.min,
              Math.min(+el.max, Number(el.value) + (e.key === 'ArrowUp' ? 10 : -10) * Number(el.step)),
            ),
          );
          el.oninput();
        }
      };
    }
    el.addEventListener('focus', () => identify(key));
    el.addEventListener('blur', () => {
      if (selected === key) identify();
    });
    el.value = source[key];
    lab.append(el);
    $(group).append(lab);
  }
  function stockFields() {
    const stock = B.stockOf(p),
      select = $('stock');
    select.replaceChildren(new Option('自动 · 按最长边', 'auto'));
    for (const option of stock.choices) select.add(new Option(option.name, option.id));
    $('stockControls').querySelector('input')?.parentElement.remove();
    field('stockControls', stock.key, stock.key === 'filmGauge' ? '膜厚 mm' : '厚度 mm');
    $('stockControls').prepend($('opt-' + stock.key).parentElement);
  }
  function syncStockFields() {
    const stock = B.stockOf(p),
      input = $('opt-' + stock.key);
    if (document.activeElement !== input) input.value = p[stock.key];
    $('grainRow').hidden = !stock.flute;
    $('grain').value = stock.grain;
    $('stock').value = stock.selected;
    $('finish').value = stock.finish;
    $('swatch').style.backgroundColor = `rgb(${stock.face.join(',')})`;
    $('restoreGauge').hidden = !stock.custom;
    const thickHanger = p.slian === 2 && [3, 4].includes(p.hegk3) && p.zzhd2 >= 0.8;
    if ($('opt-kdhxin')) {
      $('opt-kdhxin').value = p.kdhxin;
      for (const o of $('opt-kdhxin').options)
        o.disabled = thickHanger && [0, 1, 4].includes(Number(o.value));
    }
    $('stockNote').textContent =
      (stock.selected === 'auto'
        ? stock.name + ' · '
        : stock.custom
          ? '自定厚度 · 标称 ' + B.fmt(stock.gauge) + ' mm · '
          : '') +
      (B.currentStyle(p).sheet ? '材质用于预览，厚度不改变原刀线。' : p.slian===10 ? '膜厚用于环标贴合，瓶罐轮廓仅供示意。' : thickHanger
        ? '厚板吊孔限右盖。'
        : stock.flute
          ? '厚度参与结构计算，楞向仅作 3D 示意。'
          : stock.key === 'filmGauge'
            ? '膜厚用于对合，底色和光泽仅影响 3D。'
            : '厚度参与结构计算，底色和光泽仅影响 3D。');
  }
  $('stock').onchange = () => applyParameters(B.sizeToFit(B.chooseStock(p, $('stock').value),B.stockOf(p).key));
  $('restoreGauge').onclick = () => applyParameters(B.sizeToFit(B.chooseStock(p, B.stockOf(p).id),B.stockOf(p).key));
  $('grain').onchange = () => applyParameters({ ...p, [B.stockOf(p).key + 'Grain']: $('grain').value });
  $('finish').onchange = () => applyParameters({ ...p, [B.stockOf(p).key + 'Finish']: $('finish').value });
  function groupParameters(t) {
    $('basicGroup').hidden=!$('basic').childElementCount;
    $('windowGroup').hidden=!$('opening').childElementCount;
    $('basicHeading').textContent=$('basic').classList.contains('one') && t<6?'粘口':['背脊与齿扣','粘口与盖舌','粘口与盖舌','粘口与提手','粘口与内盖','粘口与箱盖',
      '箱体与摇盖','热封与袋型','装配尺寸','杯身搭接','标签定位','封套粘口'][t] || '结构细节';
    const sections=[
      ['插舌与锁孔','cskd csgd csbj csjg ckkdd ckgd cskk4 skkd skgd scsjj csjj4 tskk tsbjj bxbk bxcj'],
      ['扣底与搭接','tssl tsys tsbg zddx overlap'],
      ['吊孔与提手','dkpy dkzj degd deng fjck fjcg stgdd tkbjj stcg4 stck4 styk4 skdx szpy tkbj4 tkcd4 tkdx4 tkgd4 hang holeY cordD'],
      ['粘口与封盖','zkwj zkwj2 zkkd4 cggs cgjg cgks gsgd gsbg zsjc zssj xwsj slxw ngjg ngbj5 ngjd5 wgbj5 wgjd5 seamSide'],
      ['翼盖与扣耳','ygbj ygjd ygzd ygbr kekd kebjj tsjg ycng ykkd endRadius wingRadius'],
      ['撕口与拉链','llhd lckd tear zipper zipY zipW'],
      ['排版与间距','sheetGap doubleCut'],
    ];
    const groups=new Map(),root=$('advanced');
    for(const label of [...root.children]){
      const key=label.querySelector('input,select').id.slice(4);
      const title=sections.find(([,keys])=>keys.split(' ').includes(key))?.[0] || '成型细节';
      if(!groups.has(title)){
        const group=document.createElement('div'),heading=document.createElement('strong'),fields=document.createElement('div');
        group.className='paramGroup';
        heading.textContent=title;
        fields.className='fields';
        group.append(heading,fields);
        root.append(group);
        groups.set(title,fields);
      }
      groups.get(title).append(label);
    }
  }
  function form() {
    identify();
    noteSignature='';
    const t = p.slian,
      key = B.styleKeys[t],
      j = p[key];
    for (const id of ['structure', 'dims', 'basic', 'advanced', 'wingFields', 'opening']) $(id).replaceChildren();
    $('dust').hidden=true;
    const open = t === 0 ? 'hzkc2' : t <= 2 ? 'hzkc' : t === 7 ? 'bagWindow' : '';
    const fixed = t === 8 && [3, 4, 16].includes(j);
    const cross = (t === 1 || t === 2) && p.windowShape === 3;
    $('moveHint').hidden = !fixed && (!open || !p[open]);
    $('customOpening').hidden = !host.active;
    $('clearOpening').hidden = !p.customWindow;
    $('openingStatus').textContent = p.customWindow
      ? '已导入 '+p.customWindow.paths.length+' 条闭合轮廓。再次读取可更新。'
      : '在 AI 的「开窗」层绘制闭合路径，支持复合路径和跨面开窗。';
    if (p.customWindow || B.currentStyle(p).spec?.opening) {
      $('moveHint').hidden = true;
      field('opening','windowFilm',null,true);
    } else if (open) field('opening', open, null, true);
    if (!p.customWindow && (fixed || (open && p[open]))) {
      field('opening', 'windowShape', null, true);
      if (t !== 1 && t !== 2) {
        $('opt-windowShape').options[3].remove();
        if (p.windowShape === 3) $('opt-windowShape').value = 2;
      }
      const sizes = fixed ? ['kitWinW', 'kitWinH'] : t === 7 ? ['bagWinW', 'bagWinH'] : ['kccd4', 'kcgd4'];
      for (const k of [
        ...sizes,
        ...(!p.windowShape ? ['kcbg4'] : p.windowShape >= 2 ? ['waveDepth'] : []),
        'windowFilm',
        cross ? 'wrapWindow' : 'windowX',
        'windowY',
      ])
        field('opening', k);
      $('moveHint').textContent = cross ? '拖动调整高度，跨角宽度控制侧窗。' : '在展开图拖动窗口，右、下为正。';
    }
    $('lockTools').querySelector('label')?.remove();
    $('familyName').textContent = B.families[t].name;
    $('styleName').textContent = B.currentStyle(p).label;
    $('library').setAttribute(
      'aria-label',
      '更换结构：' + B.families[t].name + ' · ' + B.currentStyle(p).label,
    );
    if (!m || B.currentStyle(m.p) !== B.currentStyle(p)) $('dieIcon').replaceChildren();
    stockFields();
    partControls();
    if (t >= 1 && t <= 3) field('structure', ['', 'schxin', 'kdhxin', 'sthxin'][t], null, true);
    syncStockFields();
    const plate=B.currentStyle(p).sheet;
    const spec=B.currentStyle(p).spec;
    $('dims').classList.toggle('pouch', B.dimensionKeys(t,p).length===2);
    $('sealKey').hidden = plate ? !plate.list.some(it=>it.type==='seal') : t !== 7;
    $('creaseKey').hidden = plate ? !plate.list.some(it=>it.type==='crease') : (t === 7 && p.pouchStyle%3===0) || t===9 || t===10;
    $('netHint').hidden = t < 6;
    B.dimensionKeys(t, p).forEach((k, i) =>
      field('dims', k, plate ? (spec.bag!==undefined?['袋宽','袋高'][i]:B.labels[k]) : t===9 || t===10 ? B.labels[k] : (t === 7 ? ['袋宽', '袋高'] : ['长 L', '宽 W', '高 H'])[i]),
    );
    if (t >= 6) {
      $('lockTools').hidden = true;
      const [basic, advanced] = B.catalogFields(p);
      $('extra').hidden=!advanced.length;
      basic.forEach((k) => field('basic', k, k==='seal' && p.pouchStyle===5 ? '上下封宽 K1' : null));
      advanced.forEach((k) => field('advanced', k, null, !!B.options[k]));
      $('basic').classList.toggle('three', basic.length === 3);
      $('basic').classList.toggle('one', basic.length === 1);
      groupParameters(t);
      syncSizing();
      return;
    }
    const basic = [
      ['bjhd', 'ckkd', 'ckss'],
      ['zkkd2', 'gsgd', 'gsbg'],
      ['zkkd2', 'gsgd', 'gsbg'],
      ['zkkd2', 'stkd', 'stgd'],
      ['zkkd2', 'kckd5', 'ngjg5'],
      ['zkkd', 'kckd', 'xgbc'],
    ][t];
    if (t===0 && [6,16].includes(j)) basic.pop();
    if ((t===2 && j>=5) || (t===3 && j>=7)) basic.splice(1);
    $('basic').classList.toggle('three',basic.length===3);
    $('basic').classList.toggle('one',basic.length===1);
    basic.forEach((k) => field('basic', k));
    const adv = [
      [
        'zjyj',
        'kksl',
        'zdsd',
        'yssy',
        'zssj',
        'zsjc',
        'stck4',
        'stcg4',
        'cskd',
        'csgd',
        'bxbk',
        'scsjj',
        'csjj4',
        'llhd',
        'lckd',
        'zkkd4',
        'hzkc2',
      ],
      [
        'zkwj2',
        'skkd',
        'skgd',
        'zkkd4',
        'csk',
        'cskd',
        'csgd',
        'ckgd',
        'dkzj',
        'degd',
        'deng',
        'fjck',
        'fjcg',
        'hzkc',
      ],
      [
        'zkwj2',
        'skkd',
        'skgd',
        'tssl',
        'tsgdzd',
        'tsgd',
        'tsbg',
        'tsys',
        'zddx',
        'zkkd4',
        'cskd',
        'csgd',
        'ckgd',
        'dkzj',
        'degd',
        'hzkc',
      ],
      [
        'zkwj2',
        'stgdd',
        'tkbjj',
        'kekd',
        'kebjj',
        'tsjg',
        'tskk',
        'tsys',
        'tsbg',
        'skdx',
        'cskd',
        'csgd',
        'tssl',
        'tsgdzd',
        'tsgd',
        'llhd',
        'lckd',
      ],
      ['zkwj2', 'gsgd', 'gsbg', 'wgjd5', 'wgbj5', 'ngbj5','ngjd5', 'llhd', 'lckd'],
      ['zkwj', 'xwsj', 'cgks', 'cggs', 'cgjg', 'slxw', 'kcys', 'stco', 'tkcd4', 'tkgd4', 'tkbj4', 'tkdx4'],
    ][t];
    const showLock = (t === 1 && [2, 5, 6].includes(j)) || (t === 2 && j === 2);
    $('lockTools').hidden = !showLock;
    if (showLock) {
      field('lockTools', 'csk');
      if (adv.includes('csk')) adv.splice(adv.indexOf('csk'), 1);
      adv.splice(adv.indexOf('ckgd') + 1, 0, 'ckkdd');
      if (p.csk === 2) adv.push('cskk4');
    }
    if (!showLock && (t === 1 || (t === 2 && j < 5)))
      for (const k of ['csk', 'csgd', 'cskd', 'ckgd']) if (adv.includes(k)) adv.splice(adv.indexOf(k), 1);
    if ([2, 3].includes(t) && !p.tsgdzd) adv.splice(adv.indexOf('tsgd'), 1);
    if (t === 0 && p.zdsd) adv.push('kkkd');
    // V3.1 style indices. Only expose controls used by the selected closure.
    const rules = [
      { zjyj:![6,16].includes(j), kksl:![6,16].includes(j), zdsd:![6,16].includes(j),
        kkkd:![6,16].includes(j), yssy:![2,4,7].includes(j),
        stck4:j===3 || j>=12&&j<=15, stcg4:j===3 || j>=12&&j<=15,
        cskd:j>=8&&j<=15, csgd:j>=8&&j<=15, bxbk:[10,11,14,15].includes(j),
        scsjj:[9,11,13,15].includes(j), csjj4:[9,11,13,15].includes(j)&&!!p.scsjj,
        llhd:j===7, lckd:j===7, zkkd4:j===1 },
      { skgd:j!==7, zkkd4:j===1, dkzj:j>=3&&j<=6, degd:j>=3&&j<=6,
        deng:j>=3&&j<=6, fjck:[4,6].includes(j), fjcg:[4,6].includes(j) },
      { skkd:j<5, skgd:j<5, zkkd4:j===1||j>=5, dkzj:j===3||j===4, degd:j===3||j===4,
        zddx:p.kdhxin>=4, tssl:p.kdhxin<4, tsys:p.kdhxin<4, tsbg:p.kdhxin<4 },
      { stgdd:j!==7&&j!==8, tkbjj:j<5, kekd:j===0, tsjg:j===0, tskk:j<5, skdx:j>=5&&j<=8,
        cskd:j>=2&&j<=6, csgd:j>=2&&j<=6, llhd:j===9, lckd:j===9, tssl:p.sthxin!==2, tsys:p.sthxin!==2, tsbg:p.sthxin!==2 },
      { gsgd:j===0, gsbg:j===0, llhd:j===2, lckd:j===2 },
      { xwsj:j%2===0, slxw:j%2===0, tkcd4:!!p.stco, tkgd4:!!p.stco,
        tkbj4:!!p.stco, tkdx4:p.stco===2 },
    ][t];
    if (t===3 && p.sthxin===2) adv.push('zddx');
    if ((t===0 && j>=8 && j<=15) || (t===2 && j>=5) || (t===3 && j>=2 && j<=6)) adv.push('ckkdd');
    if ((t===2 && j===6) || (t===3 && [4,6].includes(j))) {
      adv.push('scsjj');
      if (p.scsjj) adv.push('csjj4');
    }
    if(t===1 || t===2 || t===4){
      $('dust').hidden=false;
      const relief=(t===1 && j===2) || (t===2 && [2,5].includes(j));
      field('wingFields','zsjg','翼高增减',!relief);
      if(relief)field('wingFields','ygbr','插锁避让');
      if(t!==4 || j===0){
        for(const k of ['zbbg','zbss','hbbg','hbss','ckkd3','ckjg3'])
          if(!(t===2 && j>=5 && k==='ckjg3'))field('wingFields',k);
      }
    }
    if(t===3){
      if(j!==7)adv.push('ygbj');
      if(j===8)adv.push('ygzd');
      if(j!==7 && j!==8)adv.push('ygjd');
      if([1,2,3,5].includes(j))adv.push('ygbr');
    }
    if((t===2 && j>=5) || (t===3 && [3,4,5,6].includes(j)))adv.push('bxbk','bxcj');
    if(t===0 && [10,11,14,15].includes(j))adv.push('bxcj');
    if(showLock || (t===2 && j>=5) || (t===3 && j>=3 && j<=6) ||
       (t===0 && j>=8 && j<=15))adv.splice(adv.indexOf('csgd')+1,0,'csbj');
    for (const k of adv)
      if (k in p && k!==open && rules[k]!==false)
        field(
          'advanced',
          k,
          null,
          (B.options[k] || []).some((v) => v.length > 6),
        );
    $('extra').hidden = !$('advanced').childElementCount && $('dust').hidden;
    groupParameters(t);
    syncSizing();
  }
  function validate() {
    const t = p.slian,
      [l, w, h] = B.dimensionKeys(t, p).map((k) => p[k]),
      extra = p.scsjj ? p.csjj4 : 0;
    if (t >= 6) return B.checkNet(p);
    if(t===1 || t===2 || t===4){
      const wing=w/2+p.zsjg;
      if(wing<=p.zzhd2 || wing>=l)
        return '防尘翼高度须大于纸厚且小于盒长，请调整翼高增减或重新推荐。';
    }
    if(((t===2 && p.kdhxin<4) || (t===3 && p.sthxin!==2)) &&
       l-(p.tsys || l===w?w/2:w)<=2*p.tsbg)
      return '扣底凸舌没有足够空间，请调整凹舌样式、凹舌半径或增加盒长。';
    if (t === 0 && [9, 13].includes(p.fjhxin) && l < 4 * p.cskd + extra)
      return '两个插锁扣需要更长的盒身，请增加长度或改为单扣。';
    if (
      ((t === 0 && [11, 15].includes(p.fjhxin)) ||
        (t === 2 && p.hegk3 === 6) ||
        (t === 3 && [4, 6].includes(p.stkxin))) &&
      l < 6 * p.cskd + extra
    )
      return '两个保险扣至少需要 ' + (6 * p.cskd + extra) + ' mm 长度，请调整长度或选择单扣。';
    if ((t === 1 && [2, 5, 6].includes(p.hegk)) || (t === 2 && p.hegk3 === 2)) {
      if (
        p.cskd <= 0 ||
        p.csgd <= 0 ||
        p.cskd + p.ckkdd <= 0 ||
        p.cskd + p.ckkdd + 2 * p.skkd >= l ||
        p.csgd * 2 + 2 * p.zzhd2 >= h
      )
        return '插锁舌超出盒面，请检查插舌宽高、插孔加减和盒身尺寸。';
      if (p.ckgd <= p.zzhd2 || p.ckgd >= p.gsgd || (p.csk === 2 && p.cskk4 >= p.cskd + p.ckkdd))
        return '请让插孔高度大于纸厚且小于盖舌高度，半圆直径小于插孔宽度。';
    }
    if (t === 5 && l === w && p.zzhd1 > p.cgjg) return '正方纸箱的侧盖减高不能小于纸张厚度。';
    if (t === 5 && ((p.zxhxin%2===0 && p.xwsj >= w) || p.kckd >= w || p.zkkd <= 0)) return '请检查箱尾缩进、开槽与粘口宽度。';
    if (t > 0 && t < 5 && (p.zkwj2 * 2 >= h || p.zkkd2 <= 0 || p.zzhd2 * 2 >= w))
      return '请检查纸厚、粘口宽度和粘口外减。';
    if ((t === 1 || (t === 2 && p.hegk3<5)) && (p.gsgd <= 0 || p.skkd * 2 >= l)) return '请检查盖舌高度和锁口宽度。';
    if (t === 0 && (h < 10 || p.zzhd1 * 2 >= h)) return '盒高须大于两倍纸厚。';
    return '';
  }
  function updateWarnings() {
    const bad = document.querySelector('input.invalid');
    let reason = bad ? `请输入 ${bad.min} 到 ${bad.max} 之间的数值。` : problem;
    $('alert').hidden = !reason;
    $('alert').textContent = reason;
    for (const id of ['create', 'export', 'grab']) $(id).disabled = !!reason;
    if (busy) $('grab').disabled = true;
    if ($('pushDie').disabled) $('create').disabled=true;
    const ready = !!m?.ready && !reason;
    for (const id of ['save3D', 'saveArt', 'play', 'progress', 'unfold', 'closeBox', 'spin', 'seeLock'])
      $(id).disabled = !ready;
    const flatOnly=!!m?.flatPlate;
    $('playbar').hidden=flatOnly;
    $('closeBox').textContent=m?.plate?.rig?.[4]===2||m?.pillow?'预折':m?.bandForm==='loose'?'分件':'成盒';
    if (flatOnly) $('play').disabled=true;
    $('modelHeading').textContent=flatOnly?'展开材质预览':'折叠预览';
    $('shotLabel').textContent=flatOnly?'展开材质':'当前折叠视图';
    $('unavailable').hidden = ready || !!reason;
    $('unavailable').textContent = '此参数组合的外轮廓未闭合，仅显示刀线。请调整尺寸或更换样式。';
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  function schedule() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(paint);
    }
  }
  function paint() {
    scheduled = false;
    if (dirty) {
      dirty = false;
      problem = validate();
      if (!problem)
        try {
          m = B.prepare(B.sketch(p), art);
          $('metrics').textContent = `展开尺寸  ${B.fmt(m.w)} × ${B.fmt(m.h)} mm`;
          $('dieIcon').innerHTML = thumbnail(m);
          B.finishLayers(m,finishSpecs());
          selectionInfo();
          $('plateSave').hidden=!B.printable(processSpec());
          if ($('region').value==='objects') showObjectStatus();
          $('quality').title='贴图清晰度 · '+m.atlas.width+' × '+m.atlas.height+' px';
          if (m.shift) {
            const [l,t,r,b]=B.bounds([m.windowCut]);
            $('moveHint').textContent='实际展开窗宽 '+B.fmt(r-l)+' × '+B.fmt(b-t)+' mm。'+
              (p.windowShape===3 && [1,2].includes(p.slian)?'上下拖动，跨角宽度控制侧窗。':'拖动窗口，右、下为正。');
            for (const [i,key] of ['windowX','windowY'].entries()) {
              if (Math.abs(p[key]-m.shift[i])<1e-6) continue;
              p[key]=m.p[key]=m.shift[i];
              if($('opt-'+key)) $('opt-'+key).value=B.fmt(p[key]);
            }
          }
          if (m.plate) {
            const source=m.plate.base.map(B.fmt).join(' × ');
            $('netHint').textContent=m.flatPlate && (m.plate.rig||m.plate.flex||m.plate.bandForm||m.plate.pillow)
              ? '非等比拉伸时仅预览展开图。选「保持原图比例」恢复分步折叠。'
              : m.flatPlate
              ? '原展开 '+source+' mm。按整版缩放，含孔位和粘口。未配置装配顺序，可旋转查看展开材质。'
              : m.bandForm==='loose'?'盖面与围条周长不符，仅展示分件卷合，请核实刀线。'
              : m.plate.rig?.[4]===2 && / 11203[01]$/.test(m.title)?'底部已合拢，心形盖片停在穿扣前。请用实样确认穿扣方法。'
              : m.plate.rig?.[4]===2?'按原刀线预折，未模拟粘合或完整装配。生产前请打样。'
              : '原尺寸 '+source+' mm · '+m.plate.mode+'。按原刀线联动，生产前请打样。';
          } else if (m.product) {
            $('netHint').textContent=({cup:'杯壁扇形展开，搭接量按杯口计算，不含杯底和卷边。',
              label:'环标沿直身包覆，距底按容器底面计算。仅输出标签刀线。',
              band:'套长沿开口方向，宽、高按餐盒外尺寸加装配余量填写。'})[m.product];
          } else if (m.kit) {
            const [, outer] = m.kit.sheets;
            $('netHint').textContent = !outer ? '单片托盘 · 四角粘耳成型' :
              m.kit.sheets.length===3 ? '从左到右为底托、上盖和内围条。' :
              `左：底托 · 右：${outer.name} ${B.fmt(outer.w)} × ${B.fmt(outer.h)} mm` +
              (p.kitStyle === 0 && !p.lidDrop ? ` · 自动盖深 ${B.fmt(outer.depth)} mm` : '');
          } else if (m.panels) {
            const depth = m.panels[0].depth;
            $('netHint').textContent =
              `长盖 ${B.fmt(depth)} · 短翼 ${B.fmt(m.panels[1].depth)} · 搭接 ${B.fmt(2 * depth - m.dims[1])} mm`;
          } else if (m.wrap) {
            const widths = m.wrap.ends.slice(0, 2).map((f) => B.fmt(Math.abs(f.tip - f.root)));
            $('netHint').textContent = `填 0 自动计算：端墙 ${widths[1]} · 副摇盖 ${widths[0]} mm`;
          } else if (m.pouch)
            $('netHint').textContent = m.pouch.fin ? '正面居中，两侧在背面中封。背窗位于中封一侧。' :
              m.pouch.side ? '沿侧边对折，上下及另一侧热封。' : m.pouch.gusset?'底部沿三道折线折成 W 形，背膜图稿需倒置。':m.pouch.joined
              ? '沿底部压痕对折，背膜图稿需倒置。'
              : `前后膜间距 ${B.fmt(m.pouch.gap)} mm，易撕口填 0 可关闭。`;
          $('precision').textContent = m.rig?'分步预演 · 复杂折片可能干涉，请打样':m.flatPlate&&m.plate.rig?'等比缩放可折叠':m.flatPlate ? '展开材质 · 未配置折叠' : m.kit
            ? ['','单片托盘','双片装配','三片装配'][m.kit.sheets.length] + ' · 结构示意'
            : m.pouch
              ? '充盈度仅影响成型预览'
              : m.product ? "参考尺寸 · 生产前请打样" : m.panels || m.wrap
                ? '制造尺寸 · 生产前请打样'
                : p.slian === 5 && p.zxhxin % 2
                  ? '单联展开 · 仅半箱'
                  : p.slian === 1
                    ? '设计预览 · 生产前请打样'
                    : '特殊结构折叠为近似预览';
          const tc = $('thumb').getContext('2d'),
            x = m.xs[0],
            y = m.ys[0],
            u = m.atlas.width / m.w,
            v = m.atlas.height / m.h;
          tc.drawImage(m.atlas, x * u, y * v, (m.xs[1] - x) * u, (m.ys[1] - y) * v, 0, 0, 96, 96);
        } catch (e) {
          problem = e.message;
          console.error(e);
        }
      updateWarnings();
      if (problem) {
        $('sheetNotes').hidden=$('sheetMeta').hidden=true;
        $('flatHeading').hidden=false;
        $('metrics').textContent = '等待有效尺寸';
        $('dieIcon').replaceChildren();
        $('netHint').hidden = true;
      } else $('netHint').hidden = p.slian < 6;
      if (problem || !m?.ready || m.flatPlate) stop();
      queueDie();
    }
    updateInspection();
    for (const id of ['plan', 'model']) {
      const cn = $(id),
        { width: W, height: H } = cn.getBoundingClientRect();
      if (!W || !H) continue;
      const ratio = Math.min(2, window.devicePixelRatio || 1),
        c = cn.getContext('2d');
      if (cn.width !== Math.round(W * ratio) || cn.height !== Math.round(H * ratio)) {
        cn.width = Math.round(W * ratio);
        cn.height = Math.round(H * ratio);
      }
      c.setTransform(cn.width / W, 0, 0, cn.height / H, 0, 0);
      c.clearRect(0, 0, W, H);
      if (problem || !m) continue;
      if (id === 'plan') flat(c, W, H);
      else if (m.ready) {
        if (view.wide && fitKey && (fitKey.model !== m || fitKey.W !== W || fitKey.H !== H)) {
          Object.assign(view, B.fitFrame(m, W, H, view));
          fitKey = { model: m, W, H };
        }
        B.folded(c, m, m.atlas, W, H, view, progress, view.z, mark);
      }
    }
  }
  const planHits=[];
  const measureInput=key=>key && $(key==='bleedMM'?key:'opt-'+key);
  function focusMeasure(key){
    const input=measureInput(key);
    if(!input || input.disabled)return;
    const details=input.closest('details');
    if(details)details.open=true;
    input.focus({preventScroll:true});
    input.scrollIntoView({block:'nearest'});
    input.select();
    return input;
  }
  function measureHit(e){
    if(problem || !plan.dims || e.ctrlKey || e.shiftKey || picking)return;
    const area=$('plan').getBoundingClientRect();
    return planHits.find(hit=>Math.abs(e.clientX-area.left-hit.x)<=hit.w/2 &&
      Math.abs(e.clientY-area.top-hit.y)<=hit.h/2);
  }
  $('productName').oninput=()=>{
    plan.productName=$('productName').value;
    schedule();
    queueDie();
  };
  let noteSignature='';
  function sheetHeader(clearance){
    const meta=$('sheetMeta'), notes=$('sheetNotes');
    $('flatHeading').hidden=plan.dims;
    meta.hidden=!plan.dims;
    notes.hidden=!plan.dims || !!mark || !!picking || clearance<74;
    if(meta.hidden)return;
    const {name,sizes,product,info,day}=B.sheetInfo(m,plan);
    const title=(plan.productName?.trim()?product+' · ':'')+name;
    if(meta.firstElementChild.textContent!==title)meta.firstElementChild.textContent=title;
    if(meta.lastElementChild.textContent!==sizes)meta.lastElementChild.textContent=sizes;
    meta.title=title+' · '+sizes+' · '+day;
    if(notes.hidden)return;
    notes.style.maxHeight=clearance>=110?'55px':'26px';
    const signature=JSON.stringify(info);
    if(signature===noteSignature)return;
    noteSignature=signature;
    notes.replaceChildren();
    for(const {key,text} of info){
      const input=measureInput(key);
      if(!input || input.disabled || input.type!=='number')continue;
      const btn=document.createElement('button');
      btn.textContent=text;
      btn.title='编辑'+input.parentElement.firstChild.textContent.trim();
      btn.onclick=()=>focusMeasure(key);
      notes.append(btn);
    }
  }
  function flat(c, W, H) {
    planHits.length=0;
    const pad = plan.dims ? Math.min(51, Math.max(44, W * 0.084)) : 22,
      s = Math.max(0.001, Math.min((W - 2 * pad) / (m.w + 2 * plan.bleed), (H - 2 * pad) / (m.h + 2 * plan.bleed)) * plan.z),
      x = (W - m.w * s) / 2 + plan.x,
      y = (H - m.h * s) / 2 + plan.y;
    Object.assign(plan,{tx:x,ty:y,s});
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (m.ready) {
      c.save();
      c.clip(m.clip, 'evenodd');
      c.drawImage(m.atlas, 0, 0, m.w, m.h);
      if(m.effect) c.drawImage(m.effect.preview,0,0,m.w,m.h);
      c.restore();
      B.film(c,m);
    }
    // One point is 96/72 CSS pixels at 100% workbench zoom.
    const unit = 96 / 72 * plan.z / s;
    sheetHeader(y-plan.bleed*s-Math.max(0,plan.z-1)*44);
    function stroke(type, path, hot=false) {
      const pen = B.pens[type];
      c.lineWidth = (hot?1.4:pen.width) * unit;
      c.strokeStyle = hot?'#1955ee':pen.color;
      c.setLineDash(pen.dash.map((n) => n * unit));
      c.stroke(path);
    }
    if (plan.lines || !m.ready) {
      c.fillStyle = 'rgba(47,59,84,.34)';
      for (const it of m.slots) c.fill(new Path2D(B.path(it)));
      for (const { type, path } of m.lines) stroke(type, path);
    }
    const note = $('bleedNote');
    note.hidden = !plan.bleed;
    if (plan.bleed) {
      try {
        const paths = B.bleeds(m, plan.bleed);
        for (const it of paths) stroke(it.type, new Path2D(B.path(it)));
        const gap = m.kit ? p.sheetGap : m.pouch?.gap;
        note.textContent = paths.length > 1 && gap < 2 * plan.bleed
          ? '两片出血范围重叠，请增大间距或减小出血位。'
          : '沿外轮廓向外偏移，随 AI 和 SVG 输出。';
      } catch (e) {
        note.textContent = e.message;
      }
    }
    if (plan.dims) {
      const { list, labels } = B.dimensions(m, plan.bleed, unit);
      for (const it of list) stroke(it.type, new Path2D(B.path(it)), !!it.key && selected===it.key);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const { at, size, text, vertical, key } of labels) {
        c.save();
        c.translate(...at);
        if (vertical) c.rotate(-Math.PI / 2);
        c.font = '600 '+size * unit + 'px Arial, sans-serif';
        const width=c.measureText(text).width+4/s, height=size*unit*1.18;
        const input=measureInput(key), hot=!!key && selected===key;
        if(input && !input.disabled && input.type==='number'){
          planHits.push({key,vertical,x:x+at[0]*s,y:y+at[1]*s,
            w:(vertical?height:width)*s+3,h:(vertical?width:height)*s+3});
        }
        c.fillStyle=hot?'#1955ee':'#ffffffed';
        c.fillRect(-width/2,-height/2,width,height);
        c.fillStyle=hot?'white':B.pens.dimension.color;
        c.fillText(text, 0, 0);
        c.restore();
      }
    }
    c.setLineDash([]);
    if (mark) B.highlight(c, m, mark, s);
    if(marquee){
      c.lineWidth=1.25/s;
      c.setLineDash([5/s,3/s]);
      c.strokeStyle=picking==='erase'?'#ba4236':'#2459dc';
      c.fillStyle=picking==='erase'?'#ba42361c':'#2459dc18';
      c.fillRect(...marquee);
      c.strokeRect(...marquee);
    }
    c.restore();
    $('scale').textContent = Math.round(plan.z * 100) + '%';
  }
  function setMode(next) {
    if (next !== 'fold') document.body.classList.remove('focus3d');
    if (next === 'both' && innerWidth <= 980) next = 'flat';
    mode = next;
    document.body.dataset.mode = next;
    if (innerWidth > 980) lastWide = next;
    all('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    if (next === 'flat') stop();
    schedule();
  }
  all('nav button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  $('full').onclick = () => {
    if (innerWidth <= 980) {
      document.body.classList.toggle('focus3d');
      schedule();
    } else setMode(mode === 'fold' ? 'both' : 'fold');
  };
  let narrow = innerWidth <= 980;
  window.addEventListener('resize', () => {
    if (narrow !== innerWidth <= 980) {
      narrow = !narrow;
      setMode(narrow ? (mode === 'both' ? 'flat' : mode) : lastWide);
    }
    schedule();
  });
  const observer = new ResizeObserver(schedule);
  new ResizeObserver(markSection).observe(sidebar);
  observer.observe($('plan'));
  observer.observe($('model'));
  function resetPlan() {
    Object.assign(plan, { x: 0, y: 0, z: 1 });
    schedule();
  }
  window.addEventListener('box31-gpu-lost', schedule);
  window.addEventListener('box31-gpu-restored', schedule);
  function framing(wide) {
    Object.assign(view, { wide, panX:0,panY:0,x: 0, y: 0, z: 1 });
    fitKey = wide ? {} : null;
    $('frameAll').setAttribute('aria-pressed', wide);
    $('frameAll').title = wide ? '聚焦盒身（F）' : '全程取景（F）';
    $('frameAll').setAttribute('aria-label', $('frameAll').title);
    schedule();
  }
  function resetView() {
    takeOrbit();
    Object.assign(view, B.preset('product'),{objectYaw:0,objectPitch:0,position:[0,0,0]});
    $('angle').value = 'product';
    framing(progress < 1);
  }
  $('frameAll').onclick = () => {
    takeOrbit();
    framing(!view.wide);
  };
  $('bleed').onchange = $('bleedMM').oninput = () => {
    const on = $('bleed').checked, field = $('bleedMM');
    field.disabled = $('bleedKey').hidden = $('bleedNote').hidden = !on;
    const valid = !on || (field.value && field.validity.valid);
    field.classList.toggle('invalid', !valid);
    plan.bleed = on && valid ? field.valueAsNumber : 0;
    queueDie();
    updateWarnings();
    schedule();
  };
  $('fit2d').onclick = $('scale').onclick = resetPlan;
  $('plan').ondblclick = e=>{if(!e.ctrlKey && !picking && !measureHit(e))resetPlan();};
  $('fit3d').onclick = $('model').ondblclick = resetView;
  for (const [id, k] of [
    ['dimensions', 'dims'],
    ['lines', 'lines'],
  ])
    $(id).onclick = () => {
      $(id).setAttribute('aria-pressed', (plan[k] = !plan[k]));
      if (k==='dims') queueDie();
      schedule();
    };
  // Pan is in CSS pixels; camera scale is independent of devicePixelRatio.
  function zoom(obj, factor, x = 0, y = 0) {
    if (obj === view) {
      takeOrbit();
      fitKey = null;
    }
    const z = Math.max(0.25, Math.min(6, obj.z * factor)),
      ratio = z / obj.z;
    if(obj===view){view.panX*=ratio;view.panY*=ratio;}
    obj.x = x + (obj.x - x) * ratio;
    obj.y = y + (obj.y - y) * ratio;
    obj.z = z;
    schedule();
  }
  $('plus').onclick = () => zoom(plan, 1.2);
  $('minus').onclick = () => zoom(plan, 1 / 1.2);
  // New input cancels unattended motion, never the user's chosen orientation.
  function takeOrbit() {
    $('orbitReadout').hidden=true;
    if (spinning) {
      spinning = false;
      $('spin').setAttribute('aria-pressed', 'false');
    }
  }
  $('lens').onchange=()=>{
    view.lens=Number($('lens').value);
    if(view.wide&&fitKey)fitKey={};
    schedule();
  };
  let objectMode = false,
    space = false;
  function syncObjectTool() {
    view.pivot = objectMode || space;
    schedule();
    $('objectMode').setAttribute('aria-pressed', objectMode || space);
    $('model').classList.toggle('rotating', objectMode || space);
    $('orbitHint').textContent = objectMode || space ? '拖动旋转物体' : '拖动环绕镜头';
  }
  $('objectMode').onclick = () => {
    objectMode = !objectMode;
    takeOrbit();
    syncObjectTool();
    $('model').focus({ preventScroll: true });
  };
  $('axes').onclick=()=>{
    $('axes').setAttribute('aria-pressed',view.axes=!view.axes);
    schedule();
  };
  $('grid').onclick = () => {
    $('grid').setAttribute('aria-pressed', (view.grid = !view.grid));
    schedule();
  };
  for (const id of ['texture','roughness','relief']) $(id).oninput = () => {
    view[id]=Number($(id).value)/100;
    if (id!=='texture') updateFinish();
    $(id+'Value').textContent=$(id).value+'%';
    schedule();
  };
  const lights=['lamp','elevation','keyPower','softness','fillLight','rimLight','ambient','intensity'];
  const presets={
    studio:[0,52,100,40,25,15,70,100],soft:[12,62,85,92,68,24,82,90],
    sun:[-24,36,140,3,5,0,45,120],rim:[-85,32,90,32,40,135,48,125],
  };
  function setLight(id){
    const angle=id==='lamp'||id==='elevation';
    view[id]=Number($(id).value)/(angle?1:100);
    $(id+'Value').textContent=$(id).value+(angle?'°':'%');
    schedule();
  }
  for(const id of lights) $(id).oninput=()=>{setLight(id);$('lightPreset').value='custom';};
  $('lightPreset').onchange=()=>{
    const values=presets[$('lightPreset').value];
    if(values)lights.forEach((id,i)=>{$(id).value=values[i];setLight(id);});
  };
  $('resetLight').onclick=()=>{$('lightPreset').value='studio';$('lightPreset').onchange();};
  window.addEventListener('keydown', (e) => {
    if (
      e.code !== 'Space' ||
      e.target.matches('input[type=text],textarea,[contenteditable=true]') ||
      $('catalog').open ||
      $('guide').open ||
      mode === 'flat'
    )
      return;
    if (e.target.matches('input,button,select') && !$('model').matches(':hover')) return;
    e.preventDefault();
    if (!space) {
      space = true;
      takeOrbit();
      syncObjectTool();
    }
  });
  window.addEventListener('keydown',e=>{
    if(e.key==='Control')$('plan').classList.add('shortcut');
  });
  window.addEventListener('keyup',e=>{
    if(e.key==='Control')$('plan').classList.remove('shortcut');
  });
  function release() {
    $('plan').classList.remove('shortcut');
    space = false;
    syncObjectTool();
  }
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') release();
  });
  window.addEventListener('blur', release);
  function move(id, dx, dy, pan = false) {
    if (id === 'model') {
      if (pan || spinning) takeOrbit();
      fitKey = null;
    }
    if (id === 'model' && pan && (space || objectMode) && !problem && m) {
      const el = $('model');
      const f = B.camera(m, el.clientWidth, el.clientHeight, view, progress, view.z);
      const scale = f.project(f.center)[2] / f.s;
      const next = view.position.map((x, i) => x + scale * (dx * f.worldRight[i] + dy * f.worldDown[i]));
      const limit = Math.min(1, f.radius / (Math.hypot(...next) || 1));
      view.position = next.map((x) => x * limit);
    } else if (id === 'plan' || pan) {
      const target = id === 'plan' ? plan : view;
      if (target === view) {
        view.panX += dx;
        view.panY += dy;
      }
      target.x += dx;
      target.y += dy;
    } else if (space || objectMode) {
      const step = (2 * Math.PI) / Math.max(560, $('model').clientHeight);
      view.objectYaw += dx * step;
      view.objectPitch -= dy * step;
    } else {
      turnCamera(view.yaw,view.pitch,dx,dy);
    }
    schedule();
  }
  function turnCamera(yaw,pitch,dx,dy) {
    const step=Math.PI/Math.max(480,$('model').clientHeight);
    view.yaw=yaw-dx*step;
    view.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy*step));
    $('angle').value='custom';
  }
  function orbitFromStart(drag,e){
    fitKey=null;
    const a=drag.anchor;
    turnCamera(a.yaw,a.pitch,e.clientX-a.x,e.clientY-a.y);
    const degrees=r=>Math.round(r*180/Math.PI)+'°';
    $('orbitReadout').textContent='水平 '+degrees(view.yaw-a.yaw)+'　俯仰 '+degrees(view.pitch-a.pitch);
    $('orbitReadout').hidden=false;
    schedule();
  }
  for (const id of ['plan', 'model']) {
    const el = $(id);
    let drag = null;
    el.onpointerdown = (e) => {
      const dolly = id === 'model' && e.altKey && e.button === 2;
      if (drag || (!dolly && e.button !== 0 && e.button !== 1)) return;
      if (id === 'model') takeOrbit();
      const area = el.getBoundingClientRect();
      e.preventDefault();
      const hit=id==='plan' && !e.button && measureHit(e);
      if(hit){
        const input=focusMeasure(hit.key);
        if(!input)return;
        drag={pointer:e.pointerId,measure:input,base:Number(input.value),vertical:hit.vertical,
          x:e.clientX,y:e.clientY,scale:plan.s};
        el.setPointerCapture(e.pointerId);
        return;
      }
      el.focus({ preventScroll: true });
      drag = {
        pointer: e.pointerId,
        dolly,
        ax: e.clientX - area.left - area.width / 2,
        ay: e.clientY - area.top - area.height / 2,
        x: e.clientX,
        y: e.clientY,
        pan: e.button === 1 || e.shiftKey || id === 'plan',
      };
      if(id==='model'&&!dolly&&!drag.pan&&!space&&!objectMode)
        drag.anchor={yaw:view.yaw,pitch:view.pitch,x:e.clientX,y:e.clientY};
      const leftPlan=id==='plan' && !problem && m?.ready && !e.button && !e.shiftKey;
      if(leftPlan && e.ctrlKey && (!picking || picking==='color')){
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
      if (leftPlan && picking) {
        const x=(e.clientX-area.left-plan.tx)/plan.s, y=(e.clientY-area.top-plan.ty)/plan.s;
        if(picking==='color') {
          const ctx=el.getContext('2d');
          ctx.save();
          ctx.resetTransform();
          const hit=ctx.isPointInPath(m.clip,x,y,'evenodd');
          ctx.restore();
          drag=null;
          if(!hit) return notice('请在刀模印刷区域内取色。');
          inkPoint=[x,y];
          inkColor=m.atlas.getContext('2d').getImageData(x*m.atlas.width/m.w,y*m.atlas.height/m.h,1,1).data;
          showInk();
          pick(activeBoxes().length?'box':'');
          updateFinish();
          return;
        }
        marquee=[x,y,0,0];
      } else if (id==='plan' && !problem && m?.shift && !e.button && !e.shiftKey) {
        const ctx=el.getContext('2d');
        ctx.save();
        ctx.resetTransform();
        const hit=ctx.isPointInPath(new Path2D(B.path(m.windowCut)),
          (e.clientX-area.left-plan.tx)/plan.s,(e.clientY-area.top-plan.ty)/plan.s);
        ctx.restore();
        if(hit) drag.opening={ x:e.clientX,y:e.clientY,shift:m.shift,range:m.windowRange };
      }
      el.setPointerCapture(e.pointerId);
      el.style.cursor = dolly ? 'zoom-in' : drag.pan ? 'grabbing' : 'move';
    };
    el.onpointermove = (e) => {
      if(!drag && id==='plan'){
        const hit=measureHit(e);
        el.style.cursor=hit?(hit.vertical?'ns-resize':'ew-resize'):'';
        el.title=hit?'点击编辑，拖动调整尺寸':'';
      }
      if (!drag || drag.pointer !== e.pointerId) return;
      if(drag.measure){
        const input=drag.measure, delta=drag.vertical?e.clientY-drag.y:e.clientX-drag.x;
        if(!drag.moved && Math.abs(delta)<3)return;
        drag.moved=true;
        const step=+input.step;
        const value=drag.base+Math.round(delta/drag.scale/step)*step;
        input.value=B.fmt(Math.min(+input.max,Math.max(+input.min,value)));
        input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      if(id==='plan' && marquee){
        const area=el.getBoundingClientRect();
        marquee[2]=(e.clientX-area.left-plan.tx)/plan.s-marquee[0];
        marquee[3]=(e.clientY-area.top-plan.ty)/plan.s-marquee[1];
        schedule();
      } else if (drag.opening) {
        const {x,y,shift,range}=drag.opening;
        const deltas=[e.clientX-x,e.clientY-y];
        for (const [i,key] of ['windowX','windowY'].entries()) {
          const val=Math.min(range[i][1],Math.max(range[i][0],Math.round((shift[i]+deltas[i]/plan.s)*10)/10));
          if(p[key]===val) continue;
          if (!drag.recorded) checkpoint();
          drag.recorded=true;
          p[key]=val;
          $('opt-'+key).value=B.fmt(val);
          refresh();
        }
      } else if(drag.anchor) orbitFromStart(drag,e);
      else if (drag.dolly)
        zoom(view, Math.exp((e.clientX - drag.x + drag.y - e.clientY) * 0.008), drag.ax, drag.ay);
      else move(id, e.clientX - drag.x, e.clientY - drag.y, drag.pan);
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    el.onlostpointercapture =
      el.onpointerup =
      el.onpointercancel =
        (e) => {
          if (drag?.pointer !== e.pointerId) return;
          if(drag.anchor){
            if(e.type==='pointerup' && (e.clientX!==drag.x||e.clientY!==drag.y)) orbitFromStart(drag,e);
            $('orbitReadout').hidden=true;
          }
          if(id==='plan' && marquee) {
            if(e.type==='pointerup'){
              const area=el.getBoundingClientRect();
              marquee[2]=(e.clientX-area.left-plan.tx)/plan.s-marquee[0];
              marquee[3]=(e.clientY-area.top-plan.ty)/plan.s-marquee[1];
              if(Math.min(Math.abs(marquee[2]),Math.abs(marquee[3]))*plan.s>=3){
                const areaBox=marquee;
                if(drag.quick){
                  $('addFinish').click();
                  shortcuts.find(b=>b.dataset.section==='finishing')?.click();
                }
                currentFinish().edits.push({source:$('region').value,area:areaBox,erase:picking==='erase'});
                if(picking!=='erase'){
                  $('inkScope').value='all';
                  if(picking==='objects')readObjects();
                }
                updateFinish();
              }
            }
            pick(drag.restorePick ?? picking);
          }
          drag = null;
          el.style.cursor = '';
        };
    el.oncontextmenu = (e) => {
      if (id === 'model' && (e.altKey || drag?.dolly)) e.preventDefault();
    };
    el.onauxclick = (e) => {
      if (e.button === 1) e.preventDefault();
    };
    el.onwheel = (e) => {
      e.preventDefault();
      const box = el.getBoundingClientRect(),
        unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.height : 1;
      zoom(
        id === 'plan' ? plan : view,
        Math.exp(-e.deltaY * unit * 0.0015),
        e.clientX - box.left - box.width / 2,
        e.clientY - box.top - box.height / 2,
      );
    };
    el.onkeydown = (e) => {
      if (id === 'model' && e.code === 'KeyF' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat) $('frameAll').click();
        return;
      }
      const vec = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[
        e.key
      ];
      if (vec) {
        e.preventDefault();
        move(id, ...vec, e.shiftKey);
      }
    };
  }
  $('angle').onchange = () => {
    const a = $('angle').value;
    takeOrbit();
    Object.assign(view, B.preset(a));
    if (view.wide) fitKey = {};
    schedule();
  };
  $('seeLock').onclick = () => {
    if (dirty) paint();
    if (problem || !m?.ready) return;
    const lid = m.lids.find((q) => q.lock);
    if (!lid) return notice('当前参数没有匹配的插锁舌与开口。');
    stop();
    resetView();
    framing(false);
    Object.assign(view, B.preset(lid.sign < 0 ? 'iso' : 'under'));
    if (lid.side === 0) view.yaw = Math.PI - view.yaw;
    $('angle').value = 'custom';
    if (mode === 'flat') setMode(narrow ? 'fold' : 'both');
    scrub(0.82);
    identify('csk', true);
  };
  $('checkBottom').onclick = () => {
    $('angle').value = $('angle').value === 'under' ? 'product' : 'under';
    $('angle').onchange();
  };
  function scrub(v) {
    progress = Math.max(0, Math.min(1, v));
    $('progress').value = progress * 100;
    $('percent').textContent = Math.round(progress * 100) + '%';
    $('progress').style.setProperty('--progress', progress * 100 + '%');
    schedule();
  }
  function pause() {
    playing = false;
    icon($('play'), 'play');
    $('play').title = '播放折叠';
    $('play').setAttribute('aria-label', '播放折叠');
  }
  function stop() {
    pause();
    takeOrbit();
  }
  let last = 0;
  function run() {
    if (anim) return;
    last = performance.now();
    function tick(now) {
      const dt = Math.max(0, Math.min(70, now - last));
      last = now;
      if (playing) {
        const detailed =
          !!m.rig || !!m.kit || m.catchSide !== undefined || m.p.slian === 0 || m.lids.some((q) => q.lock);
        scrub(progress + dt / (detailed ? 7400 : 4800));
        if (progress >= 1) pause();
      }
      if (spinning) {
        view.yaw += dt * 0.00055;
        $('angle').value = 'custom';
        schedule();
      }
      anim = playing || spinning ? requestAnimationFrame(tick) : 0;
    }
    anim = requestAnimationFrame(tick);
  }
  $('play').onclick = () => {
    if (playing) return pause();
    if (progress >= 1) {
      if (!view.wide && view.z === 1 && !view.x && !view.y) framing(true);
      scrub(0);
    }
    playing = true;
    icon($('play'), 'pause');
    $('play').title = '暂停';
    $('play').setAttribute('aria-label', '暂停');
    run();
  };
  $('spin').onclick = () => {
    $('spin').setAttribute('aria-pressed', (spinning = !spinning));
    run();
  };
  $('progress').oninput = (e) => {
    pause();
    scrub(+e.target.value / 100);
  };
  $('unfold').onclick = () => {
    pause();
    framing(true);
    scrub(0);
  };
  $('closeBox').onclick = () => {
    pause();
    if (view.wide) framing(false);
    scrub(1);
  };
  let targetPart = '';
  function partControls() {
    const group = $('parts');
    group.hidden = p.slian !== 8;
    group.replaceChildren();
    if (group.hidden) return;
    for (const part of B.kitParts(p.kitStyle)) {
      const patch = art.patches[part],
        row = document.createElement('div'),
        pick = document.createElement('button');
      pick.className = 'text';
      pick.textContent = patch ? part + ' · ' + patch.name : '导入' + part + '图稿';
      pick.title = part + '：按该片展开边界铺满，覆盖整稿对应区域';
      pick.dataset.part = part;
      pick.onclick = () => {
        targetPart = part;
        $('partFile').click();
      };
      row.append(pick);
      if (patch) {
        const clear = document.createElement('button');
        clear.textContent = '移除';
        clear.className = 'text';
        clear.setAttribute('aria-label', '移除' + part + '图稿');
        clear.onclick = () => {
          delete art.patches[part];
          partControls();
          refresh();
        };
        row.append(clear);
      }
      group.append(row);
    }
  }
  $('partFile').onchange = async (e) => {
    const file = e.target.files[0],
      part = targetPart;
    e.target.value = '';
    if (!file || !part) return;
    if (file.size > 45 * 1024 * 1024) return notice('单片图稿不能大于 45 MB。');
    const id = ++loadingID,
      url = URL.createObjectURL(file);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      if (id !== loadingID || !m?.kit?.sheets.some((s) => s.name === part)) return;
      if (!im.naturalWidth || !im.naturalHeight || im.naturalWidth * im.naturalHeight > 8e7) throw Error();
      const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)),
        image = document.createElement('canvas');
      image.width = Math.max(1, Math.round(im.naturalWidth * k));
      image.height = Math.max(1, Math.round(im.naturalHeight * k));
      image.getContext('2d').drawImage(im, 0, 0, image.width, image.height);
      unbind();
      art.patches[part] = { image, name: file.name };
      art.enabled = $('enabled').checked = true;
      partControls();
      refresh();
    } catch (_) {
      notice('单片图稿读取失败，请选择尺寸合适的图片。');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  function showArt(image, name, keepParts = false) {
    if (!keepParts) {
      art.patches = {};
      partControls();
    }

    Object.assign(art, { image, sample: !image, enabled: true, fit: 'fill', x: 0, y: 0, scale: 100 });
    $('enabled').checked = true;
    $('align').hidden = !image;
    $('choose').hidden = !!image;
    $('artName').textContent = name || '柚子气泡水';
    $('artSize').textContent = image ? `${image.naturalWidth} × ${image.naturalHeight} px` : '内置示例图稿';
    $('fit').value = art.fit;
    $('offset').replaceChildren();
    for (const k of ['scale', 'x', 'y']) field('offset', k, null, false, art);
    refresh();
  }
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
    const stats=m?.effect?.selections?.get(currentFinish().id);
    $('inkResult').textContent=stats?'已选 '+stats.count+' 个色块'+(stats.partial?' · 跨框忽略 '+stats.partial+' 个':''):'';
  }
  $('plan').addEventListener('pointerleave',()=>{$('loupe').hidden=true;});
  $('plan').addEventListener('pointermove',e=>{
    const lens=$('loupe');
    if(picking!=='color'||!m?.ready||problem||e.buttons){lens.hidden=true;return;}
    const area=$('plan').getBoundingClientRect(),u=e.clientX-area.left,v=e.clientY-area.top;
    const x=Math.floor((u-plan.tx)/plan.s*m.atlas.width/m.w), y=Math.floor((v-plan.ty)/plan.s*m.atlas.height/m.h);
    if(x<0||y<0||x>=m.atlas.width||y>=m.atlas.height){lens.hidden=true;return;}
    const ctx=lens.querySelector('canvas').getContext('2d');
    ctx.imageSmoothingEnabled=false;
    ctx.clearRect(0,0,99,99);
    ctx.drawImage(m.atlas,x-5,y-5,11,11,0,0,99,99);
    lens.querySelector('span').textContent=hexOf(ctx.getImageData(49,49,1,1).data);
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeRect(45,45,9,9);
    ctx.strokeStyle='#182957';ctx.lineWidth=1;ctx.strokeRect(45,45,9,9);
    lens.style.left=Math.max(0,u+135>area.width?u-126:u+16)+'px';
    lens.style.top=Math.max(0,Math.min(area.height-136,v-65))+'px';
    lens.hidden=false;
  });
  let maskImage=null, picking='', marquee=null, inkColor=null;
  // Keep additions and removals in one chronological list per layer.
  // A change of source never applies old mask erasures to the new artwork.
  const scopedEdits=(layer,source)=>layer.edits.filter(e=>e.source===source);
  const additions=(layer,source)=>scopedEdits(layer,source).filter(e=>!e.erase).map(e=>e.area);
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
    if (action && mode==='fold') setMode(innerWidth<=980?'flat':'both');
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
    schedule();
  }
  const finishFields=['method','region','words','typeface','emSize','letterX','letterY','roughness','relief','tolerance','inkScope'];
  const initial=Object.fromEntries(finishFields.map(k=>[k,$(k).value]));
  let serial=0;
  const makeLayer=()=>({id:++serial,values:{...initial},tones:new Map(),edits:[],hidden:false});
  const layers=[makeLayer()];
  let active=0, finishFrame=0;
  const currentFinish=()=>layers[active];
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
    return layer.captured===layer.revision && layer.objects && m && layer.registration===B.registration(m) ? layer.objects : null;
  }
  function finishSpecs() {
    storeFinish();
    return layers.map(s=>({...s.spec,hidden:s.hidden,
      image:s.spec.source==='objects'?objectImage(s):s.spec.image}));
  }
  function layerList() {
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
      sel.onclick=()=>{storeFinish();selectFinish(i);};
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
      if (m && !dirty && !problem) { B.finishLayers(m,finishSpecs()); selectionInfo(); }
      schedule();
    });
  }
  function showObjectStatus() {
    $('objectTip').textContent=objectImage(currentFinish())?'已读取框内完整对象。修改 AI 图稿后请重新框选。':
      currentFinish().objects?'刀线已变化。请在对应 AI 文档中重新框选。':'在展开图上框住完整文字、路径或编组。按 AI 图层原位置读取。';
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
  function selectFinish(i) {
    active=i;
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
    controls();
  }
  $('addFinish').onclick=()=>{
    storeFinish();
    if (layers.length===1 && !currentFinish().spec.kind) {
      currentFinish().hidden=false;
      $('method').selectedIndex=1;$('region').value='auto';controls();return;
    }
    const s=makeLayer();
    s.values.method=$('method').options[1].value;
    layers.push(s);
    selectFinish(layers.length-1);
  };
  $('deleteFinish').onclick=()=>{
    layers.splice(active,1);
    if(!layers.length) layers.push(makeLayer());
    selectFinish(Math.min(active,layers.length-1));
  };
  for (const [id,d] of [['raiseFinish',1],['lowerFinish',-1]]) $(id).onclick=()=>{
    storeFinish();
    const dest=active+d;
    if (!layers[dest]) return;
    [layers[dest],layers[active]]=[layers[active],layers[dest]];
    selectFinish(dest);
  };
  $('eraseFinish').onclick=()=>{
    if(picking==='erase'){currentFinish().removing=false;pick('');}
    else pick('erase');
  };
  function undoEdit(erase){
    const edits=currentFinish().edits;
    for(let i=edits.length-1;i>=0;i--){
      if(edits[i].source===$('region').value && edits[i].erase===erase){
        edits.splice(i,1);
        break;
      }
    }
  }
  function clearEdits(){
    const layer=currentFinish();
    layer.edits=layer.edits.filter(e=>e.source!==$('region').value);
  }
  $('undoErase').onclick=()=>{undoEdit(true);pick(picking);updateFinish();};
  function changeBoxes(clear){
    if(clear)clearEdits();
    else undoEdit(false);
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
  $('allInk').onclick=()=>{clearEdits();pick(inkColor?'':'color');updateFinish();};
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
    refresh();
  };
  for (const id of finishFields.slice(0,7)) $(id).oninput=controls;
  $('pickObjects').onclick=()=>{
    if(activeBoxes().length){readObjects();updateFinish();}
    pick('objects');
  };
  // Coalesce drags while Illustrator is rendering a mask. Each response
  // covers the complete set of boxes and belongs to exactly one layer.
  async function readObjects(){
    const layer=currentFinish(),registration=B.registration(m);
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
    layer.sourceSheet=m;
    if(layer.reading)return;
    layer.reading=true;
    try{
      while(layers.includes(layer)&&additions(layer,'objects').length){
        const revision=layer.revision,boxes=additions(layer,'objects'),source=layer.sourceSheet;
        if(layer===currentFinish())$('objectTip').textContent='正在读取 AI 对象…';
        try{
          const image=new Image();
          image.src=await host.capture('objects',source,'','',boxes.length===1?boxes[0]:boxes);
          await image.decode();
          if(layer.revision!==revision)continue;
          if(!m||dirty||layer.registration!==B.registration(m))throw Error('刀模已改变，请重新框选。');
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
    if (!art.quality || art.quality===3000) return m;
    const sheet=B.prepare(B.sketch(p),{...art,quality:3000});
    return sheet;
  }
  $('plateSave').onclick=async ()=>{
    if(dirty) paint();
    if(!m || !B.printable(processSpec()) || problem) return;
    try {
      const sheet={...exportSheet()};
      const spec=processSpec();
      B.finishPlate(sheet,spec);
      await host.save(B.blackPlate(sheet),$('method').value+'_层'+spec.id+'_'+toneOf(spec).name+'_'+B.fmt(m.w)+'x'+B.fmt(m.h)+'mm.png');
    } catch(e) { notice(e.message); }
  };
  let loadingID = 0;
  async function loadURL(url, name) {
    const id = ++loadingID;
    const image = new Image();
    image.src = url;
    await image.decode();
    if (id !== loadingID) return;
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 8e7)
      throw Error('图稿尺寸不合适，请导出较小的 PNG。');
    showArt(image, name);
    notice('已按当前刀模裁切图稿');
  }
  async function openFile(file) {
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) return notice('文件过大，请压缩至 45 MB 以内。');
    unbind();
    const u = URL.createObjectURL(file);
    try {
      await loadURL(u, file.name);
    } catch (e) {
      notice('请使用可读取的 PNG、JPG、WebP 或自包含 SVG。');
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  $('load').onclick = $('choose').onclick = $('replace').onclick = () => $('fileInput').click();
  $('fileInput').onchange = (e) => {
    openFile(e.target.files[0]);
    e.target.value = '';
  };
  $('enabled').onchange = (e) => {
    art.enabled = e.target.checked;
    refresh();
  };
  $('fit').onchange = (e) => {
    art.fit = e.target.value;
    refresh();
  };
  $('realign').onclick = () => showArt(art.image, $('artName').textContent, true);
  $('restoreArt').onclick = () => {
    unbind();
    loadingID++;
    $('toast').hidden = true;
    showArt(null);
  };
  window.addEventListener('paste', (e) => {
    if (e.clipboardData.files.length) {
      e.preventDefault();
      openFile(e.clipboardData.files[0]);
    }
  });
  window.ondragover = (e) => {
    e.preventDefault();
    $('droplayer').hidden = false;
  };
  window.ondragleave = (e) => {
    if (!e.relatedTarget) $('droplayer').hidden = true;
  };
  window.ondrop = (e) => {
    e.preventDefault();
    $('droplayer').hidden = true;
    openFile(e.dataTransfer.files[0]);
  };
  function menu(on) {
    $('menu').hidden = !on;
    $('export').setAttribute('aria-expanded', on);
  }
  $('export').onclick = () => menu($('menu').hidden);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#export')) menu(false);
  });
  window.onkeydown = (e) => {
    if ($('catalog').open || $('reference').open || $('guide').open) return;
    if (e.key === 'Escape') {
      if (picking) {pick('');return;}
      menu(false);
      document.body.classList.remove('focus3d');
    }
    if (e.target.matches('input,select')) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z' || e.key === 'y') {
        e.preventDefault();
        $(e.key === 'y' || e.shiftKey ? 'redo' : 'undo').click();
      }
    }
  };
  // Keep one canonical selector. Each thumbnail comes from the same parameters
  // that will be used on selection. No network, preview bitmaps or extra atlases.
  function thumbnail(model) {
    const paths = model.list
      .map(
        (it) =>
          `<path d="${B.path(it)}" stroke="${B.pens[it.type].color}" vector-effect="non-scaling-stroke" stroke-width="0.95"/>`,
      )
      .join('');
    return `<svg aria-hidden="true" fill="none" viewBox="-4 -4 ${model.w + 8} ${model.h + 8}">${paths}</svg>`;
  }
  const departments = [
    ['折叠纸盒', [1, 2, 4]],
    ['手提与礼盒', [3, 8]],
    ['运输包装', [0, 6, 5]],
    ['软包装', [7]],
    ['杯瓶与餐饮', [9, 10, 11]],
  ];
  const sections = [
    [['基础与开合', 0], ['插锁与保险扣', 8], ['手提锁扣', 12], ['简化结构', 16]],
    [['基础与锁扣', 0], ['挂架陈列', 3], ['上下盖组合', 7]],
    [['基础与锁扣', 0], ['挂架陈列', 3], ['保险扣', 5]],
    [['纸扣手提', 0], ['塑扣手提', 1], ['穿绳手提', 5], ['拉链开合', 9]],
  ];
  for (const [label, ids] of departments) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const i of ids) {
      const family = B.families[i];
      group.append(new Option(family.name + '  ·  ' + family.styles.length, i));
    }
    $('category').append(group);
  }
  const compactPicker = matchMedia('(max-width: 680px)');
  const sizePicker = () => { $('category').size = compactPicker.matches ? 1 : 17; };
  compactPicker.addEventListener('change', sizePicker);
  sizePicker();
  // A sample number is a search aid for a related structure, not a
  // promise that the source sample and a local die are interchangeable.
  const related = {
    '0-0':'roll end tray 飞机盒 一体成型 外插',
    '0-10':'微坑安全扣',
    '1-0':'反插盒 直插盒 异向 同向 rte ste 10001003 10001002',
    '1-3':'吊口挂盒',
    '2-0':'ttab ttslb 自动锁底 自动扣底 102010',
    '3-0':'手提礼箱 纸杯蛋糕 121111',
    '3-7':'穿绳 615314',
    '6-0':'fefco rsc','6-1':'fefco','6-2':'fefco','6-3':'平板纸箱',
    '7-2':'doypack','7-5':'中封枕形袋 pillow',
    '8-0':'带盖棋盘游戏盒 桌游 甜品盒 16001001 16016001 160160 360010 366012 161012',
    '8-1':'硬质抽屉 滑动惊喜礼盒 362010 603651 12802001 36021001 36201103',
    '8-2':'折叠书型 翻盖珠宝盒 15001103 15001104 361010',
    '8-3':'带窗甜品盒 芭比 10263002 102630 10001402',
    '8-4':'抽屉式袖套香水盒 362011',
    '8-5':'磁性礼品盒 磁性礼盒 翻盖式桌游 361011 36101105 36101102 603652',
    '8-6':'鞋包装盒 160031','8-7':'全包 天地盖',
    '8-8':'抽屉式珠宝盒 36201104','8-9':'双开门硬质礼盒 珠宝 362080 362081 36208001',
    '8-10':'定制套筒礼盒 定制礼品套盒 603675 603674',
    '8-11':'开口 展示盒 陈列','8-12':'手柄 绳孔 615314',
    '8-13':'蝴蝶结 丝带 615310 615301 615302 615304',
    '8-14':'精装平口天地盖','8-16':'带窗甜品盒',
  };
  let references = [], browsingRefs = false, reference = null;
  try {
    const raw = host.referenceData?.();
    if (raw) references = JSON.parse(raw).map(B.referenceSheet);
  } catch (_) { notice('本地参考刀线无法读取，参数化结构可正常使用。'); }
  let rigs={};
  try { rigs=JSON.parse(host.referenceData?.(true)||'{}'); } catch { notice('折叠数据不可用，仅加载展开刀模。'); }
  const plateFamilies=B.installPlates(references,rigs);
  const plateStyles=new Map();
  if (plateFamilies.length) {
    const section=document.createElement('optgroup');
    section.label='扩展刀模 · '+references.length;
    for (const family of plateFamilies) {
      section.append(new Option(family.name+' · '+family.styles.length,family.t));
      for (const style of family.styles) plateStyles.set(style.sheet,style);
    }
    $('category').append(section);
  }
  function usePlate(style) {
    const next=B.selectStyle(p,style);
    if ($('reference').open) $('reference').close();
    $('catalog').close();
    if (B.currentStyle(p)!==style) applyParameters(next);
    else if (style.sheet) notice('当前刀模已载入，点「重置」可恢复原尺寸。');
  }
  $('usePlate').onclick=()=>usePlate(plateStyles.get(reference));
  const referenceGroups = [...new Set(references.map(r=>r.group))];
  const refCategories = $('refCategories');
  for (const name of referenceGroups) {
    const count = references.filter(r=>r.group===name).length;
    refCategories.add(new Option(name+' · '+count,name));
  }
  const sizeReferencePicker=()=>{refCategories.size=compactPicker.matches?1:Math.max(2,referenceGroups.length);};
  compactPicker.addEventListener('change',sizeReferencePicker);
  refCategories.onchange=()=>{
    $('query').value='';
    showTemplates();
  };
  $('toggleRefs').hidden = !references.length;
  $('refAI').hidden = !host.active;
  $('closeRef').onclick = $('backRef').onclick = () => $('reference').close();
  $('refSVG').onclick = $('refAI').onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const options = {dims:plan.dims,bleed:plan.bleed,productName:plan.productName};
      const original=B.sketch(B.selectStyle(B.defaults,plateStyles.get(reference),true));
      if (button.id==='refAI') {
        if(linkedDie)endDie('新建了其他文档，原刀模已结束同步。');
        await host.create(original, options);
      }
      else await host.save(B.drawingSVG(original,options), reference.title + '_刀模.svg');
    } catch (e) { $('refInfo').textContent = e.message; }
    finally { button.disabled = false; }
  };
  const plateTerms=sheet=>(sheet.group+sheet.title+plateStyles.get(sheet).spec.mode).toLowerCase();
  function showReferences(query) {
    let group='', count=0;
    const container = $('templates');
    container.replaceChildren();
    sizeReferencePicker();
    if (query) refCategories.selectedIndex=-1;
    else if (refCategories.selectedIndex<0) refCategories.selectedIndex=0;
    const exact = /^\d+$/.test(query) && references.some(s=>s.title.endsWith(' '+query));
    for (const sheet of references) {
      if (exact && !sheet.title.endsWith(' '+query)) continue;
      if (!query && sheet.group!==refCategories.value) continue;
      if (!query.split(/\s+/).every(q=>plateTerms(sheet).includes(q))) continue;
      if (group!==sheet.group) {
        const title = document.createElement('h3');
        title.textContent=group=sheet.group;
        container.append(title);
      }
      const button = document.createElement('button');
      button.innerHTML=thumbnail(sheet)+'<span><strong></strong><small></small></span>';
      button.querySelector('strong').textContent=sheet.title;
      button.querySelector('small').textContent=plateStyles.get(sheet).spec.mode+' · '+sheet.dims.join(' × ')+' mm';
      button.onclick=()=>{
        reference=sheet;
        $('refTitle').textContent=sheet.title;
        $('refPreview').innerHTML=thumbnail(sheet);
        const types=new Set(sheet.list.map(it=>it.type));
        const keys={cut:'红色裁切',crease:'蓝色压痕',seal:'紫色热封',halfcut:'棕色半穿',perf:'绿色齿刀'};
        const source=sheet.group.startsWith('礼盒')?'Pacdora':'盒艺家';
        $('refInfo').textContent=source+' · '+sheet.dims.join(' × ')+' mm · '+Array.from(types,t=>keys[t]).join(' / ')+
          '。使用刀模后可调尺寸、贴图、开窗和设置出血。'+
          (plateStyles.get(sheet).spec.mode==='展开材质'?'支持展开材质预览，未配置折叠。':'支持'+plateStyles.get(sheet).spec.mode+'预览。');
        $('reference').showModal();
      };
      container.append(button);
      count++;
    }
    $('catalogHint').textContent=(query?'全部分类':group.startsWith('礼盒')?'Pacdora':'盒艺家')+' · '+count+' 款刀模 · 点击大图后可载入工作台';
    container.scrollTop=0;
  }
  function setLibraryMode(refs) {
    browsingRefs=refs;
    $('category').hidden=refs;
    refCategories.hidden=!refs;
    $('toggleRefs').textContent=refs?'全部刀模':'扩展刀模 · '+references.length;
    $('catalogTitle').textContent=refs?'扩展刀模 · 大图选模':'选择包装结构';
    $('query').placeholder=refs?'搜索名称、编号或“分步折叠”':'搜索结构、编号或“分步折叠”';
  }
  $('toggleRefs').onclick=()=>{
    setLibraryMode(!browsingRefs);
    const words=$('query').value.trim().toLowerCase().split(/\s+/);
    if (!browsingRefs || !references.some(s=>words.every(q=>plateTerms(s).includes(q))))
      $('query').value='';
    showTemplates();
  };
  function showTemplates() {
    const query = $('query').value.trim().toLowerCase();
    if (browsingRefs) return showReferences(query);
    if (!query && $('category').selectedIndex < 0) $('category').value = p.slian;
    const groups = query ? [...plateFamilies,...B.families.filter(f=>!f.plates)] : [B.families[Number($('category').value)]];
    const exact=/^\d{5,}$/.test(query) && references.some(s=>s.title.endsWith(' '+query));
    const current = B.currentStyle(p);
    $('templates').replaceChildren();
    let lastHeading = '', n = 0;
    for (const { name, styles } of groups)
      for (const style of styles) {
        if (style.sheet) {
          if (exact && !style.label.endsWith(' '+query)) continue;
          if (query && !query.split(/\s+/).every(word=>plateTerms(style.sheet).includes(word))) continue;
          if (lastHeading!==name) {
            const title=document.createElement('h3');
            title.textContent='扩展刀模 · '+name;
            lastHeading=name;
            $('templates').append(title);
          }
          const button=document.createElement('button');
          button.dataset.style=style.id;
          button.dataset.plate=style.label;
          button.setAttribute('aria-pressed',style===current);
          button.innerHTML=thumbnail(style.sheet)+'<span><strong></strong><small></small></span>';
          button.querySelector('strong').textContent=style.label;
          button.querySelector('small').textContent=style.spec.mode+' · '+style.sheet.dims.join(' × ')+' mm';
          button.onclick=()=>usePlate(style);
          $('templates').append(button);
          n++;
          continue;
        }
        const section = sections[style.t]?.filter(([, first]) => first <= style.j).pop()?.[0] || '';
        const department = departments.find(([, ids]) => ids.includes(style.t))[0];
        const terms = (name + style.label + section + department + (related[style.id] || '') +
          (style.label.includes('吊孔') ? '挂孔 吊卡' : '')).toLowerCase();
        if (query && style.id !== query && !query.split(/\s+/).every((word) => terms.includes(word))) continue;
        const heading = query ? name : section;
        if (heading && lastHeading !== heading) {
          const title = document.createElement('h3');
          title.textContent = lastHeading = heading;
          $('templates').append(title);
        }
        n++;
        const next = B.selectStyle(p, style),
          button = document.createElement('button');
        let model, hint = /^\d{5,}$/.test(query) ? '相近结构 · 请核对刀线' : '';
        if (style.id==='1-0' && /反插|异向|rte/.test(query)) next.schxin=1;
        if (style.id==='1-0' && /直插|同向|ste/.test(query)) next.schxin=0;
        if (style.id==='2-0' && /自动|ttab/.test(query)) next.kdhxin=5;
        if (style.id==='2-0' && /ttslb/.test(query)) next.kdhxin=2;
        if (style.t===1 && next.schxin!==p.schxin) hint=B.options.schxin[next.schxin];
        if (style.t===2 && next.kdhxin!==p.kdhxin) hint=B.options.kdhxin[next.kdhxin];
        try {
          model = B.sketch(next);
          if (next.hzcd2 !== p.hzcd2) hint = `长度改为 ${B.fmt(next.hzcd2)} mm`;
        } catch (_) {
          model = B.sketch(B.selectStyle(p, style, true));
          hint = '需调整参数';
        }
        button.dataset.style = style.id;
        button.setAttribute('aria-pressed', style === current);
        button.innerHTML = `${thumbnail(model)}<span><strong>${style.label}</strong><small>${hint || (query ? name + ' · ' : '') + (model.printDims || model.dims).map(B.fmt).join(' × ') + ' mm'}</small></span>`;
        button.onclick = () => {
          $('catalog').close();
          if (style !== current || B.dieChanged(p,next)) applyParameters(next);
        };
        $('templates').append(button);
      }
    if (query) $('category').selectedIndex = -1;
    const matches=references.filter(s=>query && (/^\d+$/.test(query) ?
      s.title.endsWith(' '+query) : query.split(/\s+/).every(word=>plateTerms(s).includes(word))));
    $('toggleRefs').textContent='扩展刀模 · '+(matches.length || references.length);
    $('catalogHint').textContent = n
      ? `${query ? '全部分类' : groups[0].name} · ${n} 款　选择后保留图稿`
      : '没有找到结构，试试“抽屉”或“0202”。';
    $('templates').scrollTop = 0;
  }
  $('category').onchange = () => {
    $('query').value = '';
    showTemplates();
  };
  $('query').oninput = showTemplates;
  $('library').onclick = () => {
    setLibraryMode(false);
    $('category').value = p.slian;
    $('query').value = '';
    showTemplates();
    $('catalog').showModal();
    if (!compactPicker.matches) $('category').selectedOptions[0]?.scrollIntoView({block:'nearest'});
    $('templates').querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  $('closeCatalog').onclick = () => $('catalog').close();
  $('catalog').onclose = () => {
    if (!$('catalog').open) $('templates').replaceChildren();
  };
  $('help').onclick = () => $('guide').showModal();
  $('dismiss').onclick = () => $('guide').close();
  async function save(kind) {
    try {
      if (dirty) paint();
      if (problem || !m) return;
      const name =
        (m.title || B.options.slian[p.slian]) + '_' + (m.printDims || m.dims).join('x') + '_' + kind;
      if (kind === '刀模') return await host.save(B.drawingSVG(m, plan), name + '.svg');
      if (!m.ready) return;
      let a;
      if (kind === '图稿') a = B.cropped(exportSheet());
      else {
        a = document.createElement('canvas');
        a.width = 2000;
        a.height = 2000;
        const shot = { ...view, ...B.fitFrame(m, a.width, a.height, view, progress) };
        B.folded(a.getContext('2d'), m, m.atlas, a.width, a.height, shot, progress, shot.z);
      }
      await host.save(a.toDataURL('image/png'), name + '.png');
    } catch (e) {
      notice(e.message);
    }
  }
  $('saveArt').onclick = () => save('图稿');
  $('save3D').onclick = () => save('折叠');
  $('saveSVG').onclick = () => save('刀模');
  let token = '',
    busy = false,
    away = false,
    timer = 0,
    epoch = 0;
  function unbind(reason = '') {
    if (!host.active) return;
    clearTimeout(timer);
    away = false;
    epoch++;
    if (token) host.unlink().catch(() => {});
    token = '';
    if(linkedDie)linkedDie.needsArt=false;
    $('live').checked = false;
    $('syncState').dataset.live = 'false';
    $('syncState').textContent = reason || '识别专用刀线层，也可先选中整套刀线。';
  }
  function changedDie() {
    if(token && linkedDie){
      clearTimeout(timer);
      epoch++;
      linkedDie.needsArt=true;
    }else if (token) unbind('刀模已调整，确认 AI 稿件一致后重新开启。');
    else if (busy) epoch++;
  }
  async function grab(action = '') {
    if (busy) return;
    if (dirty) paint();
    if (problem || !m || $('grab').disabled) {
      if (action) unbind('请先修正刀模参数。');
      return;
    }
    const seq = epoch,
      mode = $('source').value;
    busy = true;
    $('grab').disabled = true;
    $('source').disabled = true;
    $('grab').lastChild.nodeValue = '正在截取…';
    if (action === 'bind') token = String(Date.now()) + '-' + String(Math.random());
    try {
      const url = await host.capture(mode, m, action, token);
      if (seq !== epoch) return;
      const image = new Image();
      image.src = url;
      await image.decode();
      if (seq !== epoch) return;
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 8e7)
        throw Error('AI 图稿过大，请缩小截取范围。');
      loadingID++;
      if (action === 'refresh' && art.image) {
        art.image = image;
        $('artSize').textContent = `${image.naturalWidth} × ${image.naturalHeight} px`;
        refresh();
      } else showArt(image, 'Illustrator 贴图');
      if (action) {
        $('syncState').dataset.live = 'true';
        $('syncState').textContent =
          '已关联当前刀模 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + ' 更新';
      } else notice('已从 Illustrator 截取并裁切贴图');
    } catch (e) {
      if (seq === epoch) {
        if (action) unbind('已暂停：' + e.message);
        notice(e.message);
      }
    } finally {
      busy = false;
      $('source').disabled = false;
      $('grab').lastChild.nodeValue = '从 AI 截取贴图';
      updateWarnings();
    }
  }
  // Serialize CEP writes. Coalesce rapid edits and recompute from the last
  // valid sheet only, so a delayed reply can never replace a newer pose.
  let linkedDie=null;
  function endDie(message) {
    const state=linkedDie;
    linkedDie=null;
    $('pushDie').checked=false;
    $('pushStatus').textContent=message;
    if(state && token && (state.needsArt||state.busy))unbind('同步中止，请核对文档后重新取图。');
    if(state) host.release(state.id).catch(e=>notice(e.message));
  }
  function refreshLinkedArt(state){
    if(!token||state!==linkedDie||!state.needsArt)return;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!token||state!==linkedDie||!state.needsArt||problem||document.querySelector('input.invalid'))return;
      if(busy||dirty||state.busy||state.pending||state.scheduled)return refreshLinkedArt(state);
      state.needsArt=false;
      grab('refresh');
    },350);
  }
  function queueDie() {
    const state=linkedDie;
    if(!state || state.scheduled) return;
    state.scheduled=true;
    requestAnimationFrame(async ()=>{
      state.scheduled=false;
      if(state!==linkedDie || problem || !m || document.querySelector('input.invalid'))return;
      if(dirty || state.busy){state.pending=true;return;}
      state.pending=false;
      try {
        const data=B.drawing(m,plan), key=JSON.stringify(data);
        if(key===state.key)return;
        state.busy=true;
        $('pushStatus').textContent='正在同步刀模…';
        const bound=token;
        const result=await host.update(data,state.id);
        if(state!==linkedDie)return;
        state.key=key;
        if(token && token===bound){
          if(result==='linked'){
            epoch++;
            state.needsArt=true;
          }else unbind('自动取图未关联这份刀模，请核对后重新开启。');
        }
        $('pushStatus').textContent='已同步至 AI · 专用层锁定中，取消同步即可编辑。';
      } catch(e){
        if(state===linkedDie)endDie('同步已停止 · '+e.message);
      } finally {
        state.busy=false;
        if(state===linkedDie && state.pending)queueDie();
        else refreshLinkedArt(state);
      }
    });
  }
  if (host.active) {
    $('region').add(new Option('AI 完整对象','objects'));
    $('linkDie').hidden=false;
    $('pushDie').onchange=()=>{
      if (!$('pushDie').checked) endDie('同步已关闭。新建时勾选可重新关联。');
      else $('pushStatus').textContent='点击「新建到 AI」开始同步。图稿保留原位。';
    };
    $('create').hidden = $('ai-tools').hidden = false;
    $('export').classList.remove('primary');
    $('hostStatus').textContent = 'Illustrator';
    $('clearOpening').onclick = () => applyParameters({...p,customWindow:null});
    $('readOpening').onclick = async () => {
      if (dirty) paint();
      if (problem || !m) return notice(problem || '请先检查刀模。');
      const source=m;
      $('readOpening').disabled=true;
      try {
        const customWindow=await host.readWindows(source);
        if (source!==m || dirty) throw Error('参数已改变，请重新读取。');
        const next={...p,customWindow};
        B.sketch(next); // Validate the entire compound before touching the current sheet.
        applyParameters(next);
        notice('已按刀线位置导入 '+customWindow.paths.length+' 条开窗轮廓。');
      } catch (e) {
        $('openingStatus').textContent=e.message;
        notice(e.message);
      } finally { $('readOpening').disabled=false; }
    };
    $('create').onclick = async () => {
      if (dirty) paint();
      if (problem) return;
      const b = $('create');
      b.disabled = true;
      try {
        unbind();
        const id=$('pushDie').checked ? String(Date.now())+'-'+Math.random() : '';
        if(linkedDie)endDie('已结束上一个文档的同步。');
        $('pushDie').checked=!!id;
        $('pushDie').disabled=true;
        const key=id && JSON.stringify(B.drawing(m,plan));
        notice(await host.create(m, plan,id));
        if(id){
          linkedDie={id,key};
          $('pushStatus').textContent='已关联 · 改动参数自动同步，取消后可编辑专用层。';
          queueDie();
        }
      } catch (e) {
        notice(e.message);
      } finally {
        b.disabled = false;
        $('pushDie').disabled=false;
      }
    };
    $('localHint').hidden = true;
    $('grab').onclick = () => grab(token ? 'refresh' : '');
    $('source').onchange = () => {
      const auto = $('source').value === 'auto';
      unbind(auto ? '' : '仅自动定位刀模时可开启自动取图。');
      $('live').disabled = !auto;
    };
    $('live').onchange = () => {
      if (!$('live').checked) return unbind();
      if (busy) return unbind('请等待当前截取结束后再开启。');
      grab('bind');
    };
    function leave() {
      if (token && !busy) {
        clearTimeout(timer);
        away = true;
      }
    }
    function enter() {
      if (!away || !token || busy || document.hidden) return;
      away = false;
      clearTimeout(timer);
      if(linkedDie?.needsArt)return refreshLinkedArt(linkedDie);
      timer = setTimeout(() => {
        if (token && !busy && !document.hidden) grab('refresh');
      }, 350);
    }
    document.documentElement.addEventListener('pointerleave', leave);
    document.documentElement.addEventListener('pointerenter', enter);
    window.addEventListener('blur', leave);
    window.addEventListener('focus', enter);
    document.addEventListener('visibilitychange', () => (document.hidden ? leave() : enter()));
  }
  form();
  buttons();
  setMode(narrow ? 'flat' : 'both');
  refresh();
})(window.Box31);
