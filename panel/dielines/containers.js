(function (B) {
  'use strict';
  const { add, contour, crease } = B.nets;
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
  Object.assign(B.nets, { productNet });
})(globalThis.Box31);
