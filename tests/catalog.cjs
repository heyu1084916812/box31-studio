const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
for (const name of ['engine', 'paper', 'catalog', 'materials', 'assembly', 'contour', 'surfaces', 'fold'])
  require('../panel/' + name);
const B = Box31;
const near = (a, b) => Math.abs(a - b) < 1e-6;
const extent = (face, axis) => [
  Math.min(...face.poly.map((q) => q[axis])),
  Math.max(...face.poly.map((q) => q[axis])),
];
const styles = B.families.flatMap((f) => f.styles);
assert.equal(styles.length, 85);
assert.equal(new Set(styles.map((s) => s.id)).size, 85);
for (const style of styles) {
  const p = B.selectStyle(B.defaults, style),
    m = B.sketch(p);
  assert.equal(B.currentStyle(p), style);
  assert(B.outline(m).ratio > 0.1, style.id + ' outline');
  assert(B.pieces(m, 1).length >= 2);
}
let nets = 0;
function check(p) {
  const m = B.sketch(p),
    o = B.outline(m),
    svg = B.svg(m);
  assert(o.ratio > 0.1);
  assert.equal(o.rings.length, (m.kit?.sheets.length || m.pouch?.sheets.length || 1) + m.slots.length + Number(!!m.windowCut));
  assert.equal((svg.match(/<path /g) || []).length, m.list.length);
  assert(!/NaN|Infinity/.test(svg));
  assert(B.bounds(m.list).every((n, i) => near(n, [0, 0, m.w, m.h][i])));
  const flat = B.pieces(m, 0);
  // All moving material must have one owner at full unfold, including the
  // second film, the narrow ligament between wings, and both glue positions.
  const inRing = ([x, y], ring) =>
    ring.reduce((inside, [u, v], i) => {
      const [a, b] = ring[(i + 1) % ring.length];
      return v > y !== b > y && x < u + ((a - u) * (y - v)) / (b - v) ? !inside : inside;
    }, false);
  for (let i = 0; i < 87; i++)
    for (let j = 0; j < 75; j++) {
      const x = (m.w * (i + 0.37)) / 87,
        y = (m.h * (j + 0.23)) / 75;
      if (o.rings.filter((r) => inRing([x, y], r)).length % 2 === 0) continue;
      const owners = flat.filter(({ rect: [l, t, w, h] }) => l <= x && x < l + w && t <= y && y < t + h);
      assert.equal(owners.length, 1, `missing/duplicate UV ${m.title} ${x},${y}`);
    }
  for (const f of flat) assert(f.poly.every((q) => near(q[2], 0)));
  const v = { ...B.preset('product'), ...B.fitFrame(m, 510, 370, B.preset('product')) };
  for (let t = 0; t <= 60; t++) {
    const pose = B.camera(m, 510, 370, v, t / 60, v.z);
    for (const q of pose.points) {
      const [x, y] = pose.toScreen(q);
      assert(x > 0 && x < 510 && y > 0 && y < 370, `clipped ${m.title}`);
    }
    for (const face of pose.faces) {
      assert(near(Math.hypot(...face.u), 1) && near(Math.hypot(...face.v), 1));
    }
  }
  nets++;
  return m;
}
for (let kitStyle=9;kitStyle<=16;kitStyle++) check({slian:8,kitStyle});
for (const pouchStyle of [4,5]) check({slian:7,pouchStyle});
for (const kitStyle of [0, 1, 2])
  for (const kitGauge of [0.5, 1.5, 2]) {
    const m = check({ slian: 8, kitStyle, kitGauge }),
      [base, cover] = m.kit.sheets;
    assert.equal(m.list.filter((it) => it.closed).length, 2);
    for (const {
      rect: [x, y, w, h],
      poly,
    } of B.pieces(m, 0)) {
      const sheet = [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
      assert(
        poly.every(([a, b, z], i) => near(a, sheet[i][0]) && near(b, sheet[i][1]) && near(z, 0)),
        'assembled blank changed its unfolded UV',
      );
    }
    assert.equal(cover.x - base.w, 12);
    assert.equal(m.list.filter((it) => it.type === 'crease').length, [16, 12, 10][kitStyle]);
    const final = B.pieces(m, 1),
      floor = final[0],
      top = final.find((f) => ['上盖面板', '外套顶板', '书壳翻盖'].includes(f.name));
    assert(near(floor.n[1], 1) && near(top.n[1], -1));
    assert(near(floor.poly[0][1] - top.poly[0][1], m.p.kitH + m.kit.margin));
    for (const axis of [0, 2]) {
      const a = extent(floor, axis),
        b = extent(top, axis);
      assert(b[0] < a[0] && b[1] > a[1]);
      assert(near(a[0] + a[1], b[0] + b[1]));
    }
    assert(B.pieces(m, 0.56)[9].poly[0][0] > extent(floor, 0)[1]);
  }
for (const caseStyle of [0, 1, 2])
  for (const seamSide of [0, 1])
    for (const board of [1.5, 2.5, 5]) {
      const m = check({ slian: 6, caseStyle, seamSide, board, overlap: 34 });
      const overlap = [0, 34, 180][caseStyle];
      assert.equal(m.w, 950);
      assert.equal(m.h, 340 + overlap);
      const at = (t, name) => B.pieces(m, t).find((f) => f.name === name);
      for (const name of ['顶', '底']) {
        const side = at(1, name + '左翼'),
          front = at(1, name + '前盖'),
          back = at(1, name + '后盖');
        const [a, b] = extent(front, 2),
          [c, d] = extent(back, 2);
        assert(near(Math.min(b, d) - Math.max(a, c), overlap));
        const sign = name === '顶' ? 1 : -1;
        assert(near(sign * (side.poly[0][1] - back.poly[0][1]), board));
        assert(near(sign * (back.poly[0][1] - front.poly[0][1]), caseStyle ? board : 0));
        assert(near(Math.abs(at(0.63, name + '左翼').n[1]), 1));
        assert(near(at(0.63, name + '后盖').n[1], 0));
        if (caseStyle) {
          assert(near(Math.abs(at(0.81, name + '后盖').n[1]), 1));
          assert(near(at(0.81, name + '前盖').n[1], 0));
        }
      }
      const glue = at(1, '粘口');
      assert(glue.poly.every((q) => (seamSide ? q[2] < 0 : q[0] > m.xs[0])));
    }
for (const more of [
  {},
  { wrapW: 125, wrapH: 92, board: 4 },
  { endDepth: 42, wingDepth: 72, wingRadius: 8 },
]) {
  const m = check({ slian: 6, caseStyle: 3, ...more }),
    fs = B.pieces(m, 1);
  const [front, back] = ['前半盖', '后半盖'].map((name) => fs.find((f) => f.name === name));
  assert(near(extent(front, 2)[0], extent(back, 2)[1]));
  assert.equal(fs.length, 11);
}
for (const pouchStyle of [0, 1])
  for (const detailed of [0, 1, 2]) {
    const m = check({
      slian: 7,
      pouchStyle,
      ...(detailed ? { zipper: 1, hang: detailed, bagRadius: 4 } : {}),
    });
    assert.equal(m.w, pouchStyle ? 150 : 310);
    assert.equal(m.h, pouchStyle ? 400 : 200);
    assert.equal(m.list.filter((it) => it.type === 'crease').length, pouchStyle);
    assert.equal(
      m.list.filter((it) => it.type === 'seal').length,
      (pouchStyle ? 1 : 2) + (detailed ? 4 : 0),
    );
    assert(B.svg(m).includes('LAYER_SEAL'));
    for (const it of m.list.filter((it) => it.tag === 'seal')) assert.equal(it.closed, !!pouchStyle);
    if (detailed)
      for (const slot of m.slots) {
        const [x, y, u, v] = B.bounds([slot]);
        assert(near(u - x, detailed === 2 ? 32 : 6) && near(v - y, detailed === 2 ? 9 : 6));
      }
    const [front, back] = B.pieces(m, 1);
    assert(near(front.n[2], 1) && back.n[2] < -0.999);
    assert(near(extent(back, 0)[0], 0) && near(extent(back, 0)[1], 150) && extent(back, 2)[1] < 1e-7);
  }
assert.throws(() => B.sketch({ slian: 6, caseStyle: 1, overlap: 180 }), /搭接量/);
assert.throws(() => B.sketch({ slian: 6, caseStyle: 3, wingDepth: 115 }), /副摇盖/);
assert.throws(() => B.sketch({ slian: 7, zipper: 1, zipY: 12 }), /拉链/);
// The inspector can ask for a field key without changing the text-only
// validation used by sketch and export. Test each additional product family.
for (const [family, index, patch, key] of [
  [6,0,{slot:60},'slot'], [6,3,{wingDepth:115},'wingDepth'],
  [7,0,{zipper:1,zipW:25},'zipW'], [7,0,{zipper:1,zipY:12},'zipY'],
  [7,5,{finWidth:30},'finWidth'], [8,0,{lidDrop:1},'lidDrop'],
  [8,14,{sheetGap:0},'sheetGap'], [9,0,{cupTop:56},'cupTop'],
  [10,0,{labelGap:120},'labelGap'], [11,0,{bandTab:1},'bandTab'],
]){
  const p={...B.selectStyle(B.defaults,B.families[family].styles[index],true),...patch};
  const issue=B.checkNet(p,(key,message)=>({key,message}));
  assert.equal(issue.key,key);
  assert.equal(issue.message,B.checkNet(p));
  assert([...B.dimensionKeys(family,p),...B.catalogFields(p).flat()].includes(key));
}
// Execute only the project's own adapter with an in-memory Illustrator stub.
const layers = [{}];
layers.add = () => {
  const pathItems = [];
  pathItems.add = () => {
    const path = {
      setEntirePath(points) {
        this.pathPoints = points.map(() => ({}));
      },
    };
    pathItems.push(path);
    return path;
  };
  const layer = { visible: true, pathItems, pageItems: pathItems };
  layers.push(layer);
  return layer;
};
const doc = { artboards: [{ artboardRect: [0, 1000] }], layers };
const sandbox = {
  app: { documents: { addDocument: () => doc, length: 1 }, redraw() {}, activeDocument: doc },
  DocumentPreset: function () {},
  RGBColor: function () {},
  RulerUnits: {},
  DocumentColorSpace: {},
};
vm.runInNewContext(fs.readFileSync('panel/host/box.jsx', 'utf8'), sandbox);
const bag = B.sketch({ slian: 7, pouchStyle: 1, zipper: 1, hang: 1 });
assert.match(sandbox.Box31Host.create(bag), /^OK:/);
const sealLayer = layers.find((l) => l.name.endsWith('热封'));
assert(sealLayer.locked && !sealLayer.printable && sealLayer.pathItems.length === 5);
const cutLayer = layers.find((l) => l.name.endsWith('刀线'));
for (const path of cutLayer.pathItems)
  path.geometricBounds = [0, 1000, (bag.w * 72) / 25.4, 1000 - (bag.h * 72) / 25.4];
let captured = false;
sandbox.File = function (name) {
  this.fsName = name;
  this.exists = true;
  this.length = 100;
};
sandbox.ImageCaptureOptions = function () {};
sandbox.Folder = { temp: { fsName: 'memory:' } };
doc.imageCapture = () => {
  captured = layers.slice(1).every((l) => !l.visible);
};
assert.match(sandbox.Box31Host.capture('auto', bag.w, bag.h), /^OK:/);
assert(captured && layers.slice(1).every((l) => l.visible && l.locked));
for(const params of [
  {slian:1,hzkc:2,windowShape:3},{slian:7,pouchStyle:2,bagWindow:1,windowShape:2},
  {slian:8,kitStyle:3},{slian:8,kitStyle:8}
]){
  const m=B.sketch(params);
  layers.length=1; // New Illustrator documents start with one artwork layer.
  assert.match(sandbox.Box31Host.create(m),/^OK:/);
  assert.equal(layers.find(l=>l.name.endsWith('刀线')).pathItems.length,m.list.filter(o=>o.type==='cut').length);
  assert.equal(layers.find(l=>l.name.endsWith('压痕')).pathItems.length,m.list.filter(o=>o.type==='crease').length);
}
console.log(
  'Library:',
  styles.length,
  'unique styles;',
  nets,
  'net variants, UV ownership, folding, SVG and simulated AI layers OK',
);
