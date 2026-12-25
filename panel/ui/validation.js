window.Box31.ui.validation = function (app) {
  'use strict';
  const { $, B, plan, session } = app;
  const issue=(key,message)=>({key,message});
  function validate(p = session.params) {
    const t=p.slian, keys=B.dimensionKeys(t,p);
    const [l,w,h]=keys.map(key=>p[key]), extra=p.scsjj ? p.csjj4 : 0;
    const mm=n=>B.fmt(n)+' mm';
    if(t>=6)return B.checkNet(p,issue) || null;
    if(t===1 || t===2 || t===4){
      const wing=w/2+p.zsjg;
      if(wing<=p.zzhd2)return issue('zsjg','防尘翼高 '+mm(wing)+'，须大于纸厚 '+mm(p.zzhd2)+'。');
      if(wing>=l)return issue('zsjg','防尘翼高 '+mm(wing)+'，须小于盒长 '+mm(l)+'。');
    }
    if((t===2 && p.kdhxin<4) || (t===3 && p.sthxin!==2)){
      const space=l-(p.tsys || l===w ? w/2 : w);
      if(space<=2*p.tsbg)return space<=0
        ? issue(keys[0],'扣底凸舌空间不足，请增加盒长或调整凹舌样式。')
        : issue('tsbg','扣底凸舌空间不足，请减小凹舌半径或增加盒长。');
    }
    if(t===0 && [9,13].includes(p.fjhxin) && l<4*p.cskd+extra)
      return issue(keys[0],'两个插锁扣需要至少 '+mm(4*p.cskd+extra)+' 的盒长。');
    if(((t===0 && [11,15].includes(p.fjhxin)) || (t===2 && p.hegk3===6) ||
       (t===3 && [4,6].includes(p.stkxin))) && l<6*p.cskd+extra)
      return issue(keys[0],'两个保险扣需要至少 '+mm(6*p.cskd+extra)+' 的盒长。');
    if((t===1 && [2,5,6].includes(p.hegk)) || (t===2 && p.hegk3===2)){
      const width=p.cskd+p.ckkdd;
      if(p.cskd<=0)return issue('cskd','插舌宽度须大于 0 mm。');
      if(p.csgd<=0)return issue('csgd','插舌高度须大于 0 mm。');
      if(width<=0)return issue('ckkdd','插孔加减量与插舌宽度之和须大于 0 mm。');
      if(width+2*p.skkd>=l)
        return issue(keys[0],'盒长须大于插孔与两侧锁口的总宽 '+mm(width+2*p.skkd)+'。');
      if(p.csgd*2+2*p.zzhd2>=h)
        return issue('csgd','插舌高度加纸厚须小于盒高的一半 '+mm(h/2)+'。');
      if(p.gsgd<=p.zzhd2)return issue('gsgd','盖舌高度须大于纸厚 '+mm(p.zzhd2)+'，才能容纳插孔。');
      if(p.ckgd<=p.zzhd2)return issue('ckgd','插孔高度须大于纸厚 '+mm(p.zzhd2)+'。');
      if(p.ckgd>=p.gsgd)return issue('ckgd','插孔高度须小于盖舌高度 '+mm(p.gsgd)+'。');
      if(p.csk===2 && p.cskk4>=width)return issue('cskk4','半圆直径须小于插孔宽度 '+mm(width)+'。');
    }
    if(t===5){
      if(l===w && p.zzhd1>p.cgjg)return issue('cgjg','正方纸箱的侧盖减高不能小于纸厚 '+mm(p.zzhd1)+'。');
      if(p.zxhxin%2===0 && p.xwsj>=w)return issue('xwsj','箱尾缩进须小于箱宽 '+mm(w)+'。');
      if(p.kckd>=w)return issue('kckd','开槽宽度须小于箱宽 '+mm(w)+'。');
      if(p.zkkd<=0)return issue('zkkd','粘口宽度须大于 0 mm。');
    }
    if(t>0 && t<5){
      if(p.zkwj2*2>=h)return issue('zkwj2','粘口外减须小于盒高的一半 '+mm(h/2)+'。');
      if(p.zkkd2<=0)return issue('zkkd2','粘口宽度须大于 0 mm。');
      if(p.zzhd2*2>=w)return issue('zzhd2','纸厚须小于盒宽的一半 '+mm(w/2)+'。');
    }
    if(t===1 || (t===2 && p.hegk3<5)){
      if(p.gsgd<=0)return issue('gsgd','盖舌高度须大于 0 mm。');
      if(p.skkd*2>=l)return issue('skkd','锁口宽度须小于盒长的一半 '+mm(l/2)+'。');
    }
    if(t===0 && (h<10 || p.zzhd1*2>=h))return issue(keys[2],'盒高至少 10 mm，且须大于两倍纸厚。');
    return null;
  }

  const message=$('alertMessage'), locate=$('locateProblem');
  let marked;
  function fieldName(input){
    return input.id==='bleedMM'?'出血位':input.parentElement.firstChild.textContent.trim();
  }
  function rangeMessage(input){
    if(input.id==='bleedMM' && input.validity.stepMismatch && !input.validity.rangeOverflow && !input.validity.rangeUnderflow)
      return '出血位请按 0.1 mm 的步长填写。';
    return fieldName(input)+'的范围为 '+input.min+' 至 '+app.fields.displayValue(input,+input.max)+'。';
  }
  locate.onclick=()=>{
    if(!marked || !marked.isConnected)return;
    document.body.classList.remove('focus3d');
    app.parameters.focusField(marked);
  };
  // Manual actions get a private snapshot. Never pass an acknowledgement
  // back to the live plan, another drawing, or a subsequent export.
  async function outputOptions(model, action) {
    const field=$('bleedMM');
    if(field.classList.contains('invalid'))throw Error(rangeMessage(field));
    const {dims,bleed,productName}=plan;
    const options={dims,bleed,productName};
    const check=B.checkOutput(model,bleed);
    if(check.error)throw Error(check.error);
    if(!check.warning)return options;
    const dialog=$('outputRisk');
    $('riskTitle').textContent=check.summary;
    $('riskMessage').textContent=model.title+' · 单侧 '+B.fmt(bleed)+' mm\n'+check.detail;
    $('acceptRisk').textContent='仍然'+action;
    dialog.returnValue='';
    dialog.showModal();
    await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
    if(dialog.returnValue!=='continue')return null;
    options.confirmedOverlap=check;
    return options;
  }
  function updateWarnings() {
    const bad=document.querySelector('input.invalid');
    const check=!session.problem && session.model ? B.checkOutput(session.model,plan.bleed) : null;
    const reason=bad ? rangeMessage(bad) : session.problem || check?.error;
    const warning=check?.warning;
    const text=reason || check?.summary || '';
    const target=bad || (session.problemKey ? $('opt-'+session.problemKey) :
      check?.field && text ? $(check.field) : null);
    // Incomplete numbers can be rolled back on blur. Keep their last valid
    // geometry visible too, without turning a temporary edit into a new model.
    const held=!!((session.problem || bad?.closest('#sizes')) && session.model?.ready &&
      B.currentStyle(session.model.p)===B.currentStyle(session.params));
    const key=held && target?.id.startsWith('opt-') ? target.id.slice(4) : '';
    if(session.held!==held || session.conflictKey!==key){
      session.held=held;
      session.conflictKey=key;
      $('alert').parentElement.classList.toggle('held',held);
      $('heldCaption').hidden=!held;
      if(held){
        $('toast').hidden=true;
        app.playback.stop();
      }
      app.render.schedule();
    }
    if(held){
      const p=session.model.p, value=key==='zsjg' ? p.hzkd2/2+p.zsjg : p[key];
      const prior=target?.type==='number' && Number.isFinite(value) ?
        ' · '+(key==='zsjg'?'防尘翼高':fieldName(target))+' '+app.fields.displayValue(target,value) : '';
      $('heldCaption').textContent='上次有效预览'+prior;
    }
    const note=$('bleedNote');
    note.hidden=!plan.bleed || !check;
    note.classList.toggle('warning',!!(check?.error || warning));
    note.textContent=check?.error || warning || '沿外轮廓向外偏移，随 AI 和 SVG 输出。';
    // A structural conflict is a valid numeric edit. Keep it editable and
    // undoable, separate from incomplete numbers that revert on blur.
    if(marked && marked!==target){
      marked.removeAttribute('aria-describedby');
      if(!marked.classList.contains('invalid'))marked.removeAttribute('aria-invalid');
    }
    marked=target;
    if(target){
      target.setAttribute('aria-invalid',String(!!reason));
      target.setAttribute('aria-describedby','alertMessage');
    }
    $('alert').hidden=!text;
    if(message.textContent!==text)message.textContent=text;
    locate.hidden=!target || target.disabled || !!target.closest('[hidden]') || (!!bad && bad.id!=='bleedMM');
    if(!locate.hidden)locate.textContent='调整'+fieldName(target);
    for (const id of ['create', 'export', 'grab', 'saveSVG', 'plateSave']) $(id).disabled = !!reason;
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
    outputOptions,
    updateWarnings,
  };
};
