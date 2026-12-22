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
                tip = world(
                  tongue,
                  (lock.l + lock.r) / 2,
                  lock.rim + sign * Math.min(m.p.csgd, tongue.rect[3]),
                );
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
// Golden SHA-256 of all 72 V3.1 SVGs from the original-die path at e3648b3.
// This covers every control point, cut, score and orientation before folding.
const original = require('node:crypto').createHash('sha256');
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
            m = B.sketch(p);
          original.update(B.svg(m));
          const base = m.ys[1],
            D = m.dims[1];
          const bottomScores = m.list.filter(
            (q) => q.type === 'crease' && q.ps.every((p) => near(p[0][1], base)),
          );
          assert.equal(bottomScores.length, 1, 'original uninterrupted bottom score');
          for (let tick = 545; tick <= 1000; tick += 5) {
            const fs = B.pieces(m, tick / 1000),
              get = (n) => fs.find((f) => f.name === n);
            const receiver = get('扣底凹片'),
              heel = get('扣底凸片');
            const wings = fs.filter((f) => f.name === '扣底侧翼');
            assert(wings.length >= 2);
            for (const wing of wings) {
              const [l, y, w, h] = wing.rect;
              // Check both sides of the moving shoulder and the root, not just the tip.
              for (const u of [0.01, 0.3, 0.7, 0.99])
                for (const v of [0, 0.4, 1]) {
                  const q = world(wing, l + w * u, y + h * v);
                  const depth = m.catchSide === 0 ? -q[2] : D + q[2];
                  assert(plane(q, receiver) > -1e-6, `wing through receiver ${tick} ${dir} ${depth}`);
                  if (tick >= 670 && depth >= D / 2)
                    assert(plane(q, heel) < 1e-6, `wing through heel ${tick} ${dir} ${depth}`);
                }
            }
            for (const wing of wings) {
              const next = wings.find((q) => near(q.rect[0], wing.rect[0] + wing.rect[2]));
              if (!next) continue;
              for (const y of [base, m.h])
                assert(
                  world(wing, next.rect[0], y).every((v, i) => near(v, world(next, next.rect[0], y)[i])),
                  'wing patches separated',
                );
            }
            frames++;
          }
          bottoms++;
        }
assert.equal(original.digest('hex'), 'cef1b7304645d253a6b812d5b137958c7ed4023be45d3eca55e4d4860a5ef7cf');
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
        } else assert(!entered, `tongue slipped back out ${i}, ${zzhd2}, ${hzkd2}`);
        frames++;
      }
      assert(entered, 'bottom never locked');
    }
console.log('Motion:', locks, 'locks,', mailers, 'mailers,', bottoms, 'bottoms,', frames, 'sampled poses');

// Observe the projection independently from the physical contact checks. A turn
// must not re-fit the model; one millimetre parallel to either screen axis must
// have equal length even in a narrow or fractional-size canvas.
let views = 0;
for (const slian of [0, 1, 2, 3, 4, 5]) {
  const m = B.sketch({ slian });
  for (const t of [0, 0.5, 0.67, 0.9, 1])
    for (const [width, height] of [
      [320, 601.25],
      [730.5, 406],
    ]) {
      const base = B.camera(m, width, height, { yaw: 0, pitch: 0 }, t);
      assert(base.points.length > 0 && Number.isFinite(base.s) && base.s > 0);
      for (const zoom of [0.25, 1, 4])
        for (const [yaw, pitch] of [
          [0, 0],
          [1.34, -1.93],
          [-2.7, 0.03],
          [3, 1.17],
        ]) {
          const view = { yaw, pitch, x: 43, y: -17 };
          const f = B.camera(m, width, height, view, t, zoom);
          assert.deepEqual(f.center, base.center);
          assert(near(f.s, base.s * zoom));
          const [cx, cy] = f.toScreen(f.center);
          assert(near(cx, width / 2 + view.x) && near(cy, height / 2 + view.y), 'camera pivot drift');
          for (const [axis, dx, dy] of [
            [f.right, f.s, 0],
            [f.down, 0, f.s],
            [f.cam, 0, 0],
          ]) {
            const [x, y] = f.toScreen(axis.map((v, i) => v + f.center[i]));
            assert(near(x - cx, dx) && near(y - cy, dy), 'non-uniform scale at orbit centre');
          }
          views++;
        }
    }
}
console.log('Camera:', views, 'projections, fixed pivot and uniform scale');

// The reported 120 x 60 x 160 carton used to project the front's height at
// just cos(1.08) = 47.1% of its scale. Test the actual face edges, not only
// orthonormal camera axes (which also passed for the old, very steep preset).
let measured = 0;
for (const [hzcd2, hzkd2, hzgd2] of [
  [120, 60, 160],
  [220, 65, 90],
  [65, 40, 248],
]) {
  const m = B.sketch({ slian: 2, hzcd2, hzkd2, hzgd2 });
  for (const t of [0, 0.15, 0.38, 0.545, 0.67, 0.82, 0.925, 1])
    for (const zoom of [0.4, 1, 4]) {
      const sizes = [];
      for (const preset of ['iso', 'under', 'front', 'back']) {
        const f = B.camera(m, 862, 930, { ...B.preset(preset), x: 19, y: -23 }, t, zoom);
        const front = f.faces.find((q) => q.name === '正面');
        // Remove only the independently computed perspective divide to compare
        // foreshortening. Near and far edges are NOT equal in screen pixels.
        const [a, b, c] = front.poly.map((point) => {
          const [x, y] = f.toScreen(point),
            depth = point.reduce((n, v, i) => n + (v - f.center[i]) * f.cam[i], 0);
          const w = 1 - depth / f.distance;
          assert(Number.isFinite(f.distance) && w > 0);
          return [(x - f.cx) * w, (y - f.cy) * w];
        });
        const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        const w = length(a, b) / front.rect[2],
          h = length(b, c) / front.rect[3];
        assert(near(w, h), `${preset} changed proportions at ${t}: ${w} vs ${h}`);
        assert(h > f.s * 0.86, 'excessive foreshortening');
        if (preset === 'under') assert(near(f.cam[1], 0.5));
        if (preset === 'iso') assert(near(f.cam[1], -0.5));
        sizes.push([w, h]);
        measured++;
      }
      assert(near(sizes[0][0], sizes[1][0]) && near(sizes[0][1], sizes[1][1]));
    }
}
console.log('Product views:', measured, 'measurements of projected face proportions');

// Regression: opening a flap used to re-fit the camera, zooming and translating
// the stationary front. Check actual projected corners and not just view state.
let stable = 0;
for (const slian of [0, 1, 2, 3, 4, 5]) {
  const m = B.sketch({ slian });
  m.outline = B.outline(m);
  for (const preset of ['product', 'under']) {
    const v = { ...B.preset(preset), x: 23, y: -14 },
      W = 613.4,
      H = 452;
    const first = B.camera(m, W, H, v, 1);
    const fit = { ...v, ...B.fitFrame(m, W, H, v) };
    const front = (f) => f.faces.find((piece) => piece.name === '正面')?.poly.map(f.toScreen);
    const ref = front(first);
    const portrait = B.camera(m, H, W, v, 1);
    assert.equal(first.distance, portrait.distance, 'resizing changed the camera distance');
    assert.equal(first.s, portrait.s, 'rotating viewport stretched the model');
    {
      assert(near(first.distance * first.s, H / (2 * Math.tan((35 * Math.PI) / 360))), '35 degree gate');
      const at = (z) => first.center.map((x, i) => x + first.cam[i] * z + first.right[i] * 10);
      assert(first.toScreen(at(5))[0] > first.toScreen(at(-5))[0], 'missing perspective divide');
      let previous=Infinity;
      for(const lens of [70,100,135,200]){
        const long=B.camera(m,W,H,{...v,lens},1);
        const crop=B.camera(m,W,H,{...v,lens},1,3);
        const spread=long.toScreen(at(5))[0]-long.toScreen(at(-5))[0];
        assert(spread>0 && spread<previous,'longer lens should reduce perspective');
        assert(near(long.s,first.s) && near(long.focal,H*lens/24));
        assert.equal(crop.distance,long.distance);
        assert(near(crop.toScreen(at(5))[0]-crop.toScreen(at(-5))[0],3*spread));
        previous=spread;
      }
    }
    for (let i = 0; i <= 64; i++) {
      const t = i / 64,
        f = B.camera(m, W, H, v, t);
      assert.deepEqual(f.center, first.center);
      assert.equal(f.s, first.s);
      assert.equal(f.distance, first.distance);
      if (slian !== 0) assert.deepEqual(front(f), ref, 'stationary face drift');
      const full = B.camera(m, W, H, fit, t, fit.z);
      for (const p of full.points) {
        const [x, y] = full.toScreen(p);
        assert(x > 0 && x < W && y > 0 && y < H, `full frame clipped: ${slian}, ${t}`);
      }
      const orbit = { ...v, yaw: 2 * Math.PI * t, pitch: (Math.sin(t * 4 * Math.PI) * Math.PI) / 2 };
      const turn = B.camera(m, W, H, orbit, t),
        zoom = B.camera(m, W, H, orbit, t, 2);
      assert.equal(turn.s, first.s);
      assert.equal(turn.distance, first.distance);
      assert.deepEqual(turn.toScreen(turn.center), first.toScreen(first.center));
      for (const face of turn.faces)
        for (const p of face.poly) {
          const a = turn.toScreen(p),
            b = zoom.toScreen(p);
          assert(turn.project(p)[2] > 0, 'paper behind eye');
          assert(
            near(b[0] - turn.cx, 2 * (a[0] - turn.cx)) && near(b[1] - turn.cy, 2 * (a[1] - turn.cy)),
            'zoom stretched',
          );
        }
      stable++;
    }
  }
}
console.log('Fixed-body orbit, playback, zoom and full-sweep framing:', stable, 'poses');

// Orbit and pan change screen coordinates but cannot move the world light.
for (const t of [0.38,0.86,1]) {
  const m=B.sketch({slian:1,hegk:5,hzkc:1});
  const lamp={lamp:37,elevation:46,objectYaw:.52,objectPitch:-.18,position:[20,7,-12]};
  const at=(params)=>B.camera(m,620,770,{...B.preset('product'),...lamp,...params},t);
  const first=at({}), turned=at({yaw:-1.61,pitch:.18,panX:84,panY:-42});
  assert.deepEqual(first.light,turned.light);
  assert.notDeepEqual(first.half,turned.half);
  for (const face of first.faces) assert.equal(first.shade(face,1),turned.shade(face,1));
  for (const q of first.points) assert.deepEqual(first.cast(q),turned.cast(q));
  const base=at({objectPitch:0,objectYaw:0,lamp:0});
  const spun=at({objectPitch:0,objectYaw:0,lamp:180});
  const high=at({objectPitch:0,objectYaw:0,lamp:0,elevation:80});
  for (const q of base.points) {
    const a=base.cast(q), b=spun.cast(q), c=high.cast(q);
    assert(near(a[1]-base.center[1]+lamp.position[1],base.ground));
    assert(near(a[0]-q[0],q[0]-b[0]) && near(a[2]-q[2],q[2]-b[2]));
    assert(Math.abs(c[0]-q[0])<=Math.abs(a[0]-q[0])+1e-6);
  }
}
console.log('World-space lighting, directional projection and elevation OK');
