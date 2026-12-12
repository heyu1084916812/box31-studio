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
  // A flush bottom is a different die, not a rendering trick. The original diagonal
  // shoulders leave a triangular window on each side, even with perfect stacking.
  B.defaults.bottomCut = 0;
  B.options.bottomCut = ['全包底（调整刀线）', 'V3.1 原刀模'];
  B.tips.bottomCut = '全包底加宽凸片肩部、收窄两翼，改变裁切线与压痕。匹配旧稿请选择 V3.1 原刀模。';
  function coverBottom(m) {
    const { list, xs, ys, p, w, dims, catchSide } = m,
      base = ys[1],
      reach = dims[1] / 2,
      joint = base + reach;
    const convex = 2 - catchSide,
      gap = Math.min(reach * 0.18, Math.max(0.6, 1.65 * p.zzhd2));
    const bottom = list.filter(
      (q) => q.type === 'cut' && bounds([q])[1] >= base - 0.001 && bounds([q])[3] > base + 0.3,
    );
    const fold = list.find(
      (q) =>
        q.type === 'crease' &&
        q.ps.length === 2 &&
        q.ps.every((v) => Math.abs(v[0][1] - base) < 0.001) &&
        Math.abs(q.ps[0][0][0] - q.ps[1][0][0]) > dims[0] * 1.5,
    );
    if (bottom.length !== 4 || !fold) throw Error('这组尺寸无法生成全包底，请切回 V3.1 原刀模。');
    // Rebuild only the shoulders. Preserve the actual single/double tongues, notch and Béziers.
    // Start at the score endpoints, not at V3.1's shared corner fragments (some double back).
    for (const i of [convex, catchSide]) {
      const part = bottom[i],
        edge = i === convex ? joint : m.h;
      const hits = part.ps.map(([a], j) => (Math.abs(a[1] - edge) < 0.002 ? j : -1)).filter((j) => j >= 0);
      if (hits.length < 2 || m.h <= joint + 0.01) throw Error('凸舌过短或尺寸无效，请检查扣底参数。');
      const middle = part.ps.slice(hits[0], hits[hits.length - 1] + 1),
        l = xs[i],
        r = xs[i + 1];
      const inset = Math.min(
        0.35,
        gap * 0.45,
        (middle[0][0][0] - l) * 0.5,
        (r - middle[middle.length - 1][0][0]) * 0.5,
      );
      if (i === convex && inset <= 0.001) throw Error('凸舌过宽，请检查扣底参数。');
      if (i === convex) {
        middle.unshift(point([l + inset, joint]));
        middle.push(point([r - inset, joint]));
      }
      part.ps = [point([l, base]), ...middle, point([r, base])];
    }
    const seams = [];
    function score(a, b) {
      if (b - a > 0.0001)
        seams.push({ type: 'crease', closed: false, ps: [point([a, base]), point([b, base])] });
    }
    let start = xs[0];
    for (const i of [1, 3]) {
      const wing = bottom[i],
        l = xs[i],
        r = Math.min(w, xs[i + 1]),
        towardRight = (i + 1) % 4 === convex;
      const reversed = !towardRight,
        x0 = reversed ? r : l,
        dx = reversed ? -1 : 1,
        width = r - l;
      const shoulder = width / 2 + gap,
        tip = Math.min(reach - gap, dims[0] * 0.23),
        free = width - gap - shoulder;
      if (free < 0.5 || tip < 0.5) throw Error('侧翼余量不足，请增大盒宽或减小纸厚。');
      const trim = Math.min(2, tip * 0.18, free * 0.23);
      const ps = [
        [shoulder, 0],
        [shoulder + trim, tip - trim],
        [shoulder + trim * 2, tip],
        [width - gap - trim, tip],
        [width - gap, tip - trim],
      ].map(([x, y]) => point([x0 + dx * x, base + y]));
      if (reversed) ps.reverse();
      const lo = towardRight ? l : r - shoulder,
        hi = towardRight ? l + shoulder : r;
      score(start, lo);
      start = hi;
      // The unused half of the wing root is an exterior cut, not a fold.
      wing.ps = [point([l, base]), ...ps, point([r, base])];
    }
    score(start, w);
    list.splice(list.indexOf(fold), 1, ...seams);
    m.covered = true;
  }
  // Resolve lid/lock pairs in sheet coordinates once, before any 2D or 3D rendering.
  function fittings(m) {
    const { p, list, xs, ys, dims } = m,
      type = p.slian;
    m.lids = [];
    m.slots = [];
    m.catchSide = type === 2 ? [0, 2, 0, 2][p.kdhxin] : type === 3 ? [0, 2][p.sthxin] : undefined;
    if (m.catchSide !== undefined && p.bottomCut === 0) coverBottom(m);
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
      const lid = { sign, side, mate, root, end };
      m.lids.push(lid);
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
        if (!lock) continue;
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
  const dimensionKeys = (t) =>
    t === 0 ? ['hzcd', 'hzkd', 'hzgd'] : t === 5 ? ['zxcd', 'zxkd', 'zxgd'] : ['hzcd2', 'hzkd2', 'hzgd2'];
  function sketch(input = {}) {
    const p = { ...B.defaults, ...input },
      paper = makePaper(),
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
    return fittings({
      p,
      w,
      h,
      list,
      xs: xs.map((a) => a / v - x0),
      ys: ys.map((a) => -a / v - y0),
      dims: dimensionKeys(p.slian).map((k) => p[k]),
    });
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
<title>${B.options.slian[m.p.slian]} ${m.dims.join(' × ')} mm</title>
<metadata>DESIGN_TEMPLATE · REQUIRES_MANUFACTURER_REVIEW</metadata>
${['cut', 'crease']
  .map(
    (t) =>
      `<g id="${t === 'cut' ? 'LAYER_CUT' : 'LAYER_CREASE'}" stroke="${t === 'cut' ? '#e24d45' : '#247dcc'}" ${t === 'crease' ? 'stroke-dasharray="2 1"' : ''}>\n` +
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
