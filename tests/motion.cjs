const assert = require('node:assert/strict');
for (const unit of ['engine', 'paper', 'contour', 'fold']) require('../panel/' + unit);
const B = Box31,
  near = (a, b, e = 1e-5) => Math.abs(a - b) < e;
const world = (f, x, y) => f.o.map((v, i) => v + f.u[i] * x + f.v[i] * y);
const plane = (p, f) => p.reduce((d, v, i) => d + (v - f.o[i]) * f.n[i], 0);
let locks = 0,
  mailers = 0,
  bottoms = 0,
  frames = 0;
// For both ends of a carton, intersect the actual lock with the receiving tab.
// A final pose alone cannot detect a lock that passed through solid stock on the way.
for (const [slian, styles] of [
  [1, [2, 5, 6]],
  [2, [2]],
])
  for (const style of styles)
    for (const dir of [0, 3])
      for (const csk of [0, 1, 2])
        for (const zzhd2 of [0.5, 2]) {
          const m = B.sketch({ slian, hegk: style, hegk3: style, schxin: dir, kdhxin: dir, csk, zzhd2 });
          for (const { side, sign, lock, end } of m.lids) {
            if (!lock) continue;
            const [, lo, , hi] = B.bounds([lock.slot]),
              room = sign * ((sign < 0 ? lo : hi) - end);
            for (let i = 600; i <= 1000; i += 2) {
              const fs = B.pieces(m, i / 1000);
              const face = (name, x) =>
                fs.find(
                  (f) =>
                    f.name === name &&
                    near(f.rect[0], x) &&
                    (sign < 0
                      ? f.rect[1] < m.ys[0] + m.p.zzhd2 + 0.01
                      : f.rect[1] > m.ys[0] + m.p.zzhd2 + 0.01),
                );
              const root = face('锁扣根部', lock.l),
                tongue = face('插锁舌', lock.l);
              // On long root tabs the start of the UV crop is just below the top rim.
              assert(tongue && root, `lock pair ${style} ${dir} ${sign}`);
              if (i <= 820)
                assert(
                  root.v.every((v, j) => near(v, tongue.v[j])),
                  'lock turns before ready',
                );
              if (i < 800) continue;
              const cap = face(sign < 0 ? '顶盖' : '底盖', m.xs[side]),
                tab = face('盖舌', m.xs[side]);
              assert(near(cap.n[1], sign), 'lid not seated');
              const edge = world(tab, (m.xs[side] + m.xs[side + 1]) / 2, end);
              const rim = world(tongue, (lock.l + lock.r) / 2, lock.rim),
                tip = world(tongue, (lock.l + lock.r) / 2, lock.rim + sign * m.p.csgd);
              const t = (edge[2] - rim[2]) / (tip[2] - rim[2]);
              if (i === 910) assert(near(edge[2], tip[2], 0.02), 'tip missed entrance');
              if (i < 910) assert(t < 0 || t >= 1 - 1e-6, 'premature insertion');
              if (i > 910) assert(t >= 0 && t <= 1, 'lock did not reach receiver');
              if (t >= 0 && t <= 1) {
                const depth = sign * (edge[1] - (rim[1] + t * (tip[1] - rim[1])));
                assert(near(tip[0], edge[0]) && depth > 0 && depth < room, `crossed solid stock at ${i}`);
              }
              frames++;
            }
            locks++;
          }
        }
// Check both actual die contours rather than the bounding rectangles (which contain waste).
// Lid wings belong inside the roll. Lip ears travel through the pocket outside the return.
for (const p of [
  {},
  { hzcd: 165, hzkd: 90, hzgd: 48, zzhd1: 1.5, bjhd: 4 },
  { hzcd: 280, hzkd: 155, hzgd: 80, zzhd1: 3, bjhd: 7 },
  { hzcd: 125, hzkd: 80, hzgd: 50 },
  { hzcd: 155, hzkd: 92, hzgd: 62 },
  { hzcd: 230, hzkd: 100, hzgd: 85 },
  { hzcd: 120, hzkd: 72, hzgd: 68 },
  { fjhxin: 6 },
  { fjhxin: 4 },
  { fjhxin: 8 },
  { fjhxin: 9, csk: 0 },
  { fjhxin: 12, zzhd1: 1.5, csgd: 22 },
  { fjhxin: 13, hzgd: 80, zzhd1: 3 },
  { fjhxin: 2 },
  { fjhxin: 5 },
  { fjhxin: 16 },
]) {
  const m = B.sketch({ slian: 0, ...p }),
    [a, b, c, d] = m.ys,
    [left, right] = m.xs,
    [L, D, H] = m.dims;
  const ring = B.outline(m).rings[0],
    hasWing = ![2, 5, 16].includes(m.p.fjhxin),
    hasEar = ![2, 4, 7].includes(m.p.fjhxin);
  const samples = [-1, 1].map((dir) => {
    const x0 = dir < 0 ? left : right;
    return {
      wing: ring.filter(([x, y]) => dir * (x - x0) > -m.p.bjhd + 0.001 && y > a + 0.01 && y < b - 0.01),
      ear: ring.filter(([x, y]) => dir * (x - x0) > -m.p.zzhd1 + 0.001 && y < a - 0.01),
    };
  });
  let contacts = 0,
    ears = 0;
  for (let i = 665; i <= 1000; i++) {
    const fs = B.pieces(m, i / 1000),
      face = (n, k = 0) => fs.filter((f) => f.name === n)[k];
    assert.equal(!!face('盒盖侧翼'), hasWing);
    assert.equal(!!face('插舌侧翼'), hasEar);
    const front = face('前壁'),
      rear = face('背脊');
    if (m.slots.length && i >= 910) {
      const nose = face('前插锁舌');
      for (const slot of m.slots) {
        const [l, , r, hi] = B.bounds([slot]),
          x = (l + r) / 2;
        const root = world(nose, x, nose.rect[3]),
          tip = world(nose, x, 0);
        const ratio = plane(root, front) / (plane(root, front) - plane(tip, front));
        if (i === 1000) assert(ratio > 0 && ratio < 1, 'mailer tongue did not enter');
        if (ratio >= 0 && ratio <= 1) {
          const entry = c - (root[1] + ratio * (tip[1] - root[1]));
          assert(
            entry > 0 && entry <= hi - d + 0.02 && tip[1] < c,
            `missed front aperture ${m.p.fjhxin} at ${i}: ${entry}`,
          );
        }
      }
    }
    for (const k of [0, 1]) {
      const wing = face('盒盖侧翼', k),
        lip = face('插舌侧翼', k),
        wall = face('内侧壁', k),
        outer = face('外侧壁', k),
        backEar = face('背脊侧翼', k);
      if (wing)
        for (const uv of samples[k].wing) {
          const q = world(wing, ...uv);
          if (q[1] < c - H + 0.04) continue;
          assert(
            q[1] <= c + 0.05 && plane(q, wall) >= -0.05 && plane(q, rear) <= 0.05,
            `wing through wall at ${i}`,
          );
          if (q[1] > c - (m.h - d)) assert(plane(q, front) <= 0.05, `wing through front at ${i}`);
          assert((q[0] - left - L / 2) * (k ? 1 : -1) > -0.05, 'opposing wings intersect');
          contacts++;
        }
      if (lip && i >= 855)
        for (const uv of samples[k].ear) {
          const q = world(lip, ...uv);
          if (q[1] < c - H + 0.01 || q[2] < -D) continue;
          assert(
            plane(q, outer) <= 0.05 &&
              plane(q, wall) <= 0.05 &&
              plane(q, backEar) >= -0.05 &&
              q[1] <= c + 0.05,
            `lip ear left pocket at ${i}`,
          );
          ears++;
        }
    }
    frames++;
  }
  if (hasWing) assert(contacts > 100);
  if (hasEar) assert(ears > 100);
  mailers++;
}
// Full-cover and original must have different cuts AND scores. Every edited cutting
// path must join the next one exactly, without relying on outline gap correction.
for (const slian of [2, 3])
  for (let dir = 0; dir < (slian === 2 ? 4 : 2); dir++)
    for (const tssl of [0, 1])
      for (const tsys of [0, 1])
        for (const size of [
          {},
          { hzcd2: 160, hzkd2: 75, zzhd2: 1.5 },
          { hzcd2: 105, hzkd2: 45, tsgdzd: 1, tsgd: 9 },
        ]) {
          const p = { slian, kdhxin: dir, sthxin: dir, tssl, tsys, ...size },
            m = B.sketch(p),
            old = B.sketch({ ...p, bottomCut: 1 });
          assert(m.covered && !old.covered && B.svg(m) !== B.svg(old));
          assert.equal(B.outline(m).rings.length, B.outline(old).rings.length);
          const y = m.ys[1],
            cuts = m.list.filter(
              (q) => q.type === 'cut' && B.bounds([q])[1] >= y - 0.001 && B.bounds([q])[3] > y + 0.3,
            );
          assert.equal(cuts.length, 4);
          const scores = (model) =>
            model.list.filter((q) => q.type === 'crease' && q.ps.every((p) => near(p[0][1], y)));
          assert.equal(scores(old).length, 1);
          const creases = scores(m);
          assert(creases.length >= 2);
          for (const [i, q] of cuts.entries()) {
            const uv = q.ps.map((a) => a[0]);
            assert(
              near(uv[0][0], m.xs[i]) &&
                near(uv.at(-1)[0], Math.min(m.w, m.xs[i + 1])) &&
                near(uv[0][1], y) &&
                near(uv.at(-1)[1], y),
            );
            for (let j = 1; j < uv.length; j++) {
              const [x1, y1] = uv[j - 1],
                [x2, y2] = uv[j];
              assert(Math.hypot(x2 - x1, y2 - y1) > 0.001, 'duplicate anchor');
              if (near(y1, y) && near(y2, y))
                for (const crease of creases) {
                  const [l, , r] = B.bounds([crease]);
                  assert(Math.min(r, x2) - Math.max(l, x1) < 0.001, 'overlapping cut and score');
                }
            }
          }
          for (const t of [0, 0.38, 0.545, 0.67, 0.82, 0.885, 0.925, 0.95, 0.975, 1]) {
            const fs = B.pieces(m, t);
            assert(fs.every((f) => f.poly.flat().every(Number.isFinite)));
            const get = (n) => fs.find((f) => f.name === n);
            if (t >= 0.925) {
              const heel = get('扣底凸片');
              for (const wing of fs.filter((f) => f.name === '扣底侧翼'))
                assert(
                  wing.poly.every((q) => plane(q, heel) < -0.01),
                  'wing pierced heel on rebound',
                );
            }
            frames++;
          }
          bottoms++;
        }
// At the actual notch, not just at the tip, the returning tongue must stay on
// the inside of the receiver. This catches transient clipping around 96%.
for (const kdhxin of [0, 1])
  for (const zzhd2 of [0.2, 0.5, 1.5, 2])
    for (const hzkd2 of [45, 60, 90]) {
      const m = B.sketch({ slian: 2, kdhxin, zzhd2, hzkd2 });
      let entered = false;
      for (let i = 820; i <= 1000; i++) {
        const fs = B.pieces(m, i / 1000),
          get = (n) => fs.find((f) => f.name === n);
        const tongue = get('扣底凸舌'),
          receiver = get('扣底凹片');
        const lip = world(receiver, receiver.rect[0], m.ys[1] + hzkd2 / 2);
        const root = world(tongue, tongue.rect[0], tongue.rect[1]),
          tip = world(tongue, tongue.rect[0], m.h);
        const fraction = (lip[2] - root[2]) / (tip[2] - root[2]);
        if (fraction >= 0 && fraction <= 1) {
          const y = root[1] + fraction * (tip[1] - root[1]);
          assert(
            y < lip[1],
            `tongue clipped receiver at ${i}, thickness ${zzhd2}, width ${hzkd2}, overlap ${y - lip[1]}`,
          );
          entered = true;
        } else assert(!entered, 'tongue slipped back out');
        frames++;
      }
      assert(entered, 'bottom never locked');
    }
console.log('Motion:', locks, 'locks,', mailers, 'mailers,', bottoms, 'bottoms,', frames, 'sampled poses');
