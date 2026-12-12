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
console.log('Verified lock, seam and press/rebound for', checks, 'configurations');
