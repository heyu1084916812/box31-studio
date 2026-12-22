const assert = require('node:assert/strict');
for (const unit of ['engine', 'paper', 'contour', 'fold']) require('../panel/' + unit);
const B = Box31,
  near = (a, b, tol = 0.00001) => Math.abs(a - b) < tol;
function point(f, x, y) {
  return f.o.map((n, i) => n + f.u[i] * x + f.v[i] * y);
}
function find(m, t, name) {
  const f = B.pieces(m, t).find((f) => f.name === name);
  assert(f, `missing ${name}`);
  return f;
}
let checks = 0;
let seated = 0;
const dot = (u, v) => u.reduce((sum, x, i) => sum + x * v[i], 0);
function rightAngle(root, tongue, x, y) {
  assert(root && tongue, 'missing catch or carrier');
  const a = point(root, x, y), b = point(tongue, x, y);
  assert(a.every((v, i) => near(v, b[i])), 'disconnected lock hinge');
  assert(near(dot(root.v, tongue.v), 0, 1e-8), 'catch did not spring back to 90 degrees');
  seated++;
}
for (const slian of [1, 2])
  for (let d = 0; d < (slian === 1 ? 4 : 6); d++)
    for (const csk of [0, 1, 2])
      for (const zzhd2 of [0.2, 0.5, 1, 1.5, 2]) {
        const m = B.sketch({ slian, schxin: d, kdhxin: d, hegk: 2, hegk3: 2, csk, zzhd2 });
        const num = slian === 2 ? 1 : 2;
        assert.equal(m.slots.length, num);
        assert(m.slots.every((it) => it.closed && it.type === 'cut'));
        assert.equal(B.outline(m).rings.length, 1 + num);
        assert.equal(m.lids.length, num);
        for (const t of [0.95, 1]) {
          const parts = B.pieces(m, t);
          for (const lid of m.lids) {
            const { side, root, end, sign, lock } = lid;
            assert(lock);
            const tab = parts.find(
              (f) =>
                f.name === '盖舌' &&
                near(f.rect[0], m.xs[side]) &&
                (sign < 0 ? near(f.rect[1], 0) : near(f.rect[1], end)),
            );
            const tongue = parts.find(
              (f) =>
                f.name === '插锁舌' &&
                near(f.rect[0], lock.l) &&
                near(sign < 0 ? f.rect[1] + f.rect[3] : f.rect[1], lock.rim),
            );
            assert(tongue && tab);
            if (t === 1) {
              const carrier = parts.find((f) => f.name === '锁扣根部' &&
                near(f.rect[0], lock.l) && near(f.rect[1], Math.min(lock.rim, lock.anchor)));
              rightAngle(carrier, tongue, (lock.l + lock.r) / 2, lock.rim);
              assert(near(dot(carrier.v, [0, 1, 0]), Math.hypot(...carrier.v)), 'root not flush with wall');
              assert(!parts.some((f) => f.name === '插锁舌尖'), 'tip still curled');
            }
            const edge = point(tab, (m.xs[side] + m.xs[side + 1]) / 2, end);
            const inner = point(tab, (m.xs[side] + m.xs[side + 1]) / 2, sign < 0 ? 0 : m.h);
            assert(inner[2] < -0.01 && inner[2] > -m.dims[1] + 0.01, 'lid tab must be inside');
            assert((inner[1] - root) * sign < 0);
            const tip = point(
              tongue,
              (lock.l + lock.r) / 2,
              lock.rim + sign * Math.min(m.p.csgd, tongue.rect[3]),
            );
            const rim = point(tongue, (lock.l + lock.r) / 2, lock.rim);
            assert(near(tip[0], edge[0]), 'lock is not centered');
            const along = (edge[2] - rim[2]) / (tip[2] - rim[2]);
            assert(along >= 0 && along <= 1, 'lock never enters slot');
            const y = rim[1] + along * (tip[1] - rim[1]);
            const bounds = B.bounds([lock.slot]);
            const room = sign * ((sign < 0 ? bounds[1] : bounds[3]) - end);
            assert((edge[1] - y) * sign > 0 && (edge[1] - y) * sign < room, 'tongue crosses uncut paper');
          }
        }
        const wall = find(m, 1, '左侧'),
          glue = find(m, 1, '粘口');
        assert(glue.poly.every((pt) => pt[0] > wall.poly[0][0]));
        assert(near(wall.poly[1][2], 0));
        checks++;
      }
for (const slian of [2, 3])
  for (let d = 0; d < (slian === 2 ? 4 : 2); d++)
    for (const tssl of [0, 1])
      for (const tsys of [0, 1]) {
        const m = B.sketch({ slian, kdhxin: d, sthxin: d, tssl, tsys });
        assert.equal(m.catchSide, d % 2 ? 2 : 0);
        const at = (t, n) => find(m, t, '扣底' + n);
        assert(near(at(0.53, '凹片').rect[0], m.xs[m.catchSide]));
        assert(
          at(0.53, '凹片').n[1] > 0.95 && near(at(0.53, '侧翼').n[1], 0) && near(at(0.53, '凸片').n[1], 0),
        );
        assert(at(0.66, '侧翼').n[1] > 0.95 && near(at(0.66, '凸片').n[1], 0));
        assert(at(0.82, '凸片').n[1] > 0.7);
        assert(at(0.82, '凸舌').poly[2][1] > m.ys[1]);
        for (const name of ['凹片', '凸片', '侧翼'])
          assert(at(0.925, name).poly[2][1] < at(1, name).poly[2][1]);
        const tip = at(1, '凸舌').poly[2];
        const catchFace = at(1, '凹片'),
          lip = point(catchFace, catchFace.rect[0], m.ys[1] + m.dims[1] / 2);
        assert(tip[1] < lip[1], 'tip not interlocked');
        assert((tip[2] - lip[2]) * (m.catchSide === 0 ? 1 : -1) > 0, 'tip not past notch');
        checks++;
      }
for (const kdhxin of [4, 5]) assert.equal(B.stage(B.sketch({ slian: 2, kdhxin }), 1), '');
for (const side of [0, 1, 2, 3]) {
  const m = B.sketch({ slian: 2, kdhxin: side });
  for (let i = 85; i <= 100; i++) {
    const tab = find(m, i / 100, '盖舌');
    assert(
      tab.poly.every((q) => q[2] <= -0.1 && q[2] >= -m.dims[1] + 0.1),
      'rear wall poke-through at ' + i,
    );
  }
}
for (const [slian, styles] of [[1, [2, 5, 6]], [2, [2, 5, 6]]])
  for (const style of styles) {
    const m = B.sketch({ slian, hegk: style, hegk3: style, hzcd2: 200, schxin: 2 });
    for (const lid of m.lids) for (const lock of lid.catches || (lid.lock ? [lid.lock] : [])) {
      let previous = Infinity;
      for (let i = 975; i <= 1000; i++) {
        const parts = B.pieces(m, i / 1000);
        const at = (name) => parts.find((f) => f.name === name && near(f.rect[0], lock.l) &&
          (lock.rim < m.ys[0] + 5 ? f.rect[1] < m.ys[0] + 5 : f.rect[1] > m.ys[0] + 5));
        const root = at('锁扣根部'), tab = at('插锁舌');
        const error = Math.abs(dot(root.n, tab.n));
        if (i === 975) assert(error > 0.01, 'no insertion angle');
        assert(error <= previous + 1e-8, 'late overshoot');
        previous = error;
        if (i === 1000) rightAngle(root, tab, (lock.l + lock.r) / 2, lock.rim);
      }
    }
  }
for (let fjhxin = 8; fjhxin <= 15; fjhxin++) {
  for (const zzhd1 of [1, 2, 3]) {
    const m = B.sketch({ slian: 0, fjhxin, zzhd1 });
    const parts = B.pieces(m, 1);
    const lip = parts.find((f) => f.name === '插舌');
    const tabs = parts.filter((f) => f.name === '前插锁舌');
    assert.equal(tabs.length, 1 + fjhxin % 2);
    const centers = m.frontCatches || m.slots.map((s) => {
      const [l, , r] = B.bounds([s]);
      return { l, r };
    });
    assert.equal(centers.length, tabs.length);
    for (const { l, r } of centers) {
      const x = (l + r) / 2;
      const tongue = tabs.find(({ rect }) => x >= rect[0] && x <= rect[0] + rect[2]);
      rightAngle(lip, tongue, x, m.ys[0] - m.dims[2]);
      if (m.frontCatches) {
        const at = (name) => parts.find((f) => f.name === name && near(f.rect[0], l));
        rightAngle(at('前保险扣根部'), at('前保险扣舌'), x, m.ys[3]);
      }
    }
  }
}
const handle = B.sketch({ slian: 3, stkxin: 2 });
const closed = B.pieces(handle, 1);
rightAngle(closed.find((f) => f.name === '顶盖' && near(f.rect[0], handle.xs[2])),
  closed.find((f) => f.name === '盖舌'), (handle.xs[2] + handle.xs[3]) / 2, handle.lids[0].end);
console.log('Verified', checks, 'configurations and', seated, 'right-angle catches');

// The original hinge stays put when the wing grows into or out of the lock.
for(const schxin of [0,1,2,3]){
  const p={slian:1,hegk:2,schxin,hzcd2:89,hzkd2:60,cskd:30,csgd:17};
  const a=B.sketch(p), b=B.sketch({...p,zsjg:-2});
  assert.deepEqual(a.lids.map(q=>q.dust),b.lids.map(q=>q.dust));
  assert.deepEqual(b.list,B.sketch({...p,zsjg:-2,ygbr:0}).list);
  assert.notDeepEqual(a.list,B.sketch({...p,ygbr:0}).list);
  const extended={...p,hzcd2:92,zsjg:2};
  assert.notDeepEqual(B.sketch(extended).list,B.sketch({...extended,ygbr:0}).list);
  for(const lid of a.lids)for(const side of [1,3]){
    const hinge=lid.dust[side];
    const wing=a.list.find(it=>it.type==='cut' && it.ps.every(([[x]])=>
      x>=a.xs[side]-.01 && x<=a.xs[side+1]+.01) &&
      it.ps.some(([[,y]])=>(y-hinge)*lid.sign>20));
    assert(wing,'missing wing');
    const depths=wing.ps.map(([[,y]])=>(y-hinge)*lid.sign);
    assert(Math.abs(Math.max(...depths)-30)<.001,'shallow relief overshoots wing');
  }
}
