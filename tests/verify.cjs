require('node:fs').mkdirSync('tests/results', { recursive: true });
const assert = require('node:assert/strict'),
  fs = require('fs');
require('../panel/engine');
require('../panel/paper');
require('../panel/contour');
require('../panel/fold');
const B = Box31,
  rows = [];
for (let t = 0; t < 6; t++) {
  const key = B.styleKeys[t];
  for (let j = 0; j < B.options[key].length; j++) {
    const p = { slian: t, [key]: j };
    if ((t === 2 && j === 6) || (t === 3 && [4, 6].includes(j))) p.hzcd2 = 200;
    const m = B.sketch(p);
    const o = B.outline(m);
    const svg = B.svg(m);
    assert(o.ratio > 0.1, `${key}:${j} outline`);
    assert(!/NaN|undefined|Infinity/.test(svg));
    assert.equal(svg, B.svg(B.sketch(p)));
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const parts = B.pieces(m, t);
      assert(parts.length >= 6);
      for (const part of parts) for (const q of part.poly) assert(q.every(Number.isFinite));
    }
    rows.push({
      family: B.options.slian[t],
      style: B.options[key][j],
      dimensions: m.dims,
      cut: m.list.filter((v) => v.type === 'cut').length,
      crease: m.list.filter((v) => v.type === 'crease').length,
      net: [B.fmt(m.w), B.fmt(m.h)],
      outlineAreaFraction: +o.ratio.toFixed(5),
    });
  }
}
let extra = 0;
for (const [t, dir] of [
  [1, 'schxin'],
  [2, 'kdhxin'],
  [3, 'sthxin'],
])
  for (let j = 0; j < B.options[dir].length; j++) {
    const m = B.sketch({ slian: t, [dir]: j });
    const o = B.outline(m);
    if (o.ratio < 0.1) console.log('unclosed', dir, j);
    else extra++;
  }
const d = B.sketch({ slian: 1 });
assert(Math.abs(d.w - 374.5) < 1e-8 && Math.abs(d.h - 312) < 1e-8);
assert.equal(d.list.length, 26);
const a = B.pieces(d, 1);
const eq = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 1e-6);
assert(eq(a.find((f) => f.name === '右侧').n, [1, 0, 0]));
assert(eq(a.find((f) => f.name === '背面').n, [0, 0, -1]));
assert(eq(a.find((f) => f.name === '顶盖').n, [0, -1, 0]));
assert(B.outline(B.sketch({ slian: 1, hzkc: 1 })).rings.length > 1);
fs.writeFileSync('tests/results/geometry-check.json', JSON.stringify(rows, null, 2));
console.log('Validated primary styles:', rows.length, 'extra layouts:', extra);
