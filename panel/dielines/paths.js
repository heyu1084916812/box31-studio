(function (B) {
  'use strict';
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
  B.nets = { add, contour, crease };
})(globalThis.Box31);
