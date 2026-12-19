// Curved sheets keep explicit sheet UVs in mm. The vessel and rolled rim are
// preview-only surfaces, with no entries in the cutting/printing lists.
(function (B) {
  'use strict';
  const pi = Math.PI,
    { sin, cos } = Math;
  const unit = (a) => a.map((x) => x / Math.hypot(...a));
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  function tile(m, poly, uv, name, solid) {
    const o = poly[0],
      delta = (p) => p.map((x, i) => x - o[i]);
    const u = unit(delta(poly[1])),
      n = unit(cross(u, delta(poly[3])));
    return { o, u, v: cross(n, u), n, poly, uv, name, solid, rect: [-1, -1, m.w + 2, m.h + 2] };
  }
  function grid(size, a, b, count) {
    const xs = [0, size];
    for (let i = 0; i <= count; i++) xs.push(a + ((b - a) * (1 - cos((pi * i) / count))) / 2);
    return xs.sort((x, y) => x - y).filter((x, i, arr) => !i || x - arr[i - 1] > 1e-6);
  }
  B.puffed = (m, fill) => {
    const { bagW: W, bagH: H, seal, zipper, zipY, zipW, hang, holeY, filmGauge } = m.p;
    const {fin,side} = m.pouch;
    const top = Math.max(seal, zipper ? zipY + zipW : 0, hang ? holeY + (hang === 2 ? 9 : 6) : 0);
    const bottom = H - (m.pouch.joined ? 0 : seal);
    const left = fin ? 0 : seal, right = fin || side ? W : W-seal;
    const width = right-left,
      height = bottom - top;
    const g = m.pouch.gusset;
    const depth = Math.min(width, height) * 0.136 * fill;
    const edges = [];
    const xs = grid(W, left, right, 32),
      ys = grid(H, top, bottom, 34);
    if (fin) xs[xs.length>>1] = W/2;
    const faces = [];
    for (const back of [false, true]) {
      const rows = ys.map((y) =>
        xs.map((x) => {
          const a = Math.min(1, Math.max(0, (x - left) / width));
          const b = Math.min(1, Math.max(0, (y - top) / height));
          const sx = sin(pi * a),
            sy = sin(pi * b);
          // Reserve the header, zipper and welded flanges. The film draws in
          // towards the belly as its area moves out of the plane.
          const tension = Math.pow(sx, 0.46) * Math.pow(sy, 0.49);
          const ripple = 0.042 * (1 - sx * sy) * sin(37 * a + 10 * b) * cos(30 * b - 6 * a);
          const foot = g * fill * 0.76 * Math.pow(sx, 0.55);
          const weight = g ? Math.pow(b, 4) : 0;
          const z = depth * tension * (0.83 + 0.29 * b + ripple) * (1 - weight) + weight * foot;
          const X = x - (((a - 0.5) * depth * depth) / width) * (1.1 + 0.8 * sy);
          const Y = y - (((b - 0.5) * depth * depth) / height) * (1.1 + 0.9 * sx);
          return {
            point: [X+m.xs[0], Y, back ? -z - filmGauge * ((side ? 1-x/W : fin ? 2*Math.min(x,W-x)/W : m.pouch.joined ? 1 - y / H : 1) + (g ? 1 : 0)) : z],
            uv: !back ? [x+m.xs[0], y] : m.pouch.joined ? [x, m.h - y] : [m.w - x, y],
          };
        }),
      );
      edges.push(rows[rows.length - 1]);
      // Estimate continuous vertex normals inside the fill area. Preserve the
      // hard change of slope at the welded perimeter.
      for (let i = 1; i < rows.length - 1; i++)
        for (let j = 1; j < xs.length - 1; j++) {
          const diff = (a, b) => a.point.map((v, k) => v - b.point[k]);
          const dx = diff(rows[i][j + 1], rows[i][j - 1]),
            dy = diff(rows[i + 1][j], rows[i - 1][j]);
          rows[i][j].normal = unit(back ? cross(dy, dx) : cross(dx, dy));
        }
      for (let i = 1; i < rows.length; i++)
        for (let j = 1; j < xs.length; j++) {
          const corners = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]];
          if (back) corners.reverse();
          const face = tile(
            m,
            corners.map((q) => q.point),
            corners.map((q) => fin && back ?
              [(xs[j]<=W/2 ? m.xs[0] : m.xs[1]+W) - (m.w-q.uv[0]), q.uv[1]] : q.uv),
            back ? '背膜' : '正膜',
          );
          if (corners.every((q) => q.normal)) face.normals = corners.map((q) => q.normal);
          faces.push(face);
        }
      // Carry both UV strips out along the curved rear centre line.
      if (fin && back) for (let i=1;i<rows.length;i++) {
        const mid=xs.length>>1;
        for (const dir of [-1,1]) {
          const edge=dir<0 ? fin : m.w-fin;
          const strip=[ [i-1,0],[i-1,fin],[i,fin],[i,0] ];
          if (dir<0) strip.reverse();
          faces.push(tile(m,strip.map(([row,d])=>{
            const [x,y,z]=rows[row][mid].point;
            return [x+dir*filmGauge*d/(2*fin), y,z-d];
          }),strip.map(([row,d])=>[edge+dir*d,ys[row]]),'中封边'));
        }
      }
    }
    if (g) {
      const inner = edges[0].map(({ point: [x, y, z] }, i) => ({
        point: [x, y - Math.sqrt(Math.max(0, g * g - (z + filmGauge / 2) ** 2)), -filmGauge / 2],
        uv: [xs[i], H + g],
      }));
      for (const [a, b] of [
        [edges[0], inner],
        [inner, edges[1]],
      ])
        for (let j = 1; j < xs.length; j++) {
          const q = [a[j - 1], a[j], b[j], b[j - 1]];
          faces.push(
            tile(
              m,
              q.map((v) => v.point),
              q.map((v) => v.uv),
              '展开底褶',
            ),
          );
        }
    }
    return faces;
  };
  B.productPieces = (m, t, ease) => {
    const { w, h, cup, p } = m,
      cx = w / 2,
      cy = h / 2,
      faces = [];
    const [D, , H] = m.dims,
      R = D / 2,
      roll = ease(t, 0, 1),
      count = 96;
    const mid = cup && (cup.outer + cup.inner) / 2;
    const k = cup && 1 - (1 - cup.k) * roll,
      tilt = ((1 - roll) * pi) / 2;
    function at(i, bottom) {
      const x = (i * w) / count,
        y = bottom * h;
      if (!cup) {
        const a = ((x - cx) * roll) / R,
          radius = R / (roll || 1);
        return {
          uv: [x, y],
          point: [
            roll ? cx + radius * sin(a) : x,
            y + roll * (H / 2 - p.fromBase - h / 2),
            radius * (cos(a) - 1) + R * roll,
          ],
        };
      }
      const r = bottom ? cup.inner : cup.outer,
        theta = ((2 * i) / count - 1) * cup.half;
      const a = theta / k,
        radius = r * k + Math.min(0.8, p.zzhd2) * roll * ease(i / count, 0.94, 1);
      const Y = -(r - mid) * Math.sqrt(1 - k * k),
        Z = radius * cos(a) - mid * k;
      return {
        uv: [cx + r * sin(theta), cup.outer - r * cos(theta)],
        point: [
          cx + radius * sin(a),
          cy + Y * cos(tilt) - Z * sin(tilt) + ((cup.outer - cup.inner - h) / 2) * (1 - roll),
          Y * sin(tilt) + Z * cos(tilt) + mid * cup.k * roll,
        ],
      };
    }
    for (let i = 0; i < count; i++) {
      const q = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
      faces.push(
        tile(
          m,
          q.map((v) => v.point),
          q.map((v) => v.uv),
          cup ? '杯身' : '环标',
        ),
      );
    }
    // The label stays tangent to the straight wall as it wraps. Bring the
    // support up inside the curl only after the front has turned.
    const growth = cup ? ease(t, 0.985, 1) : roll * ease(t, 0.48, 0.94);
    if (growth < 0.001) return faces;
    const paper = [0.96, 0.94, 0.88],
      glass = [0.27, 0.46, 0.42],
      edge = [0.16, 0.29, 0.26],
      cap = [0.16, 0.2, 0.19];
    function lathe(profile) {
      for (let j = 1; j < profile.length; j++) {
        const [y1, r1] = profile[j - 1],
          [y2, r2, color] = profile[j];
        const point = (i, y, r) => [
          cx + growth * r * sin((i * pi * 2) / count),
          cy + y,
          growth * r * cos((i * pi * 2) / count),
        ];
        for (let i = 0; i < count; i++) {
          const poly = [point(i, y1, r1), point(i + 1, y1, r1), point(i + 1, y2, r2), point(i, y2, r2)];
          faces.push(tile(m, poly, Array(4).fill([cx, cy]), '容器', color));
        }
      }
    }
    if (cup) {
      lathe([
        [-H / 2 + 1, R - 1],
        [-H / 2 - 0.6, R - 1, paper],
        [-H / 2 - 1, R, paper],
        [-H / 2 - 0.6, R + 1, paper],
        [-H / 2 + 0.7, R + 1, paper],
        [-H / 2 + 1, R, paper],
      ]);
      lathe([
        [H / 2 - 2, p.cupBase / 2],
        [H / 2 - 2, 0, paper],
      ]);
    } else {
      const r = R - Math.min(p.filmGauge + 0.12, R * 0.02),
        shoulder = p.labelStyle ? 0.28 : 0.15;
      const neck = p.labelStyle ? 0.88 : 0.49;
      lathe(
        [
          [-0.5, 0.001],
          [-0.5, neck, cap],
          [-0.48, neck + 0.04, cap],
          [-0.4, neck + 0.04, cap],
          [-0.395, neck + 0.04, edge],
          [-0.385, neck + 0.04, cap],
          [-0.38, neck - 0.04, edge],
          [-(shoulder + 0.084), neck - 0.04, glass],
          [-(shoulder + 0.067), neck, glass],
          [-(shoulder + 0.028), 0.9, glass],
          [-(shoulder + 0.012), 0.98, glass],
          [-shoulder, 1, glass],
          [0.46, 1, glass],
          [0.49, 0.96, edge],
          [0.5, 0.9, glass],
          [0.5, 0, edge],
        ].map(([y, radius, c]) => [y * H, radius * r, c]),
      );
    }
    return faces;
  };
})(globalThis.Box31);
