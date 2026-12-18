const assert = require('node:assert/strict');
for (const k of ['engine', 'paper', 'materials', 'catalog', 'assembly', 'contour', 'drafting', 'surfaces', 'fold'])
  require('../panel/' + k);
const B = Box31;
let count = 0;
for (const family of B.families) for (const style of family.styles) {
  const m = B.sketch(B.selectStyle(B.defaults, style));
  const original = B.svg(m);
  const bare = B.drawing(m, { dims: false });
  assert(bare.margin >= 15 && bare.labels.length === 0);
  assert(bare.list.every((it) => it.ps.length === 2 && !it.closed));
  const match = (n, i) => Math.abs(n - B.bounds(m.list)[i]) < 0.00001;
  assert(B.bounds(bare.list).every(match), style.id);
  const rings = B.outline(m).rings;
  for (const d of [0.1, 3, 5, 20]) {
    const paths = B.bleeds(m, d);
    assert.equal(paths.length, m.kit?.sheets.length || m.pouch?.sheets.length || 1);
    for (const [i, path] of paths.entries()) {
      const ring = rings[i];
      assert(path.closed && path.ps.length > 3);
      const expected = B.bounds([{ ps: ring.map((v) => [v,v,v]) }])
        .map((v, j) => v + (j < 2 ? -d : d));
      assert(B.bounds([path]).every((v, j) => Math.abs(v - expected[j]) < 0.02), style.id);
      // Every output vertex must lie on the exterior offset, even in narrow slots.
      for (const [p] of path.ps) {
        let nearest = Infinity;
        for (let j = 0; j < ring.length; j++) {
          const [x, y] = ring[j], [a, b] = ring[(j+1) % ring.length];
          const u = a - x, v = b - y;
          const t = Math.min(1, Math.max(0, ((p[0]-x)*u + (p[1]-y)*v) / (u*u+v*v)));
          nearest = Math.min(nearest, Math.hypot(p[0]-x-t*u, p[1]-y-t*v));
        }
        assert(Math.abs(nearest-d) < 0.02, style.id + ' distance ' + nearest);
      }
    }
  }
  const spec = B.drawing(m, { bleed: 3 });
  const svg = B.drawingSVG(m, { bleed: 3 });
  assert.equal((svg.match(/<path /g) || []).length, spec.list.length);
  assert.equal((svg.match(/<text /g) || []).length, spec.labels.length);
  assert(spec.margin > 18 && spec.pens.cut.width === spec.pens.crease.width);
  assert(!/NaN|undefined|Infinity/.test(svg));
  assert(!/LAYER_BLEED|LAYER_DIMENSION/.test(B.drawingSVG(m, { dims: false })));
  assert.equal(B.svg(m), original);
  count++;
}
console.log('Drawing: independent paths, labels, sheet margins and exterior offsets for', count, 'styles');
