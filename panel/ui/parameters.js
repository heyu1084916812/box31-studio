window.Box31.ui.parameters = function (app) {
  'use strict';
  const { $, B, host, session } = app;
  let lastFamily;
  function updateGuides() {
    const field=$('bleedMM'), summary=$('guideSummary');
    const active=$('bleed').checked;
    const error=active && field.classList.contains('invalid');
    const bleed=error?'请检查出血值':active?B.fmt(field.valueAsNumber)+' mm':'无出血';
    summary.textContent=[bleed,$('productName').value.trim()].filter(Boolean).join(' · ');
    summary.title=summary.textContent;
    summary.classList.toggle('invalid',error);
  }
  $('productName').addEventListener('input',updateGuides);
  function updateWindow(p) {
    const choice=$('opening').querySelector('.inlineChoice select');
    const film=$('opt-windowFilm');
    const location=p.customWindow?'AI · '+p.customWindow.paths.length+' 条轮廓':
      choice?.selectedOptions[0]?.textContent.replace('盒盖开窗','').replace('盒底开窗','') || (film?'自带开窗':'无');
    const summary=$('windowSummary');
    summary.textContent=location==='无'?'未开窗':[location,film?.selectedOptions[0]?.textContent].filter(Boolean).join(' · ');
    summary.title=summary.textContent;
  }
  const toggle=$('manualToggle'),review=$('manualReview'),rows=$('manualRows');
  function showReview(open){
    review.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(!open)rows.replaceChildren();
  }
  toggle.onclick=()=>{
    showReview(review.hidden);
    if(!review.hidden){
      updateSummaries();
      app.sidebar.reveal(toggle, rows.firstElementChild || toggle);
    }
  };
  function restore(key,name){
    const next=B.restoreSize(session.params,key);
    if(next===session.params)return;
    app.history.applyParameters(next);
    app.notice(name+'已恢复随尺寸推荐。');
    // Return to a stable control. Never place focus on another reset action.
    (toggle.hidden?$('autoSize'):toggle).focus({preventScroll:true});
    app.sidebar.reveal($('sizing'),rows.firstElementChild || $('sizing'));
  }
  function updateReview(manual){
    toggle.hidden=!manual.length;
    if(toggle.hidden)return showReview(false);
    $('manualCount').textContent='手动 '+manual.length+' 项';
    if(review.hidden)return;
    rows.replaceChildren();
    for(const input of manual){
      const key=input.id.slice(4),name=input.parentElement.firstChild.nodeValue.trim();
      const p=session.params,next=B.restoreSize(p,key);
      const row=document.createElement('div'),edit=document.createElement('button'),
        value=document.createElement('span'),reset=document.createElement('button');
      edit.id='manualEdit-'+key;
      edit.textContent=name;
      value.textContent=app.fields.displayValue(input,p[key]);
      edit.append(value);
      edit.title='定位到'+name;
      edit.onclick=()=>focusField(input);
      const auto=['lidDrop','endDepth','wingDepth'].includes(key) && !next[key];
      const target=auto?'自动':app.fields.displayValue(input,next[key]);
      reset.textContent=target;
      reset.dataset.restore=key;
      reset.title='恢复'+name+'的推荐值 '+target;
      reset.setAttribute('aria-label',reset.title);
      app.icons.icon(reset,'reset');
      reset.onclick=()=>restore(key,name);
      row.append(edit,reset);
      rows.append(row);
    }
  }
  function updateSummaries() {
    const p=session.params;
    updateWindow(p);
    const overrides=[];
    for (const [id,summary] of [['basicGroup','basicSummary'],['extra','extraSummary']]) {
      const group=$(id), out=$(summary);
      if(group.hidden)continue;
      const fields=Array.from(group.querySelectorAll('[id^="opt-"]')).filter(el=>!el.parentElement.hidden);
      const manual=fields.filter(el=>el.parentElement.classList.contains('pinned'));
      overrides.push(...manual);
      const value=el=>el.tagName==='SELECT' ? el.selectedOptions[0]?.textContent :
        B.fmt(p[el.id.slice(4)])+(el.id==='opt-fillLevel'?'%':'');
      let caption;
      if (id==='extra') {
        caption=$('dust').hidden ? fields.length+' 项' : $('dustHeight').textContent;
      } else if (fields.length) {
        const first=fields[0];
        if (p.slian<6) caption=fields.slice(0,2).map(value).join(' / ')+' mm';
        else if (first.tagName==='SELECT') caption=value(first);
        else caption=first.parentElement.firstChild.nodeValue.replace(/ [%A-Z0-9]+$/,'')+' '+value(first);
      }
      const describe=el=>el.parentElement.firstChild.nodeValue.trim()+' '+value(el);
      if (manual.length) caption=manual.length===1?'手动 · '+describe(manual[0]):'手动 '+manual.length+' 项';
      out.textContent=caption || '';
      out.title=manual.length?'手动保留：'+manual.map(describe).join('、'):out.textContent;
      out.classList.toggle('manual',!!manual.length);
      if(id==='extra')for(const button of $('paramParts').children){
        const changed=manual.some(input=>input.closest('[data-part]')?.dataset.part===button.dataset.part);
        button.classList.toggle('manual',changed);
        button.setAttribute('aria-label',button.textContent+(changed?'，含手动设置':''));
      }
    }
    updateReview(overrides);
  }
  // Filter existing controls in place. Hidden parts still participate in
  // sizing, validation, undo and the collapsed manual-value summary.
  let partStyle, activePart;
  function choosePart(name) {
    activePart=name;
    for(const el of $('extra').querySelectorAll('[data-part]')){
      if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(el.dataset.part===name));
      else el.classList.toggle('filtered',!!name && el.dataset.part!==name);
    }
  }
  function buildParts() {
    const bar=$('paramParts'),style=B.currentStyle(session.params);
    const groups=Array.from($('advanced').children);
    // Keep the order stable as options add or remove dependent fields.
    const order=['插锁','扣底','翼盖','吊孔','提手','封盖','拉链','排版','成型'];
    groups.sort((a,b)=>order.indexOf(a.dataset.part)-order.indexOf(b.dataset.part));
    if(!$('dust').hidden)groups.unshift($('dust'));
    bar.replaceChildren();
    bar.hidden=groups.length<2 || $('extra').querySelectorAll('label').length<=8;
    bar.classList.toggle('long',groups.length>=5);
    if(style!==partStyle){
      activePart=null;
      showReview(false);
    }
    partStyle=style;
    if(bar.hidden){
      choosePart('');
      activePart=null;
      return;
    }
    function add(name,title){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name || '全部';
      button.dataset.part=name;
      button.title=title;
      button.onclick=()=>{
        choosePart(name);
        app.sidebar.revealGroup($('extra'),bar);
      };
      bar.append(button);
    }
    for(const group of groups)add(group.dataset.part,group.querySelector('strong').textContent);
    add('','显示所有部件');
    if(activePart!=='' && !groups.some(g=>g.dataset.part===activePart))activePart=groups[0].dataset.part;
    choosePart(activePart);
  }
  function focusField(input) {
    if(!input || input.disabled || input.closest('[hidden]'))return;
    const origin=app.sidebar.captureLocation(), reviewing=!review.hidden;
    app.sidebar.showStructure();
    const part=input.closest('.filtered[data-part]'), previous=activePart;
    const closed=input.closest('details:not([open])');
    if(reviewing)showReview(false);
    if(part)choosePart(part.dataset.part);
    if(closed)closed.open=true;
    input.focus({preventScroll:true});
    app.sidebar.reveal(input.closest('label') || input);
    app.sidebar.offerReturn(origin, reviewing || part || closed ? restoreGroups : null);
    if(input.type==='number' || input.type==='text')input.select();
    return input;

    function restoreGroups(){
      if(closed)closed.open=false;
      // The chosen options may have removed the previous part or its manual rows.
      if(part && Array.from($('paramParts').children).some(b=>b.dataset.part===previous))choosePart(previous);
      if(reviewing && !toggle.hidden){
        showReview(true);
        updateSummaries();
      }
    }
  }
  function groupParameters(t) {
    $('basicGroup').hidden=!$('basic').childElementCount;
    $('windowGroup').hidden=!$('opening').childElementCount && $('customOpening').hidden;
    if(lastFamily!==t){
      // Keep adjustment rows immediately reachable on sheets, bags and kits.
      $('basicGroup').open=t>=6;
      lastFamily=t;
    }
    const single=$('basic').childElementCount===1;
    $('basic').classList.toggle('one',single);
    const headings=['背脊与齿扣','粘口与盖舌','粘口与盖舌','粘口与提手','粘口与内盖','粘口与箱盖',
      '箱体与摇盖','热封与袋型','装配尺寸','杯身搭接','标签定位','封套粘口'];
    $('basicHeading').textContent=single && t<6?'粘口':headings[t] || '结构细节';
    $('extraHeading').textContent=$('dust').hidden?'更多参数':$('lockTools').hidden?'防尘翼与细节':'防尘翼与锁孔';
    const sections=[
      ['插舌与锁孔','插锁','cskd csgd csbj csjg ckkdd ckgd cskk4 skkd skgd scsjj csjj4 tskk tsbjj bxbk bxcj'],
      ['扣底与搭接','扣底','tssl tsys tsbg zddx overlap'],
      ['吊孔与提手',t===1 || t===2?'吊孔':'提手','dkpy dkzj degd deng fjck fjcg stgdd tkbjj stcg4 stck4 styk4 skdx szpy tkbj4 tkcd4 tkdx4 tkgd4 hang holeY cordD'],
      ['粘口与封盖','封盖','zkwj zkwj2 zkkd4 cggs cgjg cgks gsgd gsbg zsjc zssj xwsj slxw ngjg ngbj5 ngjd5 wgbj5 wgjd5 seamSide'],
      ['翼盖与扣耳','翼盖','ygbj ygjd ygzd ygbr kekd kebjj tsjg ycng ykkd endRadius wingRadius'],
      ['撕口与拉链','拉链','llhd lckd tear zipper zipY zipW'],
      ['排版与间距','排版','sheetGap doubleCut'],
    ];
    const groups=new Map(),root=$('advanced');
    for(const label of [...root.children]){
      const key=label.querySelector('input,select').id.slice(4);
      const [title,part]=sections.find(([,,keys])=>keys.split(' ').includes(key)) || ['成型细节','成型'];
      if(!groups.has(title)){
        const group=document.createElement('div'),heading=document.createElement('strong'),fields=document.createElement('div');
        group.className='paramGroup';
        group.dataset.part=part;
        heading.textContent=title;
        fields.className='fields';
        group.append(heading,fields);
        root.append(group);
        groups.set(title,fields);
      }
      groups.get(title).append(label);
    }
    buildParts();
  }
  function form() {
    const p = session.params;
    app.fields.identify();
    app.drawing.invalidateNotes();
    const t = p.slian,
      key = B.styleKeys[t],
      j = p[key];
    for (const id of ['structure', 'dims', 'basic', 'advanced', 'wingFields', 'opening']) $(id).replaceChildren();
    $('dust').hidden=true;
    const open = t === 0 ? 'hzkc2' : t <= 2 ? 'hzkc' : t === 7 ? 'bagWindow' : '';
    const fixed = t === 8 && [3, 4, 16].includes(j);
    const cross = (t === 1 || t === 2) && p.windowShape === 3;
    $('moveHint').hidden = !fixed && (!open || !p[open]);
    $('customOpening').hidden = !host.active && !p.customWindow;
    $('readOpening').hidden = !host.active;
    $('clearOpening').hidden = !p.customWindow;
    $('openingStatus').textContent = p.customWindow
      ? '已导入 '+p.customWindow.paths.length+' 条闭合轮廓。'+(host.active?'再次读取可更新。':'更改尺寸前请先移除。')
      : '在 AI 的「开窗」层绘制闭合路径。';
    if (p.customWindow || B.currentStyle(p).spec?.opening) {
      $('moveHint').hidden = true;
      app.fields.field('opening','windowFilm',null,true);
    } else if (open) {
      app.fields.field('opening', open, '开窗', true);
      $('opt-'+open).options[0].textContent='无';
      $('opt-'+open).parentElement.classList.add('inlineChoice');
    }
    if (!p.customWindow && (fixed || (open && p[open]))) {
      app.fields.field('opening', 'windowShape', null, true);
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
        app.fields.field('opening', k);
      $('moveHint').textContent = cross ? '拖动调整高度，跨角宽度控制侧窗。' : '在展开图拖动窗口，右、下为正。';
    }
    $('lockTools').querySelector('label')?.remove();
    $('familyName').textContent = B.families[t].name;
    $('styleName').textContent = B.currentStyle(p).label;
    $('library').setAttribute(
      'aria-label',
      '更换结构：' + B.families[t].name + ' · ' + B.currentStyle(p).label,
    );
    if (!session.model || B.currentStyle(session.model.p) !== B.currentStyle(p)) $('dieIcon').replaceChildren();
    app.fields.stockFields();
    app.artwork.partControls();
    if (t >= 1 && t <= 3) app.fields.field('structure', ['', 'schxin', 'kdhxin', 'sthxin'][t], null, true);
    app.fields.syncStockFields();
    const plate=B.currentStyle(p).sheet;
    const spec=B.currentStyle(p).spec;
    $('sizeHeading').textContent=plate && !spec.xs && spec.bag===undefined ? '展开尺寸' :
      (t===7 || spec?.bag!==undefined) ? '袋身尺寸' : (t===1 || t===2) ? '盒身尺寸' : '结构尺寸';
    $('dims').classList.toggle('pouch', B.dimensionKeys(t,p).length===2);
    $('sealKey').hidden = plate ? !plate.list.some(it=>it.type==='seal') : t !== 7;
    $('creaseKey').hidden = plate ? !plate.list.some(it=>it.type==='crease') : (t === 7 && p.pouchStyle%3===0) || t===9 || t===10;
    $('netHint').hidden = t < 6;
    B.dimensionKeys(t, p).forEach((k, i) =>
      app.fields.field('dims', k, plate ? (spec.bag!==undefined?['袋宽','袋高'][i]:B.labels[k]) : t===9 || t===10 ? B.labels[k] : (t === 7 ? ['袋宽', '袋高'] : ['长 L', '宽 W', '高 H'])[i]),
    );
    if (t >= 6) {
      $('lockTools').hidden = true;
      const [basic, advanced] = B.catalogFields(p);
      $('extra').hidden=!advanced.length;
      basic.forEach((k) => app.fields.field('basic', k, k==='seal' && p.pouchStyle===5 ? '上下封宽 K1' : null));
      advanced.forEach((k) => app.fields.field('advanced', k, null, !!B.options[k]));
      groupParameters(t);
      app.fields.syncSizing();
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
    basic.forEach((k) => app.fields.field('basic', k));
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
      app.fields.field('lockTools', 'csk');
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
      app.fields.field('wingFields','zsjg','翼高增减',!relief);
      if(relief)app.fields.field('wingFields','ygbr','插锁避让');
      if(t!==4 || j===0){
        for(const k of ['zbbg','zbss','hbbg','hbss','ckkd3','ckjg3'])
          if(!(t===2 && j>=5 && k==='ckjg3'))app.fields.field('wingFields',k);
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
        app.fields.field(
          'advanced',
          k,
          null,
          (B.options[k] || []).some((v) => v.length > 6),
        );
    $('extra').hidden = !$('advanced').childElementCount && $('dust').hidden;
    groupParameters(t);
    app.fields.syncSizing();
  }
  return {
    form,
    focusField,
    updateSummaries,
    updateGuides,
  };
};
