(function (B) {
  'use strict';
  const { Q, add, ease, flat, hinge } = B.folding;
  function foldCarton(m, t, parts, put) {
    const { p } = m;
    const tube = ease(t, 0, 0.42),
      angle = Q * tube;
    let wall = flat;
    for (const [i, { l, r, a, b, depth }] of m.panels.entries()) {
      if (i) wall = hinge(wall, 'u', l, -angle);
      put(wall, l, a, r, b, ['正面', '右侧', '背面', '左侧'][i]);
      const inner = i % 2 === 1,
        lower = i === 2 && p.caseStyle !== 0;
      const close = inner
        ? ease(t, 0.42, 0.63)
        : lower
          ? ease(t, 0.63, 0.81)
          : ease(t, p.caseStyle ? 0.81 : 0.63, 1);
      for (const sign of [-1, 1]) {
        const base = sign < 0 ? a : b,
          end = base + sign * depth;
        const flap = hinge(wall, 'v', base, -sign * Q * close);
        put(
          flap,
          l + m.pad,
          Math.min(base, end),
          r - m.pad,
          Math.max(base, end),
          (sign < 0 ? '顶' : '底') + ['前盖', '右翼', '后盖', '左翼'][i],
        );
      }
    }
    const right = p.seamSide,
      root = m.panels[right ? 3 : 0];
    const tab = hinge(right ? wall : flat, 'u', right ? root.r : root.l, right ? -angle : angle);
    // Keep the bond offset in the moving tab frame, never in world Z:
    // a world-space offset cuts back through the rotating last wall.
    tab.o = add(tab.o, tab.n, -p.board * tube * 0.5);
    put(tab, ...m.glueBounds, '粘口');
    return parts;
  }
  Object.assign(B.folding, { foldCarton });
})(globalThis.Box31);
