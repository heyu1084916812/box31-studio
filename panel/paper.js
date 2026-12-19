// Illustrator-compatible, in-memory paths. All geometry in this adapter initially uses points, Y up.
(function (B) {
  'use strict';
  const clonePoint = (p) => p.map((pair) => pair.slice());
  const point = (a, l = a, r = a) => [a.slice(), l.slice(), r.slice()];
  function bounds(list) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    function hit(x, y) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    // Exact cubic extrema, for mirrored paths positioned from their geometric bounds.
    function extend(a, b, c, d) {
      for (let k = 0; k < 2; k++) {
        const A = -a[k] + 3 * b[k] - 3 * c[k] + d[k],
          D = 2 * (a[k] - 2 * b[k] + c[k]),
          C = b[k] - a[k],
          h = D * D - 4 * A * C;
        if (h < 0) continue;
        for (const t of Math.abs(A) < 1e-9
          ? [-C / D]
          : [(-D + Math.sqrt(h)) / (2 * A), (-D - Math.sqrt(h)) / (2 * A)]) {
          if (t > 0 && t < 1) {
            const u = 1 - t;
            hit(
              ...a.map((v, i) => v * u ** 3 + 3 * b[i] * u * u * t + 3 * c[i] * u * t * t + d[i] * t ** 3),
            );
          }
        }
      }
    }
    for (const item of list) {
      const ps = item.ps;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i],
          q = ps[(i + 1) % ps.length];
        hit(...p[0]);
        if (i + 1 < ps.length || item.closed) extend(p[0], p[2], q[1], q[0]);
      }
    }
    return [x0, y0, x1, y1];
  }
  function makePaper() {
    const list = [],
      base = [];
    function collection(items) {
      return {
        get width() {
          const b = bounds(items);
          return b[2] - b[0];
        },
        get height() {
          const b = bounds(items);
          return b[3] - b[1];
        },
        duplicate() {
          const copies = items.map((it) => add(it.type, it.ps.map(clonePoint), it.closed, items !== base));
          return items === base ? collection(copies) : copies[0];
        },
        resize(sx, sy) {
          const b = bounds(items),
            x = (b[0] + b[2]) / 2,
            y = (b[1] + b[3]) / 2;
          for (const it of items)
            for (const pt of it.ps)
              for (const q of pt) {
                q[0] = x + ((q[0] - x) * sx) / 100;
                q[1] = y + ((q[1] - y) * sy) / 100;
              }
        },
        set position(pos) {
          const b = bounds(items),
            dx = pos[0] - b[0],
            dy = pos[1] - b[3];
          for (const it of items)
            for (const pt of it.ps)
              for (const q of pt) {
                q[0] += dx;
                q[1] += dy;
              }
        },
      };
    }
    function add(type = 'cut', ps = [], closed = false, inGroup = true) {
      const one = [],
        item = Object.assign(collection(one), { type, ps, closed });
      one.push(item);
      if (inGroup) base.push(item);
      list.push(item);
      return item;
    }
    function round(y, x, w, h, rx, ry) {
      const a = Math.max(0, Math.min(w / 2, rx)),
        b = Math.max(0, Math.min(h / 2, ry)),
        i = x + w,
        j = y - h,
        k = 0.5522847498307936;
      return add(
        'cut',
        [
          point([x + a, y], [x + a * (1 - k), y]),
          point([i - a, y], undefined, [i - a * (1 - k), y]),
          point([i, y - b], [i, y - b * (1 - k)]),
          point([i, j + b], undefined, [i, j + b * (1 - k)]),
          point([i - a, j], [i - a * (1 - k), j]),
          point([x + a, j], undefined, [x + a * (1 - k), j]),
          point([x, j + b], [x, j + b * (1 - k)]),
          point([x, y - b], undefined, [x, y - b * (1 - k)]),
        ],
        true,
      );
    }
    const g1 = collection(base);
    g1.pathItems = { add: () => add(), roundedRectangle: round };
    function xtiao_h(pts) {
      return add(
        'cut',
        pts.map((a) => point(a)),
      );
    }
    function xtiao_l(pts) {
      return add(
        'crease',
        pts.map((a) => point(a)),
      );
    }
    function yuan(y, x, w, h) {
      return round(y, x, w, h, w / 2, h / 2);
    }
    function huxin(path, a, l, r) {
      path.ps.push(point(a, l || a, r || a));
    }
    return { g1, xtiao_h, xtiao_l, yuan, huxin, gouxinsx: (obj) => obj, list };
  }
  // Resolve lid/lock pairs in sheet coordinates once, before any 2D or 3D rendering.
  function fittings(m) {
    const { p, list, xs, ys, dims } = m,
      type = p.slian;
    m.lids = [];
    m.slots = [];
    m.catchSide = type === 2 ? [0, 2, 0, 2][p.kdhxin] : type === 3 ? [0, 2][p.sthxin] : undefined;
    const lines = list
      .filter((it) => it.type === 'crease' && it.ps.length === 2)
      .map((it) => {
        const [a, b] = it.ps.map((q) => q[0]);
        return {
          l: Math.min(a[0], b[0]),
          r: Math.max(a[0], b[0]),
          y: a[1],
          horizontal: Math.abs(a[1] - b[1]) < 0.001,
        };
      })
      .filter((t) => t.horizontal);
    // V3.1 uses three cut edges for a trapezoid. A texture mask needs an actual aperture.
    // Fuse the optional finger scoop into the SAME ring, never an overlapping second hole.
    function openSlot(it) {
      if (!it.closed) {
        const [a, b, , d] = it.ps.map((q) => q[0]);
        const arc = list[list.indexOf(it) + 1];
        if (
          p.csk === 2 &&
          arc?.type === 'cut' &&
          arc.ps.length === 3 &&
          Math.abs(arc.ps[0][0][1] - b[1]) < 0.001 &&
          Math.abs(arc.ps[1][0][0] - (a[0] + d[0]) / 2) < 0.001
        ) {
          const mid = arc.ps[1][0],
            x = mid[0],
            y = a[1],
            sign = Math.sign(y - b[1]);
          const radius = Math.min(Math.abs(mid[1] - b[1]), Math.abs(d[0] - a[0]) * 0.46),
            lift = radius;
          if (lift > 0.001) {
            const k = 0.55228475,
              tip = y + lift * sign;
            it.ps.push(
              point([x + radius, y], undefined, [x + radius, y + k * lift * sign]),
              point([x, tip], [x + radius * k, tip], [x - radius * k, tip]),
              point([x - radius, y], [x - radius, y + k * lift * sign]),
            );
          }
          list.splice(list.indexOf(arc), 1);
        }
        it.closed = true;
      }
      m.slots.push(it);
    }
    if (type === 0 && [8, 9, 12, 13].includes(p.fjhxin)) {
      for (const it of list.slice()) {
        if (it.type !== 'cut' || (!it.closed && it.ps.length !== 4)) continue;
        const [l, y, r, b] = bounds([it]);
        if (
          Math.abs(r - l - p.cskd - p.ckkdd) < 0.001 &&
          y <= ys[3] + 0.01 &&
          b > ys[3] &&
          l > xs[0] &&
          r < xs[1]
        )
          openSlot(it);
      }
    }
    if (type === 0 && [10, 11, 14, 15].includes(p.fjhxin)) {
      const rim = ys[3];
      m.frontCatches = lines.filter((q) => Math.abs(q.y + p.csgd - rim) < 0.001 &&
        Math.abs(q.r - q.l - p.cskd) < 0.001);
    }
    if (type === 0 && p.fjhxin >= 8 && p.fjhxin <= 15) {
      // A shallow cut may not cross the front score. Its tongue still has
      // its own hinge, including on two-tab layouts.
      const scores = m.frontCatches || lines.filter((q) =>
        Math.abs(q.y - (ys[0] - dims[2])) < 0.001 && q.l >= xs[0] && q.r <= xs[1]);
      m.frontCenters = scores.map(({ l, r }) => (l + r) / 2).sort((a, b) => a - b);
      if (!m.frontCenters.length) m.frontCenters.push((xs[0] + xs[1]) / 2);
    }
    for (const sign of [-1, 1]) {
      const top = sign < 0,
        base = ys[top ? 0 : 1];
      let side;
      if (type === 1) side = top ? (p.schxin < 2 ? 0 : 2) : [0, 3].includes(p.schxin) ? 0 : 2;
      else if (type === 2 && top) side = [0, 1, 4].includes(p.kdhxin) ? 0 : 2;
      else if (top && ((type === 4 && p.zdhxin === 0) || (type === 3 && p.stkxin === 2))) side = 2;
      else continue;
      const mate = 2 - side,
        cx = (xs[side] + xs[side + 1]) / 2,
        opposite = (xs[mate] + xs[mate + 1]) / 2;
      const creases = lines.filter((q) => q.l >= xs[side] - 0.01 && q.r <= xs[side + 1] + 0.01);
      const root =
        creases.find((q) => Math.abs(q.y - base) < 2 * p.zzhd2 + 1 && q.r - q.l > dims[0] * 0.7)?.y ?? base;
      const end =
        creases
          .filter((q) => (q.y - root) * sign > dims[1] * 0.4)
          .sort((a, b) => Math.abs(a.y - root - sign * dims[1]) - Math.abs(b.y - root - sign * dims[1]))[0]
          ?.y ?? root + sign * dims[1];
      // A dust flap's hinge is typically one caliper below the lid hinge. Use
      // its own score, not a shared horizontal edge inferred from the body.
      const dust = {};
      if (type === 1 || type === 2 || type === 3)
        for (const i of [1, 3]) {
          const l = xs[i],
            r = Math.min(xs[i + 1], m.w);
          const score = lines.find(
            (q) =>
              q.l >= l - 0.01 &&
              q.r <= r + 0.01 &&
              q.r - q.l > (r - l) * 0.45 &&
              Math.abs(q.y - root) < 2 * p.zzhd2 + 1,
          );
          if (score) dust[i] = score.y;
        }
      const lid = { sign, side, mate, root, end, dust };
      if (top && ((type === 1 && [3, 4, 5, 6].includes(p.hegk)) ||
                  (type === 2 && [3, 4].includes(p.hegk3)))) {
        // The two holes mirror about the middle score of a standing header.
        const scores = lines.filter((q) => Math.abs(q.l + q.r - 2 * opposite) < 0.002 &&
          q.y <= root + 2 * p.zzhd2 + 0.01).sort((a, b) => b.y - a.y);
        if (scores.length !== 3) throw Error('无法定位吊孔折线，请检查吊孔及盒身尺寸。');
        lid.header = { foot: scores[0].y, crown: scores[1].y, tail: scores[2].y };
      }
      m.lids.push(lid);
      if (type === 2 && p.hegk3 >= 5) {
        // The inner cover carries one or two die-cut catches. Pair each
        // score with its reflected opening on the outer cover.
        lid.catches = lines.filter((q) => q.l >= xs[mate] && q.r <= xs[mate + 1] &&
          Math.abs(q.y - root - p.csgd) < 0.001 && Math.abs(q.r - q.l - p.cskd) < 0.001)
          .map(({ l, r, y }) => {
            const slot = list.find((it) => {
              if (it.type !== 'cut') return false;
              const [x, a, u, b] = bounds([it]);
              return Math.abs(x + u + l + r - 2 * (cx + opposite)) < 0.002 &&
                Math.abs(u - x - p.cskd - p.ckkdd) < 0.002 && a < end && b > end;
            });
            return { l, r, rim: root, anchor: y, slot, safety: true };
          });
        if (lid.catches.length !== p.hegk3 - 4 || lid.catches.some((c) => !c.slot))
          throw Error('保险扣与插孔无法配对，请检查扣宽与间距。');
      }
      const lock =
        type === 1 ? p.hegk === 2 || (!top && [5, 6].includes(p.hegk)) : type === 2 && p.hegk3 === 2;
      if (lock || type === 3) {
        const slot = list.find((it) => {
          if (it.type !== 'cut' || (!it.closed && it.ps.length !== 4)) return false;
          const [l, y, r, b] = bounds([it]);
          return (
            Math.abs(l + r - 2 * (type === 3 ? opposite : cx)) < 0.002 &&
            Math.abs(r - l - p.cskd - p.ckkdd) < 0.002 &&
            Math.min(y, b) <= (type === 3 ? base : end) + 0.01 &&
            Math.max(y, b) >= (type === 3 ? base : end) - 0.01
          );
        });
        if (!slot) continue;
        openSlot(slot);
        if (!lock) {
          lid.handleSlot = slot;
          continue;
        }
        const folds = lines
          .filter(
            (q) =>
              Math.abs(q.l + q.r - 2 * opposite) < 0.002 &&
              Math.abs(q.r - q.l - p.cskd) < 0.002 &&
              Math.abs(q.y - base) <= p.csgd + p.zzhd2 + 1,
          )
          .sort((a, b) => Math.abs(a.y - base) - Math.abs(b.y - base));
        if (folds.length >= 2) {
          const { l, r, y: rim } = folds[0],
            anchor = folds[1].y;
          lid.lock = { l, r, rim, anchor, slot };
        }
      }
    }
    return m;
  }
  Object.assign(B.defaults, {
    windowX: 0,
    windowY: 0,
    windowFilm: 1,
    customWindow: null,
    windowShape: 0,
    wrapWindow: 18,
    waveDepth: 9,
  });
  Object.assign(B.labels, {
    windowShape: '窗口形状',
    wrapWindow: '跨角宽度',
    waveDepth: '波浪深度',
    windowX: '水平偏移',
    windowY: '垂直偏移',
    windowFilm: '窗口覆膜',
  });
  B.options.windowFilm = ['无膜', '透明亮膜', '磨砂膜'];
  B.options.windowShape = ['圆角矩形', '椭圆', '波浪异形', '跨角波浪'];
  // Only the explicit cross-corner option interrupts a fold score. Geometry
  // remains in sheet mm for the artwork, renderer and both vector exports.
  B.insertWindow = function (m, [l, t, r, b], width, height, corner = 0, mirror = false) {
    const { p } = m;
    if (p.customWindow) return m;
    if (!(width > 0 && height > 0 && r > l && b > t)) throw Error('请检查开窗尺寸与可用区域。');
    const w = Math.min(r - l, width),
      h = Math.min(b - t, height);
    const x = corner ? corner - w : (l + r - w) / 2,
      y = (t + b - h) / 2;
    const range = [
      [l - x, r - w - x],
      [t - y, b - h - y],
    ];
    if (corner) range[0] = [0, 0];
    const shift = [p.windowX, p.windowY].map((v, i) => Math.max(range[i][0], Math.min(range[i][1], v)));
    const ps = [],
      point = (a, c, ix = 0, iy = 0, ox = 0, oy = 0) => {
        const q = (u, v) => [mirror ? corner + w - a - u : x + shift[0] + a + u, y + shift[1] + c + v];
        ps.push([q(0, 0), q(ix, iy), q(ox, oy)]);
      };
    if (p.windowShape >= 2) {
      const d = Math.min(p.waveDepth, w * 0.4);
      if (!corner) point(0, 0);
      // Crossing to the next panel keeps the scallop on the principal face.
      const wave = corner ? 0 : w,
        sign = corner ? 1 : -1;
      if (corner) {
        if (!(p.wrapWindow > 0)) throw Error('跨角宽度应大于零。');
        const over = Math.min(p.wrapWindow, mirror ? corner - l : r - corner);
        point(w + over, 0);
        point(w + over, h);
      }
      for (let i = 0; i <= 4; i++) {
        const u = wave + sign * d * (i % 2);
        point(
          u,
          ((corner ? 4 - i : i) * h) / 4,
          0,
          i ? ((corner ? 1 : -1) * h) / 10 : 0,
          0,
          i === 4 ? 0 : ((corner ? -1 : 1) * h) / 10,
        );
      }
      if (!corner) point(0, h);
    } else {
      const rx = p.windowShape === 1 ? w / 2 : Math.min(p.kcbg4, w / 2, h / 2),
        ry = p.windowShape === 1 ? h / 2 : rx;
      const a = rx * 0.55228475,
        c = ry * 0.55228475;
      if (!rx) {
        point(0, 0);
        point(w, 0);
        point(w, h);
        point(0, h);
      } else if (p.windowShape === 1) {
        point(rx, 0, -a, 0, a, 0);
        point(w, ry, 0, -c, 0, c);
        point(rx, h, a, 0, -a, 0);
        point(0, ry, 0, c, 0, -c);
      } else {
        point(rx, 0, -a);
        point(w - rx, 0, 0, 0, a);
        point(w, ry, 0, -c);
        point(w, h - ry, 0, 0, 0, c);
        point(w - rx, h, a);
        point(rx, h, 0, 0, -a);
        point(0, h - ry, 0, c);
        point(0, ry, 0, 0, 0, -c);
      }
    }
    const cut = { type: 'cut', closed: true, ps, tag: 'window' };
    m.list.push(cut);
    if (corner) {
      const top = y + shift[1],
        bottom = top + h;
      m.list = m.list.flatMap((it) => {
        if (it.type !== 'crease' || it.ps.length !== 2 || it.ps.some((q) => Math.abs(q[0][0] - corner) > 0.001))
          return [it];
        const [a, b] = it.ps.map((q) => q[0][1]).sort((a, b) => a - b);
        if (b <= top || a >= bottom) return [it];
        return [
          [a, top],
          [bottom, b],
        ]
          .filter(([v, u]) => u > v)
          .map((pair) => ({ ...it, ps: pair.map((v) => Array.from({ length: 3 }, () => [corner, v])) }));
      });
    }
    return Object.assign(m, { windowCut: cut, windowRange: range, shift });
  };
  function positionWindow(m) {
    const { p, xs, ys, list } = m;
    const side = p.slian === 0 ? p.hzkc2 : p.slian <= 2 ? p.hzkc : 0;
    if (!side) return m;
    // The final closed cut on these V3.1 layouts is the rounded window.
    const cut = list.filter((it) => it.closed && it.type === 'cut').pop();
    const [l, t, r, b] = bounds([cut]);
    const col = xs.length > 2 && (l + r) / 2 > xs[2] ? 2 : 0;
    const inset = 1;
    const range = [
      [xs[col] + inset - l, xs[col + 1] - inset - r],
      [ys[0] + inset - t, ys[1] - inset - b],
    ];
    for (const slot of m.slots) {
      const [a, y, c, d] = bounds([slot]);
      if (a >= xs[col + 1] || c <= xs[col]) continue;
      if (d <= t) range[1][0] = Math.max(range[1][0], d + inset - t);
      if (y >= b) range[1][1] = Math.min(range[1][1], y - inset - b);
    }
    if (p.windowShape) {
      list.splice(list.indexOf(cut), 1);
      const corner = p.slian !== 0 && p.windowShape === 3 ? xs[col === 2 ? 2 : 1] : 0;
      const mirror = !!corner && col === 2;
      return B.insertWindow(
        m,
        [
          xs[mirror ? 1 : col] + inset,
          t + range[1][0],
          xs[corner && !mirror ? 2 : col + 1] - inset,
          b + range[1][1],
        ],
        Math.min(p.kccd4, xs[col + 1] - xs[col] - 2 * inset),
        p.kcgd4,
        corner,
        mirror,
      );
    }
    if (range.some(([min, max]) => max < min) || r - l < 0.1 || b - t < 0.1)
      throw Error('开窗需在面板内留出 1 mm 边距，请减小开窗尺寸。');
    const shift = [p.windowX, p.windowY].map((v, i) => Math.max(range[i][0], Math.min(range[i][1], v)));
    for (const pt of cut.ps)
      for (const q of pt) {
        q[0] += shift[0];
        q[1] += shift[1];
      }
    cut.tag = 'window';
    return Object.assign(m, { windowCut: cut, windowRange: range, shift });
  }
  const dimensionKeys = (t) =>
    t === 0 ? ['hzcd', 'hzkd', 'hzgd'] : t === 5 ? ['zxcd', 'zxkd', 'zxgd'] : ['hzcd2', 'hzkd2', 'hzgd2'];
  B.windowPaths = (m) => m.windowCuts || (m.windowCut ? [m.windowCut] : []);
  // Registration uses only fixed cut lines. Moving windows and clipped scores
  // must never invalidate the original document's coordinate system.
  B.registration = (m) => {
    let h = 2166136261;
    for (const it of m.list) if (it.type === 'cut' && it.tag !== 'window' && !m.windowSegments?.has(it)) {
      const d = path(it);
      for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d.charCodeAt(i), 16777619);
    }
    return 'Box31-' + (h >>> 0).toString(16);
  };
  function sketch(input = {}) {
    const custom = input.customWindow;
    if (!custom) return baseSketch(input);
    const m = baseSketch({ ...input, hzkc: 0, hzkc2: 0, bagWindow: 0 });
    if (custom.registration !== B.registration(m))
      throw Error('刀模已变化。请恢复原参数，或移除自定义开窗后重新定位。');
    return B.applyWindow(m, custom.paths);
  }
  function baseSketch(input) {
    const p = { ...B.defaults, ...input };
    if (B.syncStock) B.syncStock(p);
    if (p.slian >= 6) return B.catalogNet(p);
    const paper = makePaper(),
      { v, xs, ys } = B.compute(p, paper);
    const list = paper.list
      .filter((o) => o.ps.length > 1)
      .map(({ ps, type, closed }) => ({
        type,
        closed,
        ps: ps.map((q) => q.map(([x, y]) => [x / v, -y / v])),
      }));
    const [x0, y0, x1, y1] = bounds(list),
      w = x1 - x0,
      h = y1 - y0;
    if (
      !Number.isFinite(w + h) ||
      Math.min(w, h) <= 0 ||
      list.some((it) => it.ps.some((pt) => pt.some((q) => q.some((n) => !Number.isFinite(n)))))
    )
      throw new Error('当前组合没有有效的刀线，请检查尺寸和样式。');
    for (const it of list)
      for (const pt of it.ps)
        for (const q of pt) {
          q[0] -= x0;
          q[1] -= y0;
        }
    return positionWindow(fittings({
      p,
      w,
      h,
      list,
      xs: xs.map((a) => a / v - x0),
      ys: ys.map((a) => -a / v - y0),
      dims: dimensionKeys(p.slian).map((k) => p[k]),
    }));
  }
  function path(it) {
    const ps = it.ps,
      xy = (q) => q.map((n) => +n.toFixed(5)).join(' ');
    let d = 'M' + xy(ps[0][0]);
    for (let i = 1; i < ps.length + Number(it.closed); i++) {
      const a = ps[i - 1],
        b = ps[i % ps.length];
      d +=
        (xy(a[0]) === xy(a[2]) && xy(b[0]) === xy(b[1]) ? 'L' : 'C' + xy(a[2]) + ' ' + xy(b[1]) + ' ') +
        xy(b[0]);
    }
    return d + (it.closed ? 'Z' : '');
  }
  const fmt = (n) => String(+n.toFixed(3));
  function svg(m) {
    const w = fmt(m.w),
      h = fmt(m.h);
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" overflow="visible" fill="none" stroke-width="0.14" stroke-linejoin="round">
<title>${m.title || B.options.slian[m.p.slian]} ${(m.printDims || m.dims).join(' × ')} mm</title>
<metadata>DESIGN_TEMPLATE · REQUIRES_MANUFACTURER_REVIEW</metadata>
${(m.pouch ? ['cut', 'crease', 'seal'] : ['cut', 'crease'])
  .map(
    (t) =>
      `<g id="LAYER_${t.toUpperCase()}" stroke="${t === 'cut' ? '#e24d45' : t === 'seal' ? '#8338aa' : '#247dcc'}" ${t !== 'cut' ? 'stroke-dasharray="2 1"' : ''}>\n` +
      m.list
        .filter((it) => it.type === t)
        .map((it, i) => `<path id="${t}_${i + 1}" d="${path(it)}"/>`)
        .join('\n') +
      '\n</g>',
  )
  .join('\n')}
<g id="LAYER_ARTWORK"/>
</svg>`;
  }
  Object.assign(B, {
    bounds,
    dimensionKeys,
    sketch,
    path,
    svg,
    fmt,
    styleKeys: ['fjhxin', 'hegk', 'hegk3', 'stkxin', 'zdhxin', 'zxhxin'],
  });
})(globalThis.Box31);
