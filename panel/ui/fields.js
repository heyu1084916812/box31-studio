window.Box31.ui.fields = function (app) {
  'use strict';
  const { $, B, all, art, session } = app;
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
    app.render.schedule();
  }
  function displayValue(input,value) {
    if(input.tagName==='SELECT')return input.options[value ?? input.selectedIndex]?.textContent || '';
    const key=input.id.slice(4);
    const unit=['scale','fillLevel'].includes(key)?' %':['zbss','hbss','ngjd5','wgjd5','ygjd'].includes(key)?'°':' mm';
    return B.fmt(value ?? input.valueAsNumber)+unit;
  }
  function updateInspection() {
    const key=session.held ? session.conflictKey : selected;
    const input = key && $('opt-' + key);
    if (!input || (session.problem && !session.held) || !session.model) {
      mark = null;
    } else if (markModel !== session.model || mark?.key !== key || mark.conflict!==session.held) {
      mark = B.inspect(session.model, key, session.held);
      mark.conflict=session.held;
      markModel = session.model;
    }
    let caption='';
    if (mark && !session.held) {
      const label=input.parentElement.firstChild.nodeValue.replace(/ (?:%|mm)$/, '');
      const part=input.closest('[data-part]')?.dataset.part;
      const name=part && !label.startsWith(part) ? part+' › '+label : label;
      caption=name+' · '+(mark.used ? displayValue(input) : '当前样式未使用');
    }
    for (const tag of all('.inspect')) {
      tag.hidden = !caption || (!mark.used && ['hzkc','hzkc2'].includes(selected));
      if (tag.textContent!==caption) tag.textContent=caption;
    }
    const model = session.problem || session.held ? null : session.model;
    const rig = model?.rig, angle = $('angle').value;
    const during = range => range && session.progress >= range[0]/100 && session.progress <= range[1]/100;
    const check = during(rig?.bottomReview || rig?.bottomMotion);
    const tuck = during(rig?.tuckMotion) || (rig?.tuckMotion && angle === 'tuck' && !check);
    const phase = tuck ? '查看插舌' : check ? (rig.bottomMotion ? '查看锁底' : '检查盒底')
      : model ? B.stage(model, session.progress) : '';
    const label = model && !check && !tuck ? B.foldPhase(model, session.progress) : '';
    const bottomView = ['under', 'bottom'].includes(angle);
    const showLabel = !!label && (!phase || (!bottomView && session.progress >= 0.48));
    $('foldPhase').hidden = !showLabel;
    $('foldPhase').textContent = label;
    const button = $('checkBottom'), target = tuck ? 'tuck' : 'under';
    const pressed = angle === target;
    button.hidden = !phase;
    button.dataset.angle = pressed ? 'product' : target;
    button.textContent = (check || tuck) && pressed ? '返回' : showLabel && phase ? '看盒底' : phase;
    button.title = pressed ? '返回产品视角' : tuck ? '从开口侧查看插舌' : '斜看盒底 · ' + phase;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', pressed);
  }
  B.options.ygbr=['关闭','自动避让'];
  B.tips.zsjg='防尘翼以盒宽的一半为基准，正数加长，负数缩短。';
  B.tips.ygbr='防尘翼伸入插锁范围时，按舌宽和舌高让出缺口。';
  function syncSizing(){
    $('sizing').hidden=!B.canSize(session.params);
    if($('sizing').hidden)return app.parameters.updateSummaries();
    $('autoSize').checked=session.params.autoSize!==false;
    const manual=B.manualSizeKeys(session.params);
    for(const el of $('sizes').querySelectorAll('[id^="opt-"]')){
      const key=el.id.slice(4);
      if(document.activeElement!==el && !el.classList.contains('invalid'))el.value=session.params[key];
      const pinned=manual.has(key);
      el.parentElement.classList.toggle('pinned',pinned);
      el.title=pinned?'手动设置，改尺寸时保留。点「手动」清单可单独恢复推荐值。':'';
    }
    if($('dust').hidden)return app.parameters.updateSummaries();
    for(const key of ['zbss','hbss','zbbg','hbbg']){
      const el=$('opt-'+key);
      if(el)el.parentElement.hidden=session.params.hzkd2<31;
    }
    const height=session.params.hzkd2/2+session.params.zsjg;
    $('dustHeight').textContent='翼高 '+B.fmt(height)+' mm';
    const notch=height-(session.params.hzcd2-session.params.cskd)/2>1e-8;
    $('wingNote').textContent='翼高 = 盒宽一半 + 增减量。'+
      (session.params.hzkd2<31 && $('opt-zbss')?'窄翼的斜边角度与半径由刀模确定。':'')+(!$('opt-ygbr')?'':
      !notch?'当前未伸入插锁范围。':!session.params.ygbr?'已关闭避让，可能与插锁干涉。':
      '已避让插锁。舌宽决定缺口深度，舌高决定横向位置。');
    app.parameters.updateSummaries();
  }
  function syncEdit(input){
    // The open comparison grows above this field on the first keystroke.
    // A cancelled edit shrinks it on blur, when activeElement is already gone.
    if($('manualReview').hidden || !input.closest('details'))return syncSizing();
    const y=input.getBoundingClientRect().top;
    syncSizing();
    input.closest('aside').scrollTop+=input.getBoundingClientRect().top-y;
  }
  $('autoSize').onchange=()=>{
    const next={...session.params,autoSize:$('autoSize').checked};
    app.history.applyParameters(B.sizeToFit(next));
  };
  $('fitSize').onclick=()=>app.history.applyParameters(B.restoreSize(session.params));
  function field(group, key, label, wide = false, source = session.params) {
    const lab = document.createElement('label');
    lab.textContent = label || custom[key] || B.labels[key] || key;
    if (wide) lab.className = 'wide';
    if (B.tips[key]) lab.title = B.tips[key];
    const values = B.options[key],
      el = document.createElement(values ? 'select' : 'input');
    el.id = 'opt-' + key;
    if (values) {
      lab.classList.add('choice');
      values.forEach((name, i) =>
        el.add(new Option(name === '锁扣吊孔-无' ? '常规（无锁扣、吊孔）' : name, i)),
      );
      el.onchange = () => {
        app.history.applyParameters(B.sizeToFit(B.changeValue({ ...session.params }, key, Number(el.value)),key));
        identify(key, true);
      };
    } else {
      el.type = 'number';
      el.min =
        key === 'windowX' || key === 'windowY' ? -3000 : key === 'ckkdd'
          ? -10
          : source === art && key !== 'scale'
            ? -3000
            : B.dimensionKeys(session.params.slian, session.params).includes(key)
              ? 10
              : key === 'scale'
                ? 5
                : 0;
      el.max = key === 'scale' ? 600 : key === 'fillLevel' ? 100 : 3000;
      el.step =
        (source === session.params && session.params.slian >= 6) || ['windowX', 'windowY', 'zzhd1', 'zzhd2', 'xgbc', 'xwsj', 'ckkdd', 'ckgd'].includes(key)
          ? 0.1
          : 1;
      if(key==='zsjg')el.min=-3000;
      if(source===session.params && session.params.slian<=5 && ['basic','advanced','wingFields'].includes(group))el.step=.1;
      if (key==='bandH') el.step=.001;
      if (source===session.params && B.currentStyle(session.params).sheet && B.dimensionKeys(session.params.slian,session.params).includes(key)) {
        el.classList.add('plateDimension');
        el.step=.001;
        el.max=5000;
      }
      if (B.gaugeRange[key]) {
        el.step = key === 'filmGauge' ? 0.01 : 0.05;
        [el.min, el.max] = B.gaugeRange[key];
      }
      let cancelEdit, initialValue;
      el.onfocus = () => {
        cancelEdit = null;
        initialValue = source[key];
      };
      el.oninput = () => {
        const val = el.valueAsNumber;
        if (!Number.isFinite(val) || val < +el.min || val > +el.max) {
          el.classList.add('invalid');
          el.setAttribute('aria-invalid', 'true');
          app.validation.updateWarnings();
          return;
        }
        el.classList.remove('invalid');
        el.removeAttribute('aria-invalid');
        if (source[key] === val) {
          app.validation.updateWarnings();
          return;
        }
        if (source === session.params && !cancelEdit) {
          cancelEdit = app.history.checkpoint(key !== 'fillLevel', true);
        }
        if (source === session.params) {
          B.sizeToFit(B.changeValue(session.params, key, val),key);
          syncEdit(el);
          if (B.currentStyle(session.params).sheet && session.params.keepRatio) {
            for (const other of ['sheetWidth','sheetHeight'])
              if (key!==other && $('opt-'+other)) $('opt-'+other).value=session.params[other];
          }
          syncStockFields();
        } else source[key] = val;
        app.render.refresh();
      };
      el.onblur = () => {
        if (el.classList.contains('invalid')) {
          // A legal prefix such as 350 in 3500 is a live preview, not a commit.
          // Restore auto sizing, the other plate dimension and stock as one edit.
          if(source===art) source[key]=initialValue;
          else if(source===session.params && cancelEdit){
            const before=cancelEdit();
            if(before){
              for(const k of Object.keys(source))if(!(k in before))delete source[k];
              Object.assign(source,before);
              for(const input of $('sizes').querySelectorAll('[id^="opt-"]'))
                input.value=source[input.id.slice(4)];
              syncStockFields();
              syncEdit(el);
            }
          }
          el.value = source[key];
          el.classList.remove('invalid');
          el.removeAttribute('aria-invalid');
          app.render.refresh();
          app.validation.updateWarnings();
          app.notice(lab.firstChild.nodeValue+'超出范围或为空，已恢复为 '+B.fmt(source[key])+'。');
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
    const stock = B.stockOf(session.params),
      select = $('stock');
    select.replaceChildren(new Option('自动 · 按最长边', 'auto'));
    for (const option of stock.choices) select.add(new Option(option.name, option.id));
    $('gaugeField').replaceChildren();
    const name=stock.key==='filmGauge'?'膜厚':stock.key==='board'||stock.key==='kitGauge'?'板厚':'纸厚';
    field('gaugeField', stock.key, name, true);
    $('gaugeLabel').textContent=name+' mm';
    $('editGauge').onclick=()=>app.drawing.focusMeasure(stock.key);
  }
  function syncStockFields() {
    const stock = B.stockOf(session.params),
      input = $('opt-' + stock.key);
    if (document.activeElement !== input) input.value = session.params[stock.key];
    $('editGauge').textContent=B.fmt(session.params[stock.key]);
    $('editGauge').setAttribute('aria-label','编辑'+$('gaugeLabel').textContent+'，当前 '+$('editGauge').textContent);
    $('grainRow').hidden = !stock.flute;
    $('grain').value = stock.grain;
    $('stock').value = stock.selected;
    $('finish').value = stock.finish;
    $('swatch').style.backgroundColor = `rgb(${stock.face.join(',')})`;
    $('restoreGauge').hidden = !stock.custom;
    const thickHanger = session.params.slian === 2 && [3, 4].includes(session.params.hegk3) && session.params.zzhd2 >= 0.8;
    if ($('opt-kdhxin')) {
      $('opt-kdhxin').value = session.params.kdhxin;
      for (const o of $('opt-kdhxin').options)
        o.disabled = thickHanger && [0, 1, 4].includes(Number(o.value));
    }
    $('stockNote').textContent =
      (stock.selected === 'auto'
        ? stock.name + ' · '
        : stock.custom
          ? '自定厚度 · 标称 ' + B.fmt(stock.gauge) + ' mm · '
          : '') +
      (B.currentStyle(session.params).sheet ? '材质用于预览，厚度不改变原刀线。' : session.params.slian===10 ? '膜厚用于环标贴合，瓶罐轮廓仅供示意。' : thickHanger
        ? '厚板吊孔限右盖。'
        : stock.flute
          ? '厚度参与结构计算，楞向仅作 3D 示意。'
          : stock.key === 'filmGauge'
            ? '膜厚用于对合，底色和光泽仅影响 3D。'
            : '厚度参与结构计算，底色和光泽仅影响 3D。');
  }
  $('stock').onchange = () => app.history.applyParameters(B.sizeToFit(B.chooseStock(session.params, $('stock').value),B.stockOf(session.params).key));
  $('restoreGauge').onclick = () => app.history.applyParameters(B.sizeToFit(B.chooseStock(session.params, B.stockOf(session.params).id),B.stockOf(session.params).key));
  $('grain').onchange = () => app.history.applyParameters({ ...session.params, [B.stockOf(session.params).key + 'Grain']: $('grain').value });
  $('finish').onchange = () => app.history.applyParameters({ ...session.params, [B.stockOf(session.params).key + 'Finish']: $('finish').value });
  return {
    get selected() { return selected; },
    get mark() { return mark; },
    identify,
    displayValue,
    updateInspection,
    syncSizing,
    field,
    stockFields,
    syncStockFields,
  };
};
