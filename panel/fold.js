// Hinge hierarchy in millimetres. Each piece retains its own original UV coordinates.
(function (B) {
  'use strict';
  const pi = Math.PI,
    Q = pi / 2,
    X = [1, 0, 0],
    Y = [0, 1, 0],
    Z = [0, 0, 1];
  const mul = (a, k) => a.map((v) => v * k),
    add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    sub = (a, b) => add(a, b, -1);
  const blend = (a, b, t) => add(mul(a, Math.cos(t)), b, Math.sin(t));
  const ease = (x, l, r) => {
    const a = Math.max(0, Math.min(1, (x - l) / (r - l)));
    return a * a * (3 - 2 * a);
  };
  const pos = (f, x, y) => add(add(f.o, f.u, x), f.v, y);
  const flat = { o: [0, 0, 0], u: X, v: Y, n: Z };
  function hinge(f, axis, at, a) {
    const h = { ...f };
    h[axis] = blend(f[axis], f.n, a);
    h.n = blend(f.n, f[axis], -a);
    h.o = add(f.o, sub(f[axis], h[axis]), at);
    return h;
  }
  function pieces(m, t) {
    const { p, xs, ys, w, h } = m,
      parts = [],
      type = p.slian;
    function put(f, l, y, r, b, name) {
      l = Math.max(0, l);
      y = Math.max(0, y);
      r = Math.min(w, r);
      b = Math.min(h, b);
      if (r - l < 1e-5 || b - y < 1e-5) return;
      const poly = [
        [l, y],
        [r, y],
        [r, b],
        [l, b],
      ].map((q) => pos(f, ...q));
      const piece = { ...f, poly, rect: [l, y, r - l, b - y], name };
      parts.push(piece);
      return piece;
    }
    if (type === 0) {
      // Roll-end mailer: base, return walls, side ears, spine and lid are separate rigid strips.
      const [left, right] = xs,
        [a, b, c, d] = ys,
        H = m.dims[2];
      const base = hinge(flat, 'v', c, -Q * ease(t, 0.02, 0.72)),
        front = hinge(base, 'v', d, -Q * ease(t, 0.1, 0.48));
      const rear = hinge(base, 'v', c, Q * ease(t, 0.06, 0.44)),
        lid = hinge(rear, 'v', b, Q * ease(t, 0.6, 1)),
        lip = hinge(lid, 'v', a, Q * ease(t, 0.48, 0.88));
      for (const [id, f, y, end, gap] of [
        ['底面', base, c, d, 0],
        ['前壁', front, d, h, p.bjhd],
        ['背脊', rear, b, c, p.zzhd1],
        ['盒盖', lid, a, b, p.bjhd],
        ['插舌', lip, 0, a, p.zzhd1],
      ]) {
        let l = left + gap,
          r = right - gap;
        put(f, l, y, r, end, id);
        for (const dir of [-1, 1]) {
          const x = dir === -1 ? l : r,
            wall = hinge(
              f,
              'u',
              x,
              -dir * Q * ease(t, id === '底面' ? 0.18 : 0.06, id === '底面' ? 0.54 : 0.46),
            );
          const segment = (obj, s1, s2) =>
            put(obj, x + (dir > 0 ? s1 : -s2), y, x + (dir > 0 ? s2 : -s1), end, id + '侧翼');
          if (id === '底面') {
            const lip = hinge(wall, 'u', x + dir * H, -dir * Q * ease(t, 0.39, 0.65)),
              inner = hinge(lip, 'u', x + dir * (H + p.bjhd), -dir * Q * ease(t, 0.48, 0.76));
            segment(wall, 0, H);
            segment(lip, H, H + p.bjhd);
            segment(inner, H + p.bjhd, w);
          } else segment(wall, 0, w);
        }
      }
      return parts;
    }
    const [yt, yb] = ys,
      depth = m.dims[1],
      manual = m.catchSide !== undefined,
      count = type === 5 && p.zxhxin % 2 === 1 ? 2 : 4,
      paper = Math.max(0.12, Math.min(depth * 0.08, type === 5 ? p.zzhd1 : p.zzhd2)),
      tube = ease(t, 0, manual ? 0.38 : 0.5),
      sideFold = Q * tube;
    let f = flat;
    // The seam belongs behind the final side panel, not 0.8% short of a right angle.
    const glue = hinge(flat, 'u', xs[0], sideFold + 0.022 * tube);
    glue.o = add(glue.o, X, paper * tube);
    put(glue, 0, yt, xs[0], yb, '粘口');
    for (let i = 0; i < count; i++) {
      const l = xs[i],
        r = i === count - 1 ? w : xs[i + 1];
      if (i) f = hinge(f, 'u', l, -sideFold);
      if (i === 3 && xs[4] > w && xs[4] - w <= paper * 2 + 0.01) {
        // Resolve the die's caliper allowance at the glued corner without altering the UV crop.
        const u = mul(f.u, 1 + (tube * (xs[4] - w)) / (w - l));
        f = { ...f, o: add(f.o, sub(f.u, u), l), u };
      }
      const lids = m.lids.filter((q) => q.side === i),
        locks = m.lids.filter((q) => q.mate === i && q.lock);
      const edge = (sign) => lids.find((q) => q.sign === sign)?.root ?? (sign < 0 ? yt : yb);
      const wall = put(f, l, edge(-1), r, edge(1), ['正面', '右侧', '背面', '左侧'][i]);
      if (wall && locks.length)
        wall.exclude = locks.map(({ sign, lock: { l, r, anchor } }) => [
          l,
          sign < 0 ? 0 : anchor,
          r - l,
          sign < 0 ? anchor : h - anchor,
        ]);
      for (const sign of [-1, 1]) {
        const top = sign < 0,
          major = i % 2 === 0,
          base = edge(sign),
          limit = top ? 0 : h,
          lid = lids.find((q) => q.sign === sign),
          mate = locks.find((q) => q.sign === sign);
        const strip = (frame, a, b, name, x = l, right = r) =>
          put(frame, x, Math.min(a, b), right, Math.max(a, b), name);
        const bend = (frame, at, angle) => hinge(frame, 'v', at, -sign * angle);
        if (!top && manual) {
          // A 1-2-3 lock bottom. Cup both main panels past horizontal to open a throat,
          // feed only the protruding tip through, then relax with the tip INSIDE the receiver.
          const reach = depth / 2,
            joint = base + reach,
            press = ease(t, 0.82, 0.925) * (1 - ease(t, 0.925, 1)),
            set = Math.min(0.085, (paper * 1.6) / reach);
          if (i === m.catchSide) {
            const a = (Q + set) * ease(t, 0.38, 0.545) + 0.285 * press;
            strip(bend(f, base, a), base, h, '扣底凹片');
          } else if (!major) {
            const a = (Q + set * 0.52) * ease(t, 0.545, 0.67) + 0.165 * press;
            strip(bend(f, base, a), base, h, '扣底侧翼');
          } else {
            // Hold the leading edge just outside the notch until the joint press begins.
            const hold = Math.asin(Math.min(0.86, Math.max(0.1, (h - joint + paper * 0.5) / reach)));
            const a =
              (Q - hold) * ease(t, 0.67, 0.82) + (hold + set) * ease(t, 0.82, 0.925) + 0.266 * press;
            const heel = bend(f, base, a);
            strip(heel, base, Math.min(h, joint), '扣底凸片');
            if (h > joint) {
              const guide = ease(t, 0.695, 0.813),
                release = ease(t, 0.899, 0.986);
              // Keep the tip almost vertical while it enters. At rest it lies above the notch.
              const curl = guide * ((pi - a) * (1 - release) + (0.08 + set) * release);
              strip(bend(heel, joint, curl), joint, h, '扣底凸舌');
            }
          }
          continue;
        }
        if (mate) {
          // The U cut extends into the wall: detach that region from the wall's render mask.
          const { l: x, r: x2, rim, anchor, slot } = mate.lock;
          const open = ease(t, 0.48, 0.68) * (1 - ease(t, 0.89, 0.99)),
            pull = -0.68 * open;
          const carrier = bend(f, anchor, pull);
          strip(carrier, anchor, rim, '锁扣根部', x, x2);
          // Target a point within the real aperture, using the strip length and the opening depth.
          const [, y0, , y1] = B.bounds([slot]),
            room = Math.max(0.1, sign * ((top ? y0 : y1) - mate.end));
          const approach =
            Math.abs(anchor - rim) * Math.sin(-pull) +
            Math.max(paper, depth - Math.abs(mate.end - mate.root));
          const offset = sign * (rim - mate.root) - Math.abs(anchor - rim) * (1 - Math.cos(pull));
          const targetDepth = Math.min(
            room * 0.8,
            Math.max(
              Math.min(room * 0.55, paper * 1.4),
              -offset * (1 - approach / Math.abs(anchor - rim)) + 0.25,
            ),
          );
          const tilt = Math.atan2(offset + targetDepth, approach);
          const target = Q + Math.max(-0.42, Math.min(0.54, tilt));
          const turn = (target - pull) * ease(t, 0.71, 0.9);
          strip(bend(carrier, rim, turn), rim, limit, '插锁舌', x, x2);
          continue;
        }
        if (lid) {
          const { end, lock } = lid,
            close = ease(t, 0.65, lock ? 0.9 : 0.995),
            angle = Q * close;
          const cap = bend(f, base, angle);
          // Use the die's actual second crease. Leave a small inside clearance even for zero caliper.
          const span = Math.abs(end - base),
            inset = Math.max(0, span - depth + paper);
          if (inset > 1e-5 && span > inset) {
            const v = mul(cap.v, 1 - (close * inset) / span);
            cap.o = add(cap.o, sub(cap.v, v), base);
            cap.v = v;
          }
          strip(cap, base, end, top ? '顶盖' : '底盖');
          // Lead with an inward-curled tongue, not a rigid 90° flap sweeping outside the rear wall.
          const lead = ease(t, 0.5, 0.74),
            curl = (Q + Math.min(0.56, (Q - angle) * 1.4)) * lead;
          const unitV = blend(f.v, f.n, -sign * angle);
          const tab = bend({ ...cap, v: unitV, o: add(cap.o, sub(cap.v, unitV), end) }, end, curl);
          strip(tab, end, limit, '盖舌');
          continue;
        }
        const other = m.lids.find((q) => q.mate === i && q.sign === sign);
        if (
          other &&
          (type === 1 || type === 2 || type === 4) &&
          !(top && ((type === 1 && [3, 4, 5, 6].includes(p.hegk)) || (type === 2 && p.hegk3 >= 3)))
        )
          continue;
        let dep = Math.abs(limit - base),
          second = 0,
          angle = major ? Q * ease(t, 0.68, 1) : (Q + 0.024) * ease(t, 0.45, 0.69);
        if (major) {
          if (type === 3 && top && p.stkxin === 2 && i === 0) {
            angle = (Q + 0.025) * ease(t, 0.51, 0.72);
          } else if (type === 3 && top && [0, 7, 8].includes(p.stkxin)) {
            dep = depth / 2;
            second = -Q * ease(t, 0.58, 0.98);
          } else if (dep > depth + 0.1 && type !== 5) {
            dep = depth;
            second = Q * ease(t, 0.56, 0.94);
          }
          if (!top && type !== 1 && type !== 5 && i === 0) angle = Q * ease(t, 0.54, 0.88);
        }
        const end = base + sign * dep,
          cap = bend(f, base, angle);
        strip(cap, base, end, top ? '顶盖' : '底盖');
        if (second || dep < Math.abs(limit - base)) strip(bend(cap, end, second), end, limit, '盖舌');
      }
    }
    return parts;
  }
  function stage(m, t) {
    if (m.catchSide === undefined) return '';
    return t === 0
      ? '展开'
      : t < 0.38
        ? '围合盒身'
        : t < 0.545
          ? '先折凹片'
          : t < 0.67
            ? '合拢两翼'
            : t < 0.82
              ? '折入凸片'
              : t < 0.925
                ? '下压穿舌'
                : t < 1
                  ? '松开回弹'
                  : '扣底已合拢';
  }
  // Split only polygons crossing a plane. Painter sorting by the face centre alone fails on partially folded lids.
  function ordered(polys, cam, depth = 0) {
    if (polys.length < 2 || depth > 35) return polys;
    const pivot = polys[0],
      n = pivot.n,
      back = [],
      same = [pivot],
      front = [];
    for (const poly of polys.slice(1)) {
      const ds = poly.poly.map((q) => dot(n, sub(q, pivot.o))),
        lo = Math.min(...ds),
        hi = Math.max(...ds),
        eps = 1e-5;
      if (lo >= -eps && hi <= eps) same.push(poly);
      else if (lo >= -eps) front.push(poly);
      else if (hi <= eps) back.push(poly);
      else {
        const sides = [[], []];
        poly.poly.forEach((q, i) => {
          const j = (i + 1) % ds.length;
          if (ds[i] < eps) sides[0].push(q);
          if (ds[i] > -eps) sides[1].push(q);
          if (ds[i] * ds[j] < 0 && Math.min(Math.abs(ds[i]), Math.abs(ds[j])) > eps) {
            const x = add(q, sub(poly.poly[j], q), ds[i] / (ds[i] - ds[j]));
            sides.forEach((side) => side.push(x));
          }
        });
        if (sides[0].length > 2) back.push({ ...poly, poly: sides[0] });
        if (sides[1].length > 2) front.push({ ...poly, poly: sides[1] });
      }
    }
    const facing = dot(n, cam) > 0;
    return [
      ...ordered(facing ? back : front, cam, depth + 1),
      ...same,
      ...ordered(facing ? front : back, cam, depth + 1),
    ];
  }
  function folded(c, m, atlas, W, H, view, t, zoom = 1, mark = null) {
    const faces = pieces(m, t),
      turn = ease(t, 0, 0.53),
      yaw = view.yaw + 0.57 * turn,
      el = view.pitch + 0.4 * turn;
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)],
      normal = [Math.sin(yaw), 0, Math.cos(yaw)],
      down = blend(Y, normal, el),
      cam = blend(normal, Y, -el);
    const proj = (p) => [dot(p, right), dot(p, down)];
    // Fit using material coordinates rather than invisible corners of rectangular stock.
    const limits = [Infinity, Infinity, -Infinity, -Infinity];
    for (const face of faces) {
      const [l, y, w, h] = face.rect;
      let used = false;
      function hit(x, v) {
        const [a, b] = proj(pos(face, x, v));
        limits[0] = Math.min(limits[0], a);
        limits[1] = Math.min(limits[1], b);
        limits[2] = Math.max(limits[2], a);
        limits[3] = Math.max(limits[3], b);
        used = true;
      }
      for (const pt of m.outline.rings[0])
        if (pt[0] >= l - 0.01 && pt[0] <= l + w + 0.01 && pt[1] >= y - 0.01 && pt[1] <= y + h + 0.01)
          hit(...pt);
      if (['正面', '右侧', '左侧', '背面', '底面', '盒盖', '背脊'].includes(face.name)) {
        hit(l, y);
        hit(l + w, y);
        hit(l, y + h);
        hit(l + w, y + h);
      }
      if (!used && face.name === '粘口') hit(l, y + h / 2);
    }
    // A crease tangent can touch an empty crop at a single point. At closure, fit the solid, not those points.
    const simple = m.p.slian === 1 || m.p.slian === 2 || m.p.slian === 4 || m.p.slian === 5;
    if (simple && t > 0.75) {
      const corners = faces
        .filter((f) => ['正面', '右侧', '背面', '左侧'].includes(f.name))
        .flatMap((f) => f.poly.map(proj));
      const blend = ease(t, 0.75, 1);
      const body = [
        Math.min(...corners.map((q) => q[0])),
        Math.min(...corners.map((q) => q[1])),
        Math.max(...corners.map((q) => q[0])),
        Math.max(...corners.map((q) => q[1])),
      ];
      for (let i = 0; i < 4; i++) limits[i] += (body[i] - limits[i]) * blend;
    }
    const [a, b, d, e] = limits;
    const s = zoom * Math.min((W * 0.78) / (d - a || 1), (H * 0.76) / (e - b || 1)),
      cx = W / 2 - ((a + d) * s) / 2,
      cy = H * 0.48 - ((b + e) * s) / 2;
    const toScreen = (q) => {
      const [x, y] = proj(q);
      return [cx + x * s, cy + y * s];
    };
    if (t > 0.15) {
      c.save();
      c.translate(W * 0.51, cy + e * s - (e - b) * s * 0.042);
      c.scale(Math.max(8, (d - a) * s * 0.61), Math.max(4, (e - b) * s * 0.066));
      const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, `rgba(29,35,45,${0.21 * turn})`);
      shade.addColorStop(1, 'rgba(29,35,45,0)');
      c.fillStyle = shade;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    for (const f of ordered(faces, cam)) {
      const front = dot(f.n, cam),
        u = proj(f.u),
        v = proj(f.v),
        o = toScreen(f.o);
      if (Math.abs(front) < 0.0001) continue;
      c.save();
      c.beginPath();
      f.poly.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...toScreen(q)));
      c.closePath();
      c.clip();
      c.transform(u[0] * s, u[1] * s, v[0] * s, v[1] * s, ...o);
      c.clip(m.clip, 'evenodd');
      if (f.exclude) {
        c.beginPath();
        c.rect(-1, -1, m.w + 2, m.h + 2);
        for (const rect of f.exclude) c.rect(...rect);
        c.clip('evenodd');
      }
      const [x, y, w, h] = f.rect;
      if (front < 0) {
        c.fillStyle = '#e9e5d9';
        c.fillRect(x - 0.2, y - 0.2, w + 0.4, h + 0.4);
      } else c.drawImage(atlas, 0, 0, m.w, m.h);
      const sun = dot(f.n, add(add(mul(right, -0.56), down, -0.7), cam, 0.44)) * (front > 0 ? 1 : -1);
      const dark = Math.min(0.35, Math.max(0.012, 0.165 - 0.19 * sun)) * (0.18 + 0.82 * turn);
      c.fillStyle = `rgba(23,26,36,${dark})`;
      c.fillRect(x - 0.25, y - 0.25, w + 0.5, h + 0.5);
      c.lineWidth = 0.86 / s;
      c.strokeStyle = 'rgba(53,40,26,.20)';
      c.strokeRect(x, y, w, h);
      c.stroke(m.clip);
      if (mark) B.highlight(c, m, mark, s);
      c.restore();
    }
    // Dashed through-view for hidden flaps. Clip each UV mark to its own moving face.
    if (mark?.used && mark.xray && t > 0.18)
      for (const f of faces) {
        const u = proj(f.u),
          v = proj(f.v);
        if (Math.abs(dot(f.n, cam)) < 0.01) continue;
        c.save();
        c.transform(u[0] * s, u[1] * s, v[0] * s, v[1] * s, ...toScreen(f.o));
        c.beginPath();
        c.rect(...f.rect);
        if (f.exclude)
          for (const [x, y, w, h] of f.exclude) {
            const y0 = Math.max(f.rect[1], y),
              y1 = Math.min(f.rect[1] + f.rect[3], y + h);
            if (y1 > y0) c.rect(x, y0, w, y1 - y0);
          }
        c.clip('evenodd');
        if (!mark.pins.length) c.clip(m.clip, 'evenodd');
        B.highlight(c, m, mark, s, true);
        c.restore();
      }
    if (mark?.pins.length) {
      for (const [x, y] of mark.pins) {
        const owner = faces.find(({ rect: [l, b, w, h] }) => x >= l && x <= l + w && y >= b && y <= b + h);
        if (!owner) continue;
        const [px, py] = toScreen(pos(owner, x, y));
        c.save();
        c.beginPath();
        c.arc(px, py, 6, 0, pi * 2);
        c.strokeStyle = 'white';
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = '#3746eb';
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    }
  }
  Object.assign(B, { pieces, folded, stage });
})(globalThis.Box31);
