(function (B) {
  'use strict';
  function stage(m, t) {
    if (m.catchSide === undefined) return '';
    return t === 0
      ? '展开'
      : t < 0.38
        ? '围合盒身'
        : t < 0.545
          ? '先折凹片'
          : t < 0.67
            ? '合拢两翼'
            : t < 0.82
              ? '折入凸片'
              : t < 0.925
                ? '下压穿舌'
                : t < 1
                  ? '松开回弹'
                  : '扣底已合拢';
  }
  // The clickable bottom indicator has a separate camera action. These labels are passive.
  function foldPhase(m, t) {
    if (m.rig) {
      const {steps,setup,phases}=m.rig;
      if(!t)return '展开';
      if(t===1 && m.rig.stopReason)return m.rig.stopReason;
      if(t===1)return m.plate.rig[4]===2?'预折 · 尚未装配':'折叠示意';
      if(t<=setup)return '纸片定位';
      const progress=(t-setup)/(1-setup);
      const phase=phases?.find(([end])=>progress<=end);
      return phase ? phase[1] : '阶段 '+Math.ceil(progress*steps)+' / '+steps;
    }
    if(m.flex)return !t?'展开':t<.54?'折合膜片':t<.72?'收拢封边':'充盈成型';
    if(m.bandForm)return !t?'展开':t<.68?'卷合围条':m.bandForm==='loose'?'分件示意':'盖面就位';
    if(m.pillow)return !t?'展开':t<.5?'压弯弧边':'弧形预折';
    if (m.flatPlate) return '原刀线 · 展开状态';
    if (m.tube) return t===0?'展开':t<.5?'围合盒身':t<.665?'收侧翼':t<1?'插入盖舌':'双插成型';
    if (m.product && !m.pouch) return t===0 ? '展开' : t===1 ? '成型完成' :
      ({cup:'卷合杯壁',label:'包覆环标',band:'折合封套'})[m.product];
    if (m.kit) return B.assemblyPhase(m.kit.style, t);
    if (m.pouch)
      return t === 0
        ? '展开'
        : t < 0.66
          ? m.pouch.fin ? '背部中封' : m.pouch.side ? '沿侧折合' : m.pouch.joined
            ? '沿底折合'
            : '翻转背膜'
          : !m.p.fillLevel ? '平袋合拢' : t < 1 ? '充填鼓起' : '充填完成';
    if (m.wrap)
      return t === 0
        ? '展开'
        : t < 0.38
          ? '立前后壁'
          : t < 0.58
            ? '收副摇盖'
            : t < 0.78
              ? '合端墙'
              : t < 1
                ? '双盖对中'
                : '中缝合拢';
    if (m.panels)
      return t === 0
        ? '展开'
        : t < 0.42
          ? '围合箱身'
          : t < 0.63
            ? '收左右短翼'
            : t === 1
              ? '摇盖合拢'
              : m.p.caseStyle === 0
                ? '长盖对口'
                : t < 0.81
                  ? '落内长盖'
                  : '合外长盖';
    if (m.p.slian === 0) {
      const phases = [
        [0.015, '展开'],
        [0.205, '立前后壁'],
        [0.375, '折入前后耳'],
        [0.475, '立外侧壁'],
        [0.55, '翻折边'],
        [0.665, [2, 5, 16].includes(m.p.fjhxin) ? '卷入内侧壁' : '卷边收翼'],
        [0.855, '合上盒盖'],
        [0.91, [2, 4, 7].includes(m.p.fjhxin) ? '盒盖就位' : '折前插耳'],
        [1, '收前插片'],
      ];
      if (m.p.fjhxin >= 8 && m.p.fjhxin <= 15 && t >= 0.985)
        return t < 1 ? '锁舌回弹' : '插扣就位';
      return phases.find(([end]) => t < end)?.[1] || '折叠完成';
    }
    const hasLock = m.lids.some((q) => q.lock || q.catches);
    if ((hasLock || m.lids.some((q) => q.handleSlot)) && t >= 0.975)
      return t < 1 ? '锁舌回弹' : '插扣就位';
    if (m.lids.some((q) => q.header))
      return t === 0 ? '展开' : t < 0.32 ? '对折吊卡' : t < 0.5 ? '围合盒身' :
        t < 0.61 ? '收侧翼' : t < 0.9 ? '合盖让位' : t < 1 ? '沿吊卡插舌' : '吊卡就位';
    if (hasLock)
      return t === 0
        ? '展开'
        : t < 0.48
          ? '围合盒身'
          : t < 0.615
            ? '锁舌让位'
            : t < 0.8
              ? '合上大盖'
              : t <= 0.82
                ? '大盖就位'
                : t < 0.91
                  ? '锁舌对孔'
                  : '插入锁舌';
    return '';
  }
  Object.assign(B.folding, { stage, foldPhase });
})(globalThis.Box31);
