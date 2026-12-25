window.Box31.ui.library = function (app) {
  'use strict';
  const { $, B, host, notice, session } = app;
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
  let plateFamilies;
  const plateStyles = new Map();
  const refCategories = $('refCategories');

  // Defer both CEP disk reads and inline JSON parsing until the library is opened.
  // Register all styles together so searches and family IDs stay deterministic.
  function loadExtensions() {
    if (plateFamilies) return;
    try {
      const raw = host.referenceData?.();
      if (raw) references = JSON.parse(raw).map(B.referenceSheet);
    } catch {
      notice('本地参考刀线无法读取，参数化结构可正常使用。');
    }
    let rigs = {};
    if (references.length) {
      try {
        rigs = JSON.parse(host.referenceData?.(true) || '{}');
      } catch {
        notice('折叠数据不可用，仅加载展开刀模。');
      }
    }
    plateFamilies = B.installPlates(references, rigs);
    $('toggleRefs').hidden = !plateFamilies.length;
    if (!plateFamilies.length) return;
    const section = document.createElement('optgroup');
    section.label = '扩展刀模 · ' + references.length;
    for (const family of plateFamilies) {
      const label = family.name + ' · ' + family.styles.length;
      section.append(new Option(label, family.t));
      refCategories.add(new Option(label, family.name));
      for (const style of family.styles) plateStyles.set(style.sheet, style);
    }
    $('category').append(section);
  }
  function usePlate(style) {
    const next=B.selectStyle(session.params,style);
    if ($('reference').open) $('reference').close();
    $('catalog').close();
    if (B.currentStyle(session.params)!==style) app.history.applyParameters(next);
    else if (style.sheet) notice('当前刀模已载入，点「重置」可恢复原尺寸。');
  }
  $('usePlate').onclick=()=>usePlate(plateStyles.get(reference));
  const sizeReferencePicker=()=>{refCategories.size=compactPicker.matches?1:Math.max(2,refCategories.options.length);};
  compactPicker.addEventListener('change',sizeReferencePicker);
  refCategories.onchange=()=>{
    $('query').value='';
    showTemplates();
  };
  $('refAI').hidden = !host.active;
  $('closeRef').onclick = $('backRef').onclick = () => $('reference').close();
  $('refSVG').onclick = $('refAI').onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const original=B.sketch(B.selectStyle(B.defaults,plateStyles.get(reference),true));
      const options=await app.validation.outputOptions(original,button.id==='refAI'?'新建到 AI':'导出 SVG');
      if(!options)return;
      if (button.id==='refAI') {
        if(app.sync.linkedDie)app.sync.endDie('新建了其他文档，原刀模已结束同步。');
        await host.create(original, options);
      }
      else await host.save(B.drawingSVG(original,options), B.exportName(original,'刀模',options)+'.svg');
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
    if (!query && $('category').selectedIndex < 0) $('category').value = session.params.slian;
    const groups = query ? [...plateFamilies,...B.families.filter(f=>!f.plates)] : [B.families[Number($('category').value)]];
    const exact=/^\d{5,}$/.test(query) && references.some(s=>s.title.endsWith(' '+query));
    const current = B.currentStyle(session.params);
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
        const next = B.selectStyle(session.params, style),
          button = document.createElement('button');
        let model, hint = /^\d{5,}$/.test(query) ? '相近结构 · 请核对刀线' : '';
        if (style.id==='1-0' && /反插|异向|rte/.test(query)) next.schxin=1;
        if (style.id==='1-0' && /直插|同向|ste/.test(query)) next.schxin=0;
        if (style.id==='2-0' && /自动|ttab/.test(query)) next.kdhxin=5;
        if (style.id==='2-0' && /ttslb/.test(query)) next.kdhxin=2;
        if (style.t===1 && next.schxin!==session.params.schxin) hint=B.options.schxin[next.schxin];
        if (style.t===2 && next.kdhxin!==session.params.kdhxin) hint=B.options.kdhxin[next.kdhxin];
        try {
          model = B.sketch(next);
          if (next.hzcd2 !== session.params.hzcd2) hint = `长度改为 ${B.fmt(next.hzcd2)} mm`;
        } catch (_) {
          model = B.sketch(B.selectStyle(session.params, style, true));
          hint = '需调整参数';
        }
        button.dataset.style = style.id;
        button.setAttribute('aria-pressed', style === current);
        button.innerHTML = `${thumbnail(model)}<span><strong>${style.label}</strong><small>${hint || (query ? name + ' · ' : '') + (model.printDims || model.dims).map(B.fmt).join(' × ') + ' mm'}</small></span>`;
        button.onclick = () => {
          $('catalog').close();
          if (style !== current || B.dieChanged(session.params,next)) app.history.applyParameters(next);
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
    loadExtensions();
    setLibraryMode(false);
    $('category').value = session.params.slian;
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
  return {
    thumbnail,
    loadExtensions,
  };
};
