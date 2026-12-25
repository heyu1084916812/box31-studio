// Local parametric nets. All marks, scores, UV boundaries and exports use sheet millimetres.
(function (B) {
  'use strict';
  if (!B.nets && typeof require === 'function') {
    require('./dielines/paths');
    require('./dielines/carton');
    require('./dielines/pouch');
    require('./dielines/containers');
  }
  const { slotted, wrap, wrapDepths, pouch, productNet } = B.nets;
  B.options.slian.push('瓦楞坑箱', '软包装袋', '组合盒', '纸杯', '瓶罐标签', '餐盒封套');
  B.styleKeys.push('caseStyle', 'pouchStyle', 'kitStyle', 'cupStyle', 'labelStyle', 'bandStyle');
  const cups = [
    [80, 56, 90],
    [90, 60, 110],
    [90, 60, 135],
  ];
  const jars = [
    [58.1, 155, 78, 16],
    [70.5, 85, 48, 11],
  ];
  Object.assign(B.options, {
    bagWindow: ['不开窗', '正面开窗', '背面开窗'],
    cupStyle: ['8 oz · 单层纸杯', '12 oz · 单层纸杯', '16 oz · 单层纸杯'],
    labelStyle: ['果汁瓶 · 250 ml 环标', '玻璃罐 · 250 ml 环标'],
    bandStyle: ['快餐盒 · 两端开口封套'],
    kitStyle: [
      '天地盖',
      '抽屉盒',
      '书型翻盖盒',
      '开窗蛋糕礼盒',
      '香水开窗抽屉盒',
      '翻盖磁吸礼盒 · 带前襟',
      '半穿天地盖',
      '天包地 · 全盖',
      '珠宝抽屉盒 · 指扣',
      '双开门礼盒',
      '滑套礼盒 · 窄腰封',
      '开顶陈列托盘',
      '穿绳手提天地盖',
      '丝带孔翻盖礼盒',
      '平口天地盖 · 卡纸围条',
      '双侧指扣天地盖',
      '开窗翻盖甜品盒',
    ],
    caseStyle: ['0201 平口对口', '0202 搭接开槽', '0203 全叠开槽', '中封纸箱'],
    seamSide: ['左粘口', '右粘口'],
    pouchStyle: ['三边封袋 · 双片', '三边封袋 · 底折连片', '自立袋 · W 底折', '四边封袋 · 双片', '三边封袋 · 侧折连片', '中封枕式袋'],
    zipper: ['无拉链', '带拉链'],
    hang: ['无挂孔', '圆形挂孔', '飞机孔'],
  });
  Object.assign(B.defaults, {
    cupStyle: 0,
    cupTop: 80,
    cupBase: 56,
    cupHeight: 90,
    lap: 5,
    labelStyle: 0,
    jarD: 58.1,
    jarH: 155,
    labelH: 78,
    fromBase: 16,
    labelGap: 3,
    bandStyle: 0,
    bandL: 252,
    bandW: 149,
    bandH: 60.325,
    bandTab: 15,
    fillLevel: 100,
    gusset: 22,
    bagWindow: 0,
    flapDrop: 28,
    thumbRadius: 12,
    doorGap: 2,
    beltWidth: 72,
    tieWidth: 12,
    cordD: 5,
    collarRise: 16,
    finWidth: 10,
    bagWinW: 80,
    bagWinH: 55,
    kitWinW: 120,
    kitWinH: 75,
    kitStyle: 0,
    kitL: 180,
    kitW: 120,
    kitH: 45,
    kitGauge: 0.5,
    clearance: 0.8,
    lidDrop: 0,
    sleeveTab: 18,
    sheetGap: 12,
    filmGauge: 0.1,
    caseStyle: 0,
    caseL: 280,
    caseW: 180,
    caseH: 160,
    board: 2.5,
    seamSide: 0,
    glue: 30,
    slot: 6,
    overlap: 20,
    wrapL: 350,
    wrapW: 200,
    wrapH: 50,
    endDepth: 0,
    wingDepth: 0,
    endRadius: 10,
    wingRadius: 5,
    pouchStyle: 0,
    bagW: 150,
    bagH: 200,
    seal: 5,
    tear: 20,
    doubleCut: 5,
    bagRadius: 0,
    zipper: 0,
    zipY: 35,
    zipW: 12,
    hang: 0,
    holeY: 5,
  });
  Object.assign(B.labels, {
    bagWinW: '窗宽',
    bagWinH: '窗高',
    kitWinW: '窗宽',
    kitWinH: '窗高',
    bagWindow: '开窗',
    gusset: '折底深度',
    flapDrop: '前襟高度',
    doorGap: '双门中缝',
    beltWidth: '腰封宽度',
    tieWidth: '丝带孔宽',
    cordD: '绳孔直径',
    collarRise: '围条露高',
    finWidth: '中封宽 K2',
    thumbRadius: '指扣半径',
    cupTop: '口径',
    cupBase: '底径',
    cupHeight: '杯高',
    lap: '杯口搭接',
    jarD: '身径',
    jarH: '总高',
    labelH: '标高',
    fromBase: '距底',
    labelGap: '接缝留空',
    bandTab: '粘口宽度',
    fillLevel: '充盈度 %',
    kitGauge: '板厚',
    filmGauge: '膜厚',
    clearance: '单边间隙',
    lidDrop: '盖深',
    sleeveTab: '外套粘口',
    sheetGap: '刀模间距',
    board: '瓦楞纸厚',
    glue: '糊口宽 G',
    slot: '槽宽',
    overlap: '摇盖搭接 OL',
    seamSide: '粘口位置',
    endDepth: '端墙宽 F',
    wingDepth: '副摇盖宽 F1',
    endRadius: '端墙圆角',
    wingRadius: '副翼圆角',
    seal: '边封宽 K',
    tear: '易撕口距顶',
    doubleCut: '双刀位 F',
    bagRadius: '袋角半径',
    zipper: '拉链',
    zipY: '拉链距顶',
    zipW: '拉链宽度',
    hang: '挂孔',
    holeY: '孔顶距边',
  });
  Object.assign(B.tips, {
    lidDrop: '0 表示自动取盒高的 70%。',
    clearance: '在板厚以外预留的单边装配间隙。',
    sheetGap: '只改变两片在平面图稿上的距离，不改变成盒尺寸。',
    slot: '相邻摇盖之间的切除宽度，含两侧各半槽。',
    overlap: '两片外摇盖合拢后相互覆盖的宽度。',
    endDepth: '0 表示跟随箱高。',
    wingDepth: '0 表示随箱高和纸厚计算，两翼不相交。',
    doubleCut: '前后膜净间距为两倍 F。',
    tear: '距袋口的距离；0 关闭易撕口。',
    bagRadius: '0 为直角。',
    holeY: '从袋口量至孔顶。圆孔直径 6 mm，飞机孔 32 × 9 mm。',
  });
  const dims = B.dimensionKeys;
  B.dimensionKeys = (t, p = B.defaults) =>
    B.families?.[t]?.plates ? B.currentStyle(p).fields : t === 9
      ? ['cupTop', 'cupBase', 'cupHeight']
      : t === 10
        ? ['jarD', 'jarH', 'labelH']
        : t === 11
          ? ['bandL', 'bandW', 'bandH']
          : t === 8
            ? ['kitL', 'kitW', 'kitH']
            : t === 6
              ? p.caseStyle === 3
                ? ['wrapL', 'wrapW', 'wrapH']
                : ['caseL', 'caseW', 'caseH']
              : t === 7
                ? ['bagW', 'bagH']
                : dims(t);
  // Every selectable die has one ID. Material, flap orientation and closures
  // are orthogonal settings, never extra entries masquerading as new dies.
  B.families = B.options.slian.map((name, t) => ({
    name,
    key: B.styleKeys[t],
    styles: B.options[B.styleKeys[t]].map((label, j) => ({
      id: `${t}-${j}`,
      t,
      j,
      label: label === '锁扣吊孔-无' ? '常规' : label,
    })),
  }));
  B.currentStyle = (p) => {
    const family = B.families[p.slian];
    return family.styles[p[family.key]];
  };
  B.selectStyle = (p, style, reset = false) => {
    const { t, j } = style;
    const next = { ...(reset ? B.defaults : p), slian: t, [B.styleKeys[t]]: j };
    if (reset || B.currentStyle(p) !== style) {
      next.customWindow = null;
      if (style.sheet) B.resetPlate(next,style);
    }
    if (reset || j !== p[B.styleKeys[t]]) {
      if (t === 9) [next.cupTop, next.cupBase, next.cupHeight] = cups[j];
      if (t === 10) [next.jarD, next.jarH, next.labelH, next.fromBase] = jars[j];
    }
    // Keep dimensions entered in the editor. For stock templates without
    // custom sizes the original double-catch preset still needs six tongues.
    const double=(t===2 && j===6) || (t===3 && [4,6].includes(j));
    if (!reset && (next.sized?.[B.dimensionKeys(t,next)[0]] || (double && next.autoSize)))
      return B.sizeToFit(B.fitStock(next));
    if (double && next.autoSize===undefined) {
      const min = 6 * next.cskd + (next.scsjj ? next.csjj4 : 0);
      if (next.hzcd2 < min) next.hzcd2 = Math.max(200, min);
    }
    B.fitStock(next);
    return next;
  };
  B.kitBase = [0, 1, 2, 0, 1, 2, 0, 0, 1, 3, 1, 4, 0, 2, 0, 0, 2];
  B.kitParts = (j) => j === 11 ? ['底托'] : j === 14 ? ['底托','上盖','围条'] :
    ['底托', ['上盖','外套','书壳','双门外壳'][B.kitBase[j]]];
  function groups(p) {
    if (B.families[p.slian].plates) {
      const {spec}=B.currentStyle(p);
      if(spec.flex)return [p.keepRatio?['fillLevel']:[],['keepRatio']];
      return [spec.xs?[]:[spec.bag!==undefined?'fillLevel':'keepRatio'],[]];
    }
    if (p.slian === 9) return [['lap'], []];
    if (p.slian === 10) return [['fromBase', 'labelGap'], []];
    if (p.slian === 11) return [['bandTab'], []];
    if (p.slian === 8 && p.kitStyle === 11) return [[], []];
    if (p.slian === 8)
      return [
        [
          'clearance',
          ...({5:['flapDrop'],8:['thumbRadius'],9:['doorGap'],10:['beltWidth'],12:['cordD'],
            13:['tieWidth'],14:['collarRise','sleeveTab'],15:['thumbRadius']}[p.kitStyle] || []),
          ...([0, 3, 12, 15].includes(p.kitStyle) ? ['lidDrop'] : B.kitBase[p.kitStyle] === 1 ? ['sleeveTab'] : []),
        ],
        ['sheetGap'],
      ];
    if (p.slian === 7 && p.pouchStyle === 5) return [['seal','finWidth','fillLevel'], []];
    if (p.slian === 7)
      return [
        [
          'seal',
          'tear',
          ...(p.pouchStyle === 2 ? ['gusset'] : [1,4].includes(p.pouchStyle) ? [] : ['doubleCut']),
          'bagRadius',
          'fillLevel',
        ],
        ['zipper', ...(p.zipper ? ['zipY', 'zipW'] : []), 'hang', ...(p.hang ? ['holeY'] : [])],
      ];
    if (p.caseStyle === 3)
      return [
        ['endDepth', 'wingDepth'],
        ['endRadius', 'wingRadius'],
      ];
    return [['glue', 'slot', ...(p.caseStyle === 1 ? ['overlap'] : [])], ['seamSide']];
  }
  B.catalogFields = groups;
  // Sketch/export callers expect a string. The inspector also needs the
  // editable key, so report it at the same branch that decides validity.
  B.checkNet = (p, fail = (key, message) => message) => {
    if (B.families[p.slian].plates) return B.checkPlate(p, fail);
    const keys = B.dimensionKeys(p.slian, p);
    const dimensions = keys.map(key => p[key]);
    const [L, W, H] = dimensions;
    const bad = [...keys, ...groups(p).flat()].find(key => !Number.isFinite(p[key]) || p[key] < 0);
    if (bad) return fail(bad, '结构参数须为非负数。');
    const shortest = Math.min(...dimensions);
    const shortKey = keys.find(key => p[key] === shortest);
    if (p.slian >= 9 && shortest < 10) return fail(shortKey, '主要尺寸不能小于 10 mm。');
    if (p.slian === 9) {
      if (L - W < 0.1) return fail('cupTop', '杯口直径须比杯底直径至少大 0.1 mm。');
      if (L - W > H) return fail('cupHeight', '杯高不能小于杯口与杯底的直径差。');
      if (p.lap > L / 3) return fail('lap', '杯口搭接不能超过口径的三分之一。');
      return '';
    }
    if (p.slian === 10) {
      if (p.labelGap > (Math.PI * L) / 2) return fail('labelGap', '接缝留空不得超过容器周长的一半。');
      if (p.fromBase < W * 0.04) return fail('fromBase', '标签距底须至少为容器总高的 4%。');
      if (H + p.fromBase > W * (p.labelStyle ? 0.78 : 0.65))
        return fail('labelH', '标签超出直身区，请减小标高或距底。');
      return '';
    }
    if (p.slian === 11)
      return p.bandTab < 3 || p.bandTab >= W ? fail('bandTab', '粘口至少 3 mm 且小于套宽。') : '';
    if (p.slian === 7 && p.fillLevel > 100) return fail('fillLevel', '充盈度范围为 0–100%。');
    if (p.slian === 8) {
      if (!Number.isFinite(p.kitGauge) || p.kitGauge < 0.1 || p.kitGauge > 4)
        return fail('kitGauge', '组合盒板厚须在 0.1–4 mm 之间。');
      if (shortest < Math.max(10, p.kitGauge * 6))
        return fail(shortKey, '组合盒长宽高均须至少 10 mm，且不小于六倍板厚。');
      if (p.kitStyle === 11) return '';
      if (p.kitStyle === 9 && (p.doorGap < 0.2 || p.doorGap > W/3))
        return fail('doorGap', '中缝应在 0.2 mm 与盒宽的三分之一之间。');
      if (p.kitStyle === 10 && (p.beltWidth < 5 || p.beltWidth > L))
        return fail('beltWidth', '腰封宽度应在 5 mm 与盒长之间。');
      if (p.kitStyle === 12 && (p.cordD < 1 || p.cordD > Math.min(L/6,H/4,((p.lidDrop || H*.7)-p.kitGauge-p.clearance)/3)))
        return fail('cordD', '绳孔直径至少 1 mm，孔过大时请减小直径或增加盖深。');
      if (p.kitStyle === 13) {
        if (W < 24) return fail('kitW', '带丝带孔的盒宽至少 24 mm。');
        if (p.tieWidth < 2 || p.tieWidth > Math.min(L/4,W/3))
          return fail('tieWidth', '丝带孔宽至少 2 mm，不能超过盒长的四分之一或盒宽的三分之一。');
      }
      if (p.kitStyle === 14) {
        if (p.collarRise < 2 || p.collarRise > H*.5 - p.kitGauge)
          return fail('collarRise', '围条露高应在 2 mm 与半盒高减板厚之间。');
        if (p.sleeveTab < 3 || p.sleeveTab >= W-4*p.kitGauge)
          return fail('sleeveTab', '围条粘口至少 3 mm，且小于盒宽减四倍板厚。');
        if (Math.min(L,W) < 6*(p.clearance+p.kitGauge))
          return fail('clearance', '盒长和盒宽均不能小于单边间隙与板厚之和的六倍。');
      }
      if (p.kitStyle === 15 && (p.thumbRadius < 1 || p.thumbRadius > Math.min(W/3,(p.lidDrop || H*.7)*.8)))
        return fail('thumbRadius', '指扣半径至少 1 mm，不能超过盒宽的三分之一或盖深的 80%。');
      if (p.sheetGap < 1) return fail('sheetGap', '刀模间距至少 1 mm。');
      if (p.clearance > shortest / 3) return fail('clearance', '单边间隙不能超过最短边的三分之一。');
      if ([0, 3, 12, 15].includes(p.kitStyle) && p.lidDrop && (p.lidDrop < 4 * p.kitGauge || p.lidDrop > H))
        return fail('lidDrop', '盖深应在四倍板厚和盒高之间，或填 0 自动计算。');
      if (p.kitStyle === 5 && (p.flapDrop < 3 || p.flapDrop > H))
        return fail('flapDrop', '前襟高度应在 3 mm 与盒高之间。');
      if (p.kitStyle === 8 && (p.thumbRadius < 1 || p.thumbRadius > Math.min(L / 3, W / 3)))
        return fail('thumbRadius', '指扣半径至少 1 mm，最大为底托短边的三分之一。');
      if (B.kitBase[p.kitStyle] === 1 && (p.sleeveTab < 3 || p.sleeveTab >= W))
        return fail('sleeveTab', '外套粘口至少 3 mm 且小于盒宽。');
      return '';
    }
    if (p.slian === 7) {
      if (!Number.isFinite(p.filmGauge) || p.filmGauge < 0.03 || p.filmGauge > 0.5)
        return fail('filmGauge', '请输入 0.03–0.5 mm 的膜厚。');
      if (shortest < 45) return fail(shortKey, '袋宽和袋高均须至少 45 mm。');
      if (p.pouchStyle === 5) {
        if (p.seal<5 || p.seal>30 || p.seal*2+10>=W)
          return fail('seal', '上下封宽为 5–30 mm，两道封边之间须留出超过 10 mm。');
        if (p.finWidth<5 || p.finWidth>25 || p.finWidth>=L/2)
          return fail('finWidth', '中封宽为 5–25 mm 且小于半袋宽。');
        return '';
      }
      const { seal: k, bagRadius: r, tear: e, zipper, zipW, zipY, hang, holeY } = p;
      if (k < 3 || k > 20 || k * 2 + 10 >= Math.min(L, W))
        return fail('seal', '边封宽为 3–20 mm，扣除两侧封边后短边须大于 10 mm。');
      if (r > Math.min(10, k * 2)) return fail('bagRadius', '袋角半径不能超过 10 mm 或两倍边封宽。');
      if (p.pouchStyle % 3 === 0 && (p.doubleCut < 2 || p.doubleCut > 10))
        return fail('doubleCut', '双刀位须在 2–10 mm 之间。');
      if (p.pouchStyle === 2 &&
          (p.gusset < k || p.gusset > Math.min(L / 4, (W - (zipper ? zipY + zipW : k)) / 3)))
        return fail('gusset', '折底深度须至少等于边封宽，且不超过袋宽的四分之一及袋身净高的三分之一。');
      if (e && (e <= Math.max(k, r) + 2 || e >= W - Math.max(r, k) - 2))
        return fail('tear', '易撕口应避开上下封边和圆角，填 0 可关闭。');
      const holeHeight = hang === 2 ? 9 : 6;
      if (hang === 2 && L - 2 * k < 34) return fail('bagW', '飞机孔需要至少 34 mm 的封边内净宽。');
      if (hang && (holeY < 3 || holeY + holeHeight >= (e || W - k)))
        return fail('holeY', '挂孔须离袋口至少 3 mm，孔底须高于易撕口或底封。');
      if (zipper && (zipW < 6 || zipW > 20)) return fail('zipW', '拉链宽度应为 6–20 mm。');
      if (zipper && (zipY < Math.max(k, e + 2, hang ? holeY + holeHeight + 1 : 0) || zipY + zipW >= W - k))
        return fail('zipY', '请将拉链放在挂孔和易撕口下方、底封上方。');
      return '';
    }
    const { board: g, caseStyle: j, slot, overlap, glue } = p;
    if (!Number.isFinite(g) || g < 1 || g > 9) return fail('board', '瓦楞纸厚须为 1–9 mm。');
    if (shortest < 10 || shortest < 6 * g) return fail(shortKey, '长宽高均须至少 10 mm，且不小于六倍纸厚。');
    if (j === 3) {
      const [end, wing] = wrapDepths(p);
      if (end > H || end <= g) return fail('endDepth', '端墙宽须大于纸厚且不能超过箱高。');
      if (wing * 2 > W || wing <= g) return fail('wingDepth', '副摇盖宽须大于纸厚且不能超过箱宽的一半。');
      if (p.endRadius > Math.min(end, (W - g) / 2)) return fail('endRadius', '端墙圆角超出折片，请减小半径。');
      if (p.wingRadius > Math.min(wing, (H - g) / 2)) return fail('wingRadius', '副翼圆角超出折片，请减小半径。');
    } else {
      if (L < W) return fail('caseL', '箱长须不小于箱宽。');
      if (glue < 1 || glue >= W) return fail('glue', '糊口至少 1 mm 且小于箱宽。');
      if (slot < 1 || slot >= W / 3) return fail('slot', '槽宽至少 1 mm 且小于箱宽的三分之一。');
      if (j === 1 && (overlap < 1 || overlap >= W)) return fail('overlap', '搭接量应至少 1 mm 且小于箱宽，全叠请选择 0203。');
    }
    return '';
  };
  B.catalogNet = (p) => {
    if (B.families[p.slian].plates) return B.plateNet(p);
    if (p.slian===7 && p.pouchStyle===5) p = {...p,zipper:0,hang:0,tear:0,bagRadius:0};
    const error = B.checkNet(p);
    if (error) throw Error(error);
    const dims = B.dimensionKeys(p.slian, p).map((k) => p[k]);
    const m = {
      p,
      list: [],
      lids: [],
      slots: [],
      dims,
      printDims: dims,
      title: B.options[B.styleKeys[p.slian]][p[B.styleKeys[p.slian]]],
    };
    if (p.slian >= 9) productNet(m);
    else if (p.slian === 8) B.assemblyNet(m);
    else if (p.slian === 7) pouch(m);
    else if (p.caseStyle === 3) wrap(m);
    else slotted(m);
    if (m.pouch && p.bagWindow) {
      const back = p.bagWindow === 2,
        flip = back && m.pouch.joined;
      const top = Math.max(p.seal, p.zipper ? p.zipY + p.zipW : 0, p.hang ? p.holeY + 10 : 0) + 2;
      const bottom = p.bagH - p.seal - m.pouch.gusset - 2,
        x = m.pouch.fin ? (back ? m.xs[1] : m.xs[0]) : back && !flip ? p.bagW + m.pouch.gap : 0;
      const span = back && m.pouch.fin ? p.bagW/2 : p.bagW;
      const inset = m.pouch.fin ? 2 : p.seal + 2;
      B.insertWindow(
        m,
        [x + inset, flip ? m.h - bottom : top, x + span - inset, flip ? m.h - top : bottom],
        p.bagWinW,
        p.bagWinH,
      );
    }
    return m;
  };
})(globalThis.Box31);
