// Local parametric nets. All marks, scores, UV boundaries and exports use sheet millimetres.
(function (B) {
  'use strict';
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
  B.checkNet = (p) => {
    if (B.families[p.slian].plates) return B.checkPlate(p);
    const [L, W, H] = B.dimensionKeys(p.slian, p).map((k) => p[k]);
    if (
      ![...B.dimensionKeys(p.slian, p), ...groups(p).flat()].every(
        (key) => Number.isFinite(p[key]) && p[key] >= 0,
      )
    )
      return '请检查结构参数。';
    if (p.slian >= 9 && Math.min(L, W, H) < 10) return '主要尺寸不能小于 10 mm。';
    if (p.slian === 9) {
      if (L - W < 0.1 || L - W > H || p.lap > L / 3)
        return '杯口须比杯底至少大 0.1 mm，直径差不能超过杯高，搭接不能超过口径的三分之一。';
      return '';
    }
    if (p.slian === 10) {
      if (
        p.labelGap > (Math.PI * L) / 2 ||
        p.fromBase < W * 0.04 ||
        H + p.fromBase > W * (p.labelStyle ? 0.78 : 0.65)
      )
        return '请将标签放在直身区内，避开瓶肩和底部圆角，接缝留空不得超过半周。';
      return '';
    }
    if (p.slian === 11) return p.bandTab < 3 || p.bandTab >= W ? '粘口至少 3 mm 且小于套宽。' : '';
    if (p.slian === 7 && p.fillLevel > 100) return '充盈度范围为 0–100%。';
    if (p.slian === 8) {
      if (
        !Number.isFinite(p.kitGauge) ||
        p.kitGauge < 0.1 ||
        p.kitGauge > 4 ||
        Math.min(L, W, H) < Math.max(10, p.kitGauge * 6)
      )
        return '组合盒板厚 0.1–4 mm，长宽高均须至少 10 mm，且不小于六倍板厚。';
      if (p.kitStyle === 11) return '';
      if (p.kitStyle === 9 && (p.doorGap < 0.2 || p.doorGap > W/3)) return '中缝应在 0.2 mm 与盒宽的三分之一之间。';
      if (p.kitStyle === 10 && (p.beltWidth < 5 || p.beltWidth > L)) return '腰封宽度应在 5 mm 与盒长之间。';
      if (p.kitStyle === 12 && (p.cordD < 1 || p.cordD > Math.min(L/6,H/4,((p.lidDrop || H*.7)-p.kitGauge-p.clearance)/3)))
        return '请减小绳孔直径或增加盖深。';
      if (p.kitStyle === 13 && (p.tieWidth < 2 || p.tieWidth > Math.min(L/4,W/3) || W < 24))
        return '丝带孔宽至少 2 mm，不能超过盒长的四分之一或盒宽的三分之一，盒宽至少 24 mm。';
      if (p.kitStyle === 14 && (p.collarRise < 2 || p.collarRise > H*.5 - p.kitGauge ||
          p.sleeveTab < 3 || p.sleeveTab >= W-4*p.kitGauge || Math.min(L,W) < 6*(p.clearance+p.kitGauge)))
        return '围条露高应在 2 mm 与半盒高减板厚之间，请同时检查粘口和间隙。';
      if (p.kitStyle === 15 && (p.thumbRadius < 1 || p.thumbRadius > Math.min(W/3,(p.lidDrop || H*.7)*.8)))
        return '请减小指扣半径或增加盖深。';
      if (p.sheetGap < 1 || p.clearance > Math.min(L, W, H) / 3)
        return '刀模间距至少 1 mm，单边间隙不能超过最短边的三分之一。';
      if ([0, 3, 12, 15].includes(p.kitStyle) && p.lidDrop && (p.lidDrop < 4 * p.kitGauge || p.lidDrop > H))
        return '盖深应在四倍板厚和盒高之间，或填 0 自动计算。';
      if (p.kitStyle === 5 && (p.flapDrop < 3 || p.flapDrop > H)) return '前襟高度应在 3 mm 与盒高之间。';
      if (p.kitStyle === 8 && (p.thumbRadius < 1 || p.thumbRadius > Math.min(L / 3, W / 3)))
        return '指扣半径至少 1 mm，最大为底托短边的三分之一。';
      if (B.kitBase[p.kitStyle] === 1 && (p.sleeveTab < 3 || p.sleeveTab >= W))
        return '外套粘口至少 3 mm 且小于盒宽。';
      return '';
    }
    if (p.slian === 7) {
      if (!Number.isFinite(p.filmGauge) || p.filmGauge < 0.03 || p.filmGauge > 0.5)
        return '请输入 0.03–0.5 mm 的膜厚。';
      if (p.pouchStyle === 5) {
        if (Math.min(L,W)<45 || p.seal<5 || p.seal>30 || p.seal*2+10>=W ||
            p.finWidth<5 || p.finWidth>25 || p.finWidth>=L/2)
          return '袋宽和袋高至少 45 mm，上下封宽 5–30 mm，中封宽 5–25 mm 且小于半袋宽。';
        return '';
      }
      const { seal: k, bagRadius: r, tear: e, zipper, zipW, zipY, hang, holeY } = p;
      if (
        Math.min(L, W) < 45 ||
        k < 3 ||
        k > 20 ||
        k * 2 + 10 >= Math.min(L, W) ||
        r > Math.min(10, k * 2) ||
        (p.pouchStyle % 3 === 0 && (p.doubleCut < 2 || p.doubleCut > 10))
      )
        return '袋宽和袋高至少 45 mm；边封 3–20 mm，双刀位 2–10 mm，圆角不能超过 10 mm 或两倍边封。';
      if (
        p.pouchStyle === 2 &&
        (p.gusset < k || p.gusset > Math.min(L / 4, (W - (zipper ? zipY + zipW : k)) / 3))
      )
        return '折底深度须至少等于边封宽，且不超过袋宽的四分之一及袋身净高的三分之一。';
      if (e && (e <= Math.max(k, r) + 2 || e >= W - Math.max(r, k) - 2))
        return '易撕口应避开上下封边和圆角，填 0 可关闭。';
      const holeHeight = hang === 2 ? 9 : 6;
      if (hang === 2 && L - 2 * k < 34) return '飞机孔需要至少 34 mm 的封边内净宽。';
      if (hang && (holeY < 3 || holeY + holeHeight >= (e || W - k)))
        return '挂孔须离袋口至少 3 mm，并位于易撕口上方。';
      if (
        zipper &&
        (zipW < 6 ||
          zipW > 20 ||
          zipY < Math.max(k, e + 2, hang ? holeY + holeHeight + 1 : 0) ||
          zipY + zipW >= W - k)
      )
        return '拉链宽度应为 6–20 mm，放在易撕口与底封之间。';
      return '';
    }
    const { board: g, caseStyle: j, slot, overlap, glue } = p;
    if (!Number.isFinite(g) || Math.min(L, W, H) < 10 || g < 1 || g > 9 || Math.min(L, W, H) < 6 * g)
      return '瓦楞纸厚须为 1–9 mm，长宽高均不小于 6 倍纸厚。';
    if (j === 3) {
      const [end, wing] = wrapDepths(p);
      if (end > H || wing * 2 > W || Math.min(end, wing) <= g)
        return '端墙宽不能超过箱高，副摇盖宽不能超过箱宽的一半，两者都应大于纸厚。';
      if (p.endRadius > Math.min(end, (W - g) / 2) || p.wingRadius > Math.min(wing, (H - g) / 2))
        return '端墙或副翼圆角超出折片，请减小半径。';
    } else {
      if (L < W || glue < 1 || glue >= W || slot < 1 || slot >= W / 3)
        return '长须不小于宽，糊口须小于箱宽，槽宽须在 1 mm 到箱宽的三分之一之间。';
      if (j === 1 && (overlap < 1 || overlap >= W)) return '搭接量应至少 1 mm 且小于箱宽；全叠请选择 0203。';
    }
    return '';
  };
  function add(m, type, points, closed = false, tag = '') {
    const line = { type, closed, tag, ps: points.map((q) => [q, q, q]) };
    m.list.push(line);
    return line;
  }
  // Round selected convex corners, keeping the two score endpoints on their exact axes.
  function contour(m, points, tag = '') {
    const item = add(m, 'cut', [], true, tag),
      k = 0.5522847498307936;
    points.forEach(([x, y, r], i) => {
      const corner = [x, y];
      if (!r) {
        item.ps.push([corner, corner, corner]);
        return;
      }
      function toward(j, d) {
        const [u, v] = points[(i + j + points.length) % points.length],
          len = Math.hypot(u - x, v - y);
        return [x + (d * (u - x)) / len, y + (d * (v - y)) / len];
      }
      const a = toward(-1, r),
        b = toward(1, r);
      item.ps.push([a, a, toward(-1, r * (1 - k))], [b, toward(1, r * (1 - k)), b]);
    });
    return item;
  }
  function crease(m, x, y, u, v) {
    add(m, 'crease', [
      [x, y],
      [u, v],
    ]);
  }
  function slotted(m) {
    const { caseStyle: j, caseL: L, caseW: W, caseH: H, glue: G, slot, board: g, seamSide: right } = m.p;
    const cover = (W + [0, m.p.overlap, W][j]) / 2,
      short = Math.min(cover, L / 2),
      pad = slot / 2;
    const x = right ? 0 : G,
      xs = [x, x + L, x + L + W, x + 2 * L + W, x + 2 * (L + W)],
      a = cover,
      b = a + H,
      h = b + cover;
    // Score offsets put the smaller pairs inside. The second major flap is
    // one caliper above the first only on cartons that actually overlap.
    const offsets = [0, j ? 2 * g : g, j ? g : 0, j ? 2 * g : g];
    const panels = offsets.map((inset, i) => ({
      l: xs[i],
      r: xs[i + 1],
      a: a + inset,
      b: b - inset,
      depth: i % 2 ? short : cover,
    }));
    const edge = [];
    for (const [i, f] of panels.entries()) {
      const { l, r, a, b, depth } = f;
      edge.push([l, a], [l + pad, a], [l + pad, a - depth], [r - pad, a - depth], [r - pad, a], [r, a]);
      for (const y of [a, b]) crease(m, l + pad, y, r - pad, y);
      if (i) crease(m, l, Math.max(a, panels[i - 1].a), l, Math.min(b, panels[i - 1].b));
    }
    const rootX = right ? xs[4] : xs[0],
      outer = right ? xs[4] + G : 0;
    const from = panels[1].a + g * 0.2,
      to = h - from,
      bevel = Math.min(0.25 * G, (to - from) / 4);
    const glue = [
      [rootX, from],
      [outer, from + bevel],
      [outer, to - bevel],
      [rootX, to],
    ];
    crease(m, rootX, from, rootX, to);
    m.glueBounds = [Math.min(rootX, outer), from, Math.max(rootX, outer), to];
    const lower = edge.map(([x, y]) => [x, h - y]).reverse();
    contour(m, right ? [...edge, ...glue, ...lower] : [...edge, ...lower, ...glue.reverse()]);
    Object.assign(m, { xs, ys: [a, b], w: 2 * (L + W) + G, h, panels, pad });
  }
  const wrapDepths = (p) => [
    p.endDepth || p.wrapH,
    p.wingDepth || Math.min(p.wrapH + 0.8 * p.board, p.wrapW / 2 - p.board),
  ];
  function wrap(m) {
    const { wrapL: L, wrapW: W, wrapH: H, board: g, endRadius: R, wingRadius: r } = m.p;
    const [F, F1] = wrapDepths(m.p),
      l = Math.max(F, F1 - g),
      right = l + L,
      w = l + right,
      a = W / 2,
      u = a + H,
      v = u + W,
      b = v + H,
      h = b + a,
      pad = g / 2;
    // Work from the centre floor. Main end panels close OUTSIDE the shorter
    // return tabs; the tabs' vertical scores are inset by one board thickness.
    const ends = [];
    function edge(side) {
      const x = side < 0 ? l : right,
        near = x - side * g;
      const path = [
        [x, 0],
        [x, a],
        [near, a],
      ];
      function tab(root, y, z, d, rad, kind) {
        const tip = root + side * d;
        path.push([root, y], [tip, y, rad], [tip, z, rad], [root, z]);
        crease(m, root, y, root, z);
        ends.push({ root, tip, y, z, kind, side });
      }
      tab(near, a + pad, u - pad, F1, r, 0);
      path.push([near, u], [x, u]);
      tab(x, u + pad, v - pad, F, R, 1);
      path.push([x, v], [near, v]);
      tab(near, v + pad, b - pad, F1, r, 2);
      path.push([near, b], [x, b], [x, h]);
      return path;
    }
    contour(m, [...edge(-1), ...edge(1).reverse()]);
    for (const y of [a, u, v, b]) crease(m, l + g, y, right - g, y);
    Object.assign(m, {
      wrap: { ends, a, u, v, b },
      xs: [l, right],
      ys: [u, v],
      w,
      h,
      center: [w / 2, h / 2 - H / 2, 0],
    });
  }
  function pouch(m) {
    const {
      bagW: W,
      bagH: H,
      pouchStyle,
      seal: k,
      bagRadius: r,
      tear: e,
      doubleCut: F,
      zipper,
      zipY,
      zipW,
      hang,
      holeY,
    } = m.p;
    if (pouchStyle===5) {
      const fin = m.p.finWidth, start = W/2+fin, w=2*(W+fin);
      contour(m,[[0,0],[w,0],[w,H],[0,H]]);
      for (const x of [start,start+W]) crease(m,x,0,x,H);
      for (const x of [fin,w-fin]) add(m,'seal',[[x,0],[x,H]],false,'fin');
      for (const y of [k,H-k]) add(m,'seal',[[0,y],[w,y]],false,'seal');
      Object.assign(m,{w,h:H,xs:[start,start+W],ys:[0,H],center:[w/2,H/2,0],dims:[W,0,H],
        pouch:{fin,sheets:[[0,0,w,H]],notches:[],gap:0,gusset:0}});
      return;
    }
    const side = pouchStyle===4;
    const joined = pouchStyle === 1 || pouchStyle === 2,
      gusset = pouchStyle === 2 ? m.p.gusset : 0;
    const gap = joined || side ? 0 : F * 2,
      w = joined ? W : 2 * W + gap,
      h = joined ? 2 * (H + gusset) : H;
    const sheets = joined || side
      ? [[0, 0, w, h]]
      : [
          [0, 0, W, H],
          [W + gap, 0, w, H],
        ];
    const d = Math.min(2, k / 2),
      notches = [];
    for (const [x, y, right, bottom] of sheets) {
      const heights = e ? (joined ? [e, h - e] : [e]) : [];
      const notch = (at, dir, ys) =>
        ys.flatMap((y) => {
          notches.push([at, y, dir]);
          return [
            [at, y - dir * d],
            [at - dir * d, y],
            [at, y + dir * d],
          ];
        });
      contour(m, [
        [x, y, r],
        [right, y, r],
        ...notch(right, 1, heights),
        [right, bottom, r],
        [x, bottom, r],
        ...notch(x, -1, heights.reverse()),
      ]);
      // Two separate films are sealed on three edges with an open mouth.
      // On a folded web the two end seals coincide at the mouth after folding.
      const top = side || joined || pouchStyle === 3 ? y + k : y;
      add(
        m,
        'seal',
        [
          [x + k, top],
          [x + k, bottom - k],
          [right - k, bottom - k],
          [right - k, top],
        ],
        side || joined || pouchStyle === 3,
        'seal',
      );
    }
    if (side) crease(m,W,0,W,H);
    if (joined) crease(m, 0, H, W, H);
    if (gusset) for (const y of [H + gusset, H + 2 * gusset]) crease(m, 0, y, W, y);
    for (let i = 0; i < 2; i++) {
      const x = i && !joined ? W + gap : 0,
        y = (value) => (i && joined ? h - value : value);
      if (zipper)
        for (const pos of [zipY, zipY + zipW])
          add(
            m,
            'seal',
            [
              [x + k, y(pos)],
              [x + W - k, y(pos)],
            ],
            false,
            'zip',
          );
      if (hang) {
        const cx = x + W / 2,
          top = holeY,
          ctrl = 3 * 0.5522847498307936;
        const hole = add(m, 'cut', [], true, 'hole');
        // Map handles as well as anchors through the bottom fold so both cuts register.
        function point(dx, dy, ix = 0, iy = 0, ox = 0, oy = 0) {
          const at = (u, v) => [cx + dx + u, y(top + dy + v)];
          hole.ps.push([at(0, 0), at(ix, iy), at(ox, oy)]);
        }
        if (hang === 2) {
          point(-13, 3, -ctrl, 0);
          point(-3, 3, 0, 0, 0, -ctrl);
          point(0, 0, -ctrl, 0, ctrl, 0);
          point(3, 3, 0, -ctrl);
          point(13, 3, 0, 0, ctrl, 0);
          point(16, 6, 0, -ctrl, 0, ctrl);
          point(13, 9, ctrl, 0);
          point(-13, 9, 0, 0, -ctrl, 0);
          point(-16, 6, 0, ctrl, 0, -ctrl);
        } else {
          point(3, 3, 0, -ctrl, 0, ctrl);
          point(0, 6, ctrl, 0, -ctrl, 0);
          point(-3, 3, 0, ctrl, 0, -ctrl);
          point(0, 0, -ctrl, 0, ctrl, 0);
        }
        m.slots.push(hole);
      }
    }
    Object.assign(m, {
      w,
      h,
      xs: [0, W],
      ys: [0, H],
      pouch: { side, joined, gusset, sheets, notches, gap },
      center: [W / 2, H / 2, 0],
      dims: [W, 0, H],
    });
  }
  function productNet(m) {
    const {
      p,
      dims: [L, W, H],
    } = m;
    if (p.slian === 9) {
      // Develop the conical wall, including the specified overlap at the lip.
      const slant = Math.hypot(H, (L - W) / 2),
        k = (L - W) / (2 * slant);
      const outer = L / (2 * k),
        inner = outer - slant;
      const half = (Math.PI * L + p.lap) / (2 * outer);
      const w = 2 * outer * Math.sin(half),
        h = outer - inner * Math.cos(half);
      const wall = add(m, 'cut', [], true);
      function arc(radius, start, end) {
        const count = 2 * Math.ceil(half / 0.4);
        const step = (end - start) / count;
        const handle = ((radius * 4) / 3) * Math.tan(step / 4);
        for (let i = 0; i <= count; i++) {
          const a = start + step * i,
            x = Math.sin(a),
            y = Math.cos(a);
          const pt = (d) => [w / 2 + radius * x + d * y, outer - radius * y + d * x];
          wall.ps.push([pt(0), pt(i ? -handle : 0), pt(i === count ? 0 : handle)]);
        }
      }
      arc(outer, -half, half);
      arc(inner, half, -half);
      Object.assign(m, {
        w,
        h,
        product: 'cup',
        cup: { outer, inner, half, k },
        dims: [L, L, H],
        center: [w / 2, h / 2, 0],
      });
    } else if (p.slian === 10) {
      const w = Math.PI * L - p.labelGap;
      contour(m, [
        [0, 0],
        [w, 0],
        [w, H],
        [0, H],
      ]);
      Object.assign(m, { w, h: H, product: 'label', dims: [L, L, W], center: [w / 2, H / 2, 0] });
    } else {
      const w = 2 * (W + H) + p.bandTab;
      const scores = [W, W + H, 2 * W + H, 2 * (W + H)];
      contour(m, [
        [0, 0],
        [w, 0],
        [w, L],
        [0, L],
      ]);
      for (const x of scores) crease(m, x, 0, x, L);
      Object.assign(m, { w, h: L, scores, product: 'band', dims: [W, H, L], center: [W / 2, L / 2, -H / 2] });
    }
    m.xs = m.scores ? [0, ...m.scores] : [0, m.w];
    m.ys = [0, m.h];
  }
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
