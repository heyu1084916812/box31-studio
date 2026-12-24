window.Box31.ui.validation = function (app) {
  'use strict';
  const { $, B, session } = app;
  function validate(p = session.params) {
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
    let reason = bad ? `请输入 ${bad.min} 到 ${bad.max} 之间的数值。` : session.problem;
    $('alert').hidden = !reason;
    $('alert').textContent = reason;
    for (const id of ['create', 'export', 'grab']) $(id).disabled = !!reason;
    if (app.sync.busy) $('grab').disabled = true;
    if ($('pushDie').disabled) $('create').disabled=true;
    const ready = !!session.model?.ready && !reason;
    for (const id of ['save3D', 'saveArt', 'play', 'progress', 'unfold', 'closeBox', 'spin', 'seeLock'])
      $(id).disabled = !ready;
    const flatOnly=!!session.model?.flatPlate;
    $('playbar').hidden=flatOnly;
    $('closeBox').textContent=session.model?.rig?.stopReason?'对位'
      :session.model?.plate?.rig?.[4]===2||session.model?.pillow?'预折':session.model?.bandForm==='loose'?'分件':'成盒';
    if (flatOnly) $('play').disabled=true;
    $('modelHeading').textContent=flatOnly?'展开材质预览':'折叠预览';
    $('shotLabel').textContent=flatOnly?'展开材质':'当前折叠视图';
    $('unavailable').hidden = ready || !!reason;
    $('unavailable').textContent = '此参数组合的外轮廓未闭合，仅显示刀线。请调整尺寸或更换样式。';
  }
  return {
    validate,
    updateWarnings,
  };
};
