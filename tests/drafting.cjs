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

const fs=require('node:fs');
assert.throws(()=>B.referenceSheet(['abc','<script>',[['cut',0,1,2,3]]]));
assert.throws(()=>B.referenceSheet(['abc','title',[['cut',0,1,NaN,3]]]));
if (fs.existsSync('panel/refs.json')) {
  const sheets=JSON.parse(fs.readFileSync('panel/refs.json','utf8')).map(B.referenceSheet);
  for (const m of sheets) {
    const output=B.drawing(m);
    assert(output.margin>=15 && output.labels.length===2);
    assert(m.list.some(it=>it.type==='cut'));
    const svg=B.drawingSVG(m);
    assert(!/undefined|Infinity|NaN/.test(svg));
    for (const type of new Set(m.list.map(it=>it.type)))
      assert(svg.includes('LAYER_'+type.toUpperCase()),m.title);
  }
  console.log('Fixed-size references and layer exports:',sheets.length);
}

// The AI layer may return the inner loop before its enclosing Bézier path.
const loop=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]].map(p=>[p,p,p]);
const paths=[loop(125,130,145,150),loop(95,110,165,190)];
paths[1][1][2]=[174,130];
const base=B.sketch({slian:1}), registration=B.registration(base);
const customWindow={registration,paths};
const shape=B.sketch({slian:1,hzkc:1,windowShape:3,customWindow});
assert.equal(B.registration(shape),registration);
const win=B.drawing(shape);
assert.deepEqual(win.windows.map(it=>it.ps), paths);
assert.equal(win.list.filter(it=>it.opening).length,8);
assert(B.drawingSVG(shape).includes('LAYER_WINDOW'));
const spans=shape.list.filter(it=>it.type==='crease' && it.ps.every(([p])=>p[0]===135))
  .map(it=>it.ps.map(([p])=>+p[1].toFixed(3)));
assert.deepEqual(spans,[[76.5,110],[130,150],[190,235.5]]);
assert.deepEqual(B.bleeds(shape,3),B.bleeds(base,3));
assert.throws(()=>B.sketch({slian:1,hzcd2:170,customWindow}),/刀模已变化/);
assert.throws(()=>B.sketch({slian:1,customWindow:{registration,paths:[loop(-2,100,30,180)]}}),/材料内/);
assert.throws(()=>B.sketch({slian:1,customWindow:{registration,paths:[[[null]]]}}),/无效/);
console.log('Cross-panel compound curves, clipped creases and registration OK');
