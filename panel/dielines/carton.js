(function (B) {
  'use strict';
  const { contour, crease } = B.nets;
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
  Object.assign(B.nets, { slotted, wrap, wrapDepths });
})(globalThis.Box31);
