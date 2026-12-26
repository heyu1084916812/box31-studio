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
  let references = [], plateFamilies, reference, index, records, plateSection, pending;
  let view = 'all', clearing = false;
  const templates = $('templates'), query = $('query'), category = $('category');
  const views = $('libraryViews').querySelectorAll('[data-view]');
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
    renderGroups();
  }
  function renderGroups() {
    plateSection?.remove();
    refCategories.replaceChildren();
    plateStyles.clear();
    $('toggleRefs').hidden = !plateFamilies.length;
    if (!plateFamilies.length) return;
    const section = plateSection = document.createElement('optgroup');
    section.label = '扩展刀模 · ' + references.length;
    for (const family of plateFamilies) {
      const label = family.name + ' · ' + family.styles.length;
      section.append(new Option(label, family.t));
      refCategories.add(new Option(label, family.name));
      for (const style of family.styles) plateStyles.set(style.sheet, style);
    }
    $('category').append(section);
  }
  function refreshCatalog() {
    if (!pending || B.currentStyle(session.params)?.sheet) return;
    const load = pending;
    pending = null;
    try {
      const {refs,rigs} = load();
      if (!Array.isArray(refs) || !refs.length || !rigs || typeof rigs !== 'object') return;
      const next = refs.map(B.referenceSheet);
      plateFamilies = B.installPlates(next,rigs,true);
      references = next;
      index = undefined;
      renderGroups();
      notice('扩展刀模已刷新。');
    } catch {
      notice('已保留当前刀模库，新版将在更新完成后加载。');
    }
  }
  function choose(style, next) {
    const id = index.key(style,next);
    const same = style === B.currentStyle(session.params);
    if ($('reference').open) $('reference').close();
    $('catalog').close();
    if (!same || (!style.sheet && B.dieChanged(session.params,next))) app.history.applyParameters(next);
    else if (style.sheet) notice('当前刀模已载入，点「重置」可恢复原尺寸。');
    if (!index.get(id)) return notice('刀模标识有冲突，本次选择未记入最近使用。');
    records.used(id);
    if (records.warning) notice(records.warning);
  }
  $('usePlate').onclick = () => {
    const style = plateStyles.get(reference);
    choose(style,B.selectStyle(session.params,style));
  };
  const sizeReferencePicker = () => {
    refCategories.size = compactPicker.matches ? 1 : Math.max(2,refCategories.options.length);
  };
  compactPicker.addEventListener('change',sizeReferencePicker);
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
  function preview(sheet) {
    reference = sheet;
    $('refTitle').textContent = sheet.title;
    $('refPreview').innerHTML = thumbnail(sheet);
    const types = new Set(sheet.list.map(it => it.type));
    const keys = {cut:'红色裁切',crease:'蓝色压痕',seal:'紫色热封',halfcut:'棕色半穿',perf:'绿色齿刀'};
    const source = sheet.group.startsWith('礼盒') ? 'Pacdora' : '盒艺家';
    const mode = plateStyles.get(sheet).spec.mode;
    $('refInfo').textContent = source+' · '+sheet.dims.join(' × ')+' mm · '+Array.from(types,t=>keys[t]).join(' / ')+
      '。使用刀模后可调尺寸、贴图、开窗和设置出血。'+
      (mode==='展开材质'?'支持展开材质预览，未配置折叠。':'支持'+mode+'预览。');
    $('reference').showModal();
  }

  const sectionOf = style => sections[style.t]?.filter(([,first]) => first <= style.j).pop()?.[0] || '';
  const plateTerms = sheet => (sheet.group+sheet.title+plateStyles.get(sheet).spec.mode).toLowerCase();
  const variants = {
    '1-0': [['schxin',0,/直插|同向|ste/], ['schxin',1,/反插|异向|rte/]],
    '2-0': [['kdhxin',5,/自动|ttab/], ['kdhxin',2,/ttslb/]],
  };
  // A search may configure a new selection. Filtering saved choices must
  // never turn a saved reverse tuck into a straight tuck, or vice versa.
  function matchCore(style, words, saved, exactNumber) {
    const family = B.families[style.t].name;
    const department = departments.find(([,ids]) => ids.includes(style.t))?.[0];
    const terms = (family+style.label+sectionOf(style)+department+
      (style.label.includes('吊孔')?'挂孔 吊卡':'')).toLowerCase();
    const aliases = related[style.id] || '';
    const options = saved ? {...saved} : {};
    let similar = false;
    for (const word of words) {
      if (style.id === word || terms.includes(word)) continue;
      if (saved && Object.entries(saved).some(([k,v]) => B.options[k][v].includes(word))) continue;
      if (!aliases.includes(word) || (word === exactNumber && !aliases.split(' ').includes(word))) return;
      const variant = variants[style.id]?.find(([,,pattern]) => pattern.test(word));
      if (!variant) {
        similar = true;
        continue;
      }
      const [key,value] = variant;
      if (saved) {
        const actual = saved[key];
        if (key === 'schxin' && actual % 2 !== value) return;
        if (key === 'kdhxin' && (value === 5 ? actual < 4 : actual !== value)) return;
      } else {
        if (options[key] !== undefined && options[key] !== value) return;
        options[key] = value;
      }
    }
    return {style,options,rank:similar ? 2 : 0};
  }

  function searchEntries(words, saved) {
    const number = words.find(w => /^\d+$/.test(w));
    const exact = number && references.some(s => s.title.endsWith(' '+number)) ? number : '';
    const plates = new Map();
    for (const [sheet,style] of plateStyles) {
      if (exact && !sheet.title.endsWith(' '+number)) continue;
      if (words.every(w => plateTerms(sheet).includes(w)))
        plates.set(style,{style,rank:number && !exact ? 1 : 0});
    }
    $('toggleRefs').textContent = view === 'refs' ? '全部刀模' : '扩展刀模 · '+(plates.size || references.length);
    if (saved) {
      const entries = [];
      for (const savedId of saved) {
        const entry = index.get(savedId);
        if (!entry) {
          if (!words.length) entries.push({missing:true,savedId});
          continue;
        }
        const {style,options} = entry;
        const result = style.sheet ? plates.get(style) : matchCore(style,words,options,exact);
        if (result) entries.push({...result,savedId});
      }
      return entries;
    }
    if (!words.length) {
      if (view === 'refs')
        return [...plates.values()].filter(({style}) => style.sheet.group === refCategories.value);
      return B.families[Number(category.value)].styles.map(style => ({style}));
    }
    const entries = [...plates.values()];
    if (view !== 'refs') {
      for (const family of B.families) {
        if (family.plates) continue;
        for (const style of family.styles) {
          const result = matchCore(style,words,null,exact);
          if (result) entries.push(result);
        }
      }
    }
    return entries;
  }

  function showWarning() {
    $('libraryWarning').textContent = records.warning;
    $('libraryWarning').hidden = !records.warning;
  }
  function addStar(row, id, title, removable = false) {
    const label = document.createElement('label');
    label.className = 'favorite';
    const star = document.createElement('input');
    star.type = 'checkbox';
    star.checked = records.lists.favorites.includes(id);
    star.disabled = !removable && !index.get(id);
    const icon = document.createElement('i');
    app.icons.icon(icon,'star');
    label.append(star,icon);
    row.append(label);
    function describe() {
      label.title = star.disabled ? '刀模标识有冲突，无法收藏' : (star.checked ? '取消收藏' : '收藏')+' · '+title;
      star.setAttribute('aria-label',label.title);
    }
    describe();
    star.onchange = () => {
      records.favorite(id,star.checked);
      describe();
      showWarning();
      if (view !== 'favorites') return;
      const stars = () => Array.from(templates.querySelectorAll('.favorite input'));
      const i = stars().indexOf(star), scroll = templates.scrollTop;
      showTemplates();
      templates.scrollTop = scroll;
      const remaining = stars();
      (remaining[i] || remaining[i-1] || query).focus();
    };
  }

  function rowButton(title, hint, model) {
    const row = document.createElement('div'), button = document.createElement('button');
    row.className = 'template';
    button.innerHTML = (model ? thumbnail(model) : '') + '<span><strong></strong><small></small></span>';
    button.querySelector('strong').textContent = title;
    button.querySelector('small').textContent = hint.replace(/ mm$/,'\u00a0mm');
    row.append(button);
    templates.append(row);
    return button;
  }
  function unavailable(id, reason, title = '无法确认原刀模') {
    const button = rowButton(title,reason);
    button.disabled = true;
    if (view === 'favorites') addStar(button.parentElement,id,title,true);
  }

  function renderEntry({style,options,missing,savedId}, searching) {
    if (missing) return unavailable(savedId,'请补回扩展库或重新选款');
    const {sheet,label,t} = style;
    const family = B.families[t].name;
    const next = B.selectStyle({...session.params,...options},style);
    const id = index.key(style,next);
    const saved = !!savedId;
    const title = !sheet && (searching || saved) ? family+' · '+label : label;
    if (saved && savedId !== id) return unavailable(savedId,'当前纸厚不支持此盖向，请调整纸厚',title);
    const variant = Object.entries(index.get(id)?.options || {}).map(([k,v]) => B.options[k][v]).join(' · ');
    let model = sheet, hint;
    if (sheet) {
      hint = style.spec.mode+' · '+sheet.dims.join(' × ')+' mm';
    } else {
      try {
        model = B.sketch(next);
        hint = (model.printDims || model.dims).map(B.fmt).join(' × ')+' mm';
        if (next.hzcd2 !== session.params.hzcd2) hint = '长度改为 '+B.fmt(next.hzcd2)+' mm';
      } catch {
        model = B.sketch({...B.selectStyle(session.params,style,true),...options});
        hint = '需调整参数';
      }
      if (variant && (saved || searching)) hint = variant+' · '+hint;
    }
    const button = rowButton(title,hint,model);
    button.dataset.style = style.id;
    if (sheet) button.dataset.plate = label;
    button.setAttribute('aria-pressed',style === B.currentStyle(session.params) && id === index.key(style,session.params));
    button.onclick = view === 'refs' ? () => preview(sheet) : () => choose(style,next);
    addStar(button.parentElement,id,[family,label,variant].filter(Boolean).join(' · '));
  }

  function showTemplates() {
    const refs = view === 'refs', saved = records.lists[view];
    const text = query.value.trim().toLowerCase();
    const words = text ? text.split(/\s+/) : [];
    const picker = refs ? refCategories : category;
    if (text) picker.selectedIndex = -1;
    else if (picker.selectedIndex < 0) picker.value = refs ? references[0].group : session.params.slian;
    $('filters').classList.toggle('listOnly',!!saved);
    $('filters').classList.toggle('searching',!!text);
    $('clearRecent').hidden = view !== 'recent';
    $('clearRecent').disabled = !records.lists.recent.length;
    $('clearRecent').textContent = '清空';
    clearing = false;
    showWarning();
    templates.replaceChildren();
    const entries = searchEntries(words,saved);
    const headings = ['精确匹配','编号部分匹配','相近结构 · 请核对刀线'];
    if (text) entries.sort((a,b) => a.rank - b.rank);
    let previous = '';
    for (const entry of entries) {
      const heading = text ? headings[entry.rank] :
        saved || refs ? '' : sectionOf(entry.style);
      if (heading && heading !== previous) {
        const h = document.createElement('h3');
        h.textContent = previous = heading;
        templates.append(h);
      }
      renderEntry(entry,!!text);
    }
    const count = entries.length;
    let hint = text ? '搜索结果' : saved ? (view === 'recent' ? '最近选用' : '我的收藏') :
      refs ? refCategories.value : B.families[Number(category.value)].name;
    hint += ' · '+count+' 款　'+(refs ? '点击预览大图' : '选择后保留图稿');
    if (!count) hint = text ? '没有找到结构，试试其他名称或编号。' :
      view === 'favorites' ? '点刀模旁的星标，即可在这里找到它。' : '选用刀模后，最近 12 款会显示在这里。';
    $('catalogHint').textContent = hint;
    templates.scrollTop = 0;
  }

  function setView(name) {
    view = name;
    const refs = view === 'refs';
    for (const button of views) button.setAttribute('aria-pressed',button.dataset.view === name);
    category.hidden = view !== 'all';
    refCategories.hidden = !refs;
    if (refs) sizeReferencePicker();
    $('catalogTitle').textContent = refs ? '扩展刀模' : '选择包装结构';
    query.placeholder = ({all:'搜索结构、编号或“分步折叠”',refs:'搜索扩展名称、编号或预览方式',
      favorites:'搜索收藏',recent:'搜索最近使用'})[view];
    query.setAttribute('aria-label',query.placeholder);
    const words = query.value.trim().toLowerCase().split(/\s+/);
    if (!refs || !references.some(s => words.every(w => plateTerms(s).includes(w)))) query.value = '';
    showTemplates();
  }
  for (const button of views) button.onclick = () => setView(button.dataset.view);
  $('toggleRefs').onclick = () => setView(view === 'refs' ? 'all' : 'refs');
  $('clearRecent').onclick = () => {
    if (!clearing) {
      clearing = true;
      $('clearRecent').textContent = '确认清空';
      return;
    }
    records.clearRecent();
    setView('recent');
    query.focus();
  };
  refCategories.onchange = category.onchange = () => {
    query.value = '';
    showTemplates();
  };
  query.oninput = showTemplates;
  $('library').onclick = () => {
    loadExtensions();
    refreshCatalog();
    index ||= B.libraryIndex(B.families.flatMap(f => f.styles));
    records ||= B.libraryLists();
    category.value = session.params.slian;
    setView('all');
    $('catalog').showModal();
    if (!compactPicker.matches) category.selectedOptions[0]?.scrollIntoView({block:'nearest'});
    templates.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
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
    queueCatalog(load) { pending = load; },
  };
};
