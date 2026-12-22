(function (B) {
  'use strict';
  const { Q, ease, flat, hinge } = B.folding;
  function foldWrap(m, t, parts, put) {
    const { p, xs, h } = m;
    const { a, u, v, b, ends } = m.wrap,
      [l, r] = xs,
      g = p.board;
    const base = hinge(flat, 'v', h / 2, -Q * ease(t, 0, 0.38));
    put(base, l, u, r, v, '底板');
    const sides = [];
    for (const sign of [-1, 1]) {
      const near = sign < 0,
        wall = hinge(base, 'v', near ? u : v, -sign * Q * ease(t, 0, 0.38));
      sides.push(wall);
      put(wall, l + g, near ? a : v, r - g, near ? u : b, near ? '正面' : '背面');
      const cover = hinge(wall, 'v', near ? a : b, -sign * Q * ease(t, 0.78, 1));
      put(cover, l, near ? 0 : b, r, near ? a : h, near ? '前半盖' : '后半盖');
    }
    for (const { root, tip, y, z, kind, side } of ends) {
      const main = kind === 1,
        parent = main ? base : sides[kind / 2];
      const fold = main ? ease(t, 0.58, 0.78) : ease(t, 0.38, 0.58);
      put(
        hinge(parent, 'u', root, -side * Q * fold),
        Math.min(root, tip),
        y,
        Math.max(root, tip),
        z,
        (side < 0 ? '左' : '右') + ['前副翼', '端墙', '后副翼'][kind],
      );
    }
    return parts;
  }
  Object.assign(B.folding, { foldWrap });
})(globalThis.Box31);
