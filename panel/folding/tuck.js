(function (B) {
  'use strict';
  const { pi, Q, X, mul, add, sub, blend, ease, springAngle, flexCarrier, flat, hinge, spanFrame } = B.folding;
  function foldTuck(m, t, parts, put) {
    const { p, xs, ys, w, h } = m;
    const type = p.slian;
    const [yt, yb] = ys,
      depth = m.dims[1],
      manual = m.catchSide !== undefined,
      count = type === 5 && p.zxhxin % 2 === 1 ? 2 : 4,
      paper = Math.max(0.12, Math.min(depth * 0.08, type === 5 ? p.zzhd1 : p.zzhd2)),
      tube = ease(t, 0, manual ? 0.38 : 0.5),
      sideFold = Q * tube;
    let f = flat;
    // The bonded seam lies parallel to the final side wall. Keep its plane
    // inside the half-caliper relief at the edge of the opposite bottom flap.
    const glue = hinge(flat, 'u', xs[0], sideFold);
    glue.o = add(glue.o, X, 0.32 * paper * tube);
    put(glue, 0, yt, xs[0], yb, '粘口');
    for (let i = 0; i < count; i++) {
      const l = xs[i],
        r = i === count - 1 ? w : xs[i + 1];
      if (i) f = hinge(f, 'u', l, -sideFold);
      const unscaled = f;
      if (i === 3 && xs[4] > w && xs[4] - w <= paper * 2 + 0.01) {
        // Resolve the die's caliper allowance at the glued corner without altering the UV crop.
        const u = mul(f.u, 1 + (tube * (xs[4] - w)) / (w - l));
        f = { ...f, o: add(f.o, sub(f.u, u), l), u };
      }
      const lids = m.lids.filter((q) => q.side === i),
        locks = m.lids.filter((q) => q.mate === i).flatMap((q) =>
          q.catches ? q.catches.map((lock) => ({ ...q, lock })) : q.lock ? [q] : []);
      const edge = (sign) =>
        lids.find((q) => q.sign === sign)?.root ??
        m.lids.find((q) => q.sign === sign && q.mate === i)?.header?.foot ??
        m.lids.find((q) => q.sign === sign)?.dust[i] ??
        (sign < 0 ? yt : yb);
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
        const other = m.lids.find((q) => q.mate === i && q.sign === sign);
        if (other?.header) {
          // Fold before closing the tube. Wrap a caliper of material around the
          // crown so the holes register and the return sits inside the wall.
          const { crown, tail } = other.header;
          const a = Q * ease(t, 0.025, 0.32);
          const start = crown + paper / 2, end = crown - paper / 2;
          const bridge = bend(f, start, a), back = bend(bridge, end, a);
          strip(f, base, start, '吊卡正面');
          strip(bridge, start, end, '吊卡折边');
          strip(back, end, tail, '吊卡背面');
          strip(back, tail, limit, '吊卡粘片');
          continue;
        }
        if (!top && manual) {
          // The original wings cover the receiver and are covered by the heel.
          // Measure depth from the receiver wall, reversing for a mirrored die.
          const reach = depth / 2,
            joint = base + reach,
            press = ease(t, 0.82, 0.925) * (1 - ease(t, 0.925, 1)),
            set = Math.min(0.18, (2.1 * paper) / reach),
            tilt = 0.185 * press;
          if (i === m.catchSide) {
            const a = (Q + set) * ease(t, 0.38, 0.545) + tilt;
            strip(bend(f, base, a), base, h, '扣底凹片');
          } else if (!major) {
            // If both wings reach across the centre, seat the inner one first.
            const overlap = 2 * (h - base) > m.dims[0],
              first = i === 1;
            const closed = overlap
              ? ease(t, first ? 0.545 : 0.608, first ? 0.608 : 0.67)
              : ease(t, 0.545, 0.67);
            const wing = bend(f, base, Q * closed),
              middle = l + reach;
            if (closed === 0 || middle >= r - 0.01) {
              strip(wing, base, h, '扣底侧翼');
              continue;
            }
            // Press into a shallow V at the die's shoulder instead of tilting the
            // entire wing through the receiver. Both outer ends stay at the rim.
            // These two continuous UV patches are elastic relief, NOT a new crease.
            const seat = ease(closed, 0.55, 1),
              fromFront = m.catchSide === 0;
            const d0 = (i === 1) === fromFront ? 0 : depth;
            const dMid = d0 + ((depth - 2 * d0) * (middle - l)) / (r - l);
            const separation = paper * (overlap ? (first ? 1.28 : 0.68) : 0.92);
            const relief = reach * (1 - Math.cos(tilt)) + paper * 0.72;
            const lift = (reach - relief) * Math.tan(tilt) + separation;
            const offset = mul([0, -lift, (fromFront ? -1 : 1) * (reach + relief - dMid)], seat);
            for (const [x0, x1, anchor] of [
              [l, middle, l],
              [middle, r, r],
            ]) {
              const half = spanFrame(wing, anchor, add(wing.u, offset, 1 / (middle - anchor)));
              const piece = strip(half, base, h, '扣底侧翼', x0, x1);
              if (piece) piece.boundary = [l, base, r - l, h - base];
            }
          } else {
            const hold = Math.asin(Math.min(0.86, Math.max(0.1, (h - joint + paper * 0.5) / reach)));
            const a = (Q - hold) * ease(t, 0.67, 0.82) + hold * ease(t, 0.82, 0.925) + tilt;
            const heel = bend(f, base, a);
            strip(heel, base, Math.min(h, joint), '扣底凸片');
            if (h > joint) {
              // A short bend at the neck bridges the thickness of the stacked flaps.
              // The leading edge then lays flat *behind* the receiver, not through it.
              const guide = ease(t, 0.695, 0.813),
                release = ease(t, 0.899, 0.986);
              const neck = Math.min((h - joint) * 0.43, 2.65 * paper);
              // Aim the leading edge between the wing shoulders and the receiver
              // lip before pushing in. A vertical tip here pierces both wings.
              const lipInset = reach * (1 - Math.cos(set + tilt));
              const distance = reach * (Math.cos(a) + Math.sin(set + tilt));
              const lead =
                Math.atan2(
                  reach * (1 - Math.sin(a)) + 0.8 * lipInset,
                  Math.max(distance, neck + 0.1 * paper),
                ) *
                (1 - release);
              const curl = guide * (pi - a - lead);
              const knuckle = bend(heel, joint, curl);
              strip(knuckle, joint, joint + neck, '扣底舌根');
              const tip = bend(knuckle, joint + neck, release * (Q + 0.05 + tilt - a - curl));
              strip(tip, joint + neck, h, '扣底凸舌');
            }
          }
          continue;
        }
        if (other?.catches) {
          // Seat the slotted inner cover over the dust flaps before the
          // outer cover approaches. The cut-out stock moves with each catch.
          const seat = ease(t, 0.56, 0.69);
          const inner = bend(f, base, Q * seat);
          const face = strip(spanFrame(inner, (l+r)/2, mul(inner.u, 1 - paper * seat / (r-l))),
            base, limit, '保险内盖');
          face.exclude = other.catches.map(({ l, r, anchor }) => [l, 2 * base - anchor, r-l, anchor-base]);
        }
        function insertCatch(lock) {
          // Cross-section in receiver coordinates: +u is into the box, +v below the lid.
          // At the ready position the lock tip just reaches the aperture, not the wall.
          const { l: x, r: x2, rim, anchor, slot, safety } = lock,
            len = Math.abs(anchor - rim);
          const [slotLeft, y0, slotRight, y1] = B.bounds([slot]),
            room = Math.max(0.1, sign * ((top ? y0 : y1) - mate.end));
          const inset = Math.max(paper, depth - Math.abs(mate.end - mate.root));
          const depthAtRim = safety ? paper * 0.5 : sign * (mate.root - rim),
            targetY = Math.min(room * 0.77, Math.max(paper * 1.12, room * 0.54));
          const distance = (a) =>
            Math.hypot(inset + len * Math.sin(a), depthAtRim + len * (1 - Math.cos(a)) - targetY);
          let lo = 0,
            hi = Q;
          for (let j = 0; j < 24; j++) {
            const mid = (lo + hi) * 0.5;
            if (distance(mid) < len) lo = mid;
            else hi = mid;
          }
          // Keep both segments straight and out of the way until the lid is fully seated.
          const pull = -hi * ease(t, 0.48, 0.61) * (1 - ease(t, 0.91, 0.975));
          const release = ease(t, 0.975, 1);
          // A thick board's rim may sit below the trapezoid. Allow the
          // carrier to flex along the wall, keeping the hinge inside the slot.
          const seat = Math.min(room * 0.8, Math.max(room * 0.06, depthAtRim));
          const extension = (depthAtRim - seat) * ease(t, 0.955, 0.975);
          const { carrier, joint } = flexCarrier(bend(f, anchor, pull), anchor, rim, extension);
          const reach = len + extension;
          const travel = inset - reach * Math.sin(pull),
            drop = depthAtRim - extension + reach * (1 - Math.cos(pull));
          const guide = Math.min(room * 0.92, Math.max(targetY, drop * (1 - travel / len) + 0.14));
          const aim = springAngle(Math.atan2(travel, drop - guide), release);
          const entry = release ? drop - travel / Math.tan(aim) : guide;
          // The trapezoid narrows below its mouth. Account for the slight bow
          // across the locking tongue as it is fed through the actual opening.
          const width = x2 - x;
          let throat = slotRight - slotLeft - (safety ? room : 0);
          if (!safety && p.csk !== 0) {
            const [a, b, c, d] = slot.ps.map((q) => q[0]);
            const at = Math.max(0, Math.min(1, (mate.end + sign * entry - a[1]) / (b[1] - a[1])));
            throat = Math.abs(d[0] - a[0]) * (1 - at) + Math.abs(c[0] - b[0]) * at;
          }
          const bow = Math.min(safety ? 0.2 : 0.1, Math.max(0, 1 - (throat - 0.04) / width)) * ease(t, 0.86, 0.91);
          strip(carrier, anchor, rim, '锁扣根部', x, x2);
          const turn = (aim - pull) * ease(t, 0.82, 0.91);
          const lockTab = bend(joint, rim, turn);
          const tongue = spanFrame(lockTab, (x + x2) / 2, mul(lockTab.u, 1 - bow));
          // Once past the aperture, long tongues follow the underside of the
          // seated lid. Without the rollover, thicker board sends the tip back out.
          const rise = Math.cos(aim),
            clearance = Math.min(0.35 * paper, 0.45 * entry);
          // On short cartons the dust flaps reach under the slot. Once
          // through, guide a downward pointing tip along the inner lid.
          const run = t < 0.91 ? Infinity : rise > 1e-6 ? (drop - clearance) / rise :
            rise < -1e-6 ? travel / Math.sin(aim) + 0.04 : Infinity;
          const tipEnd = safety ? rim - len : limit;
          if (run > 0 && run < len - 0.001) {
            const at = rim + sign * run;
            const boundary = [x, Math.min(rim, tipEnd), x2 - x, Math.abs(rim - tipEnd)];
            const root = strip(tongue, rim, at, '插锁舌', x, x2);
            const tip = strip(bend(tongue, at, Q - aim), at, tipEnd, '插锁舌尖', x, x2);
            if (root) root.boundary = boundary;
            if (tip) tip.boundary = boundary;
          } else strip(tongue, rim, tipEnd, '插锁舌', x, x2);
        }
        if (mate) {
          for (const q of locks) if (q.sign === sign) insertCatch(q.lock);
          continue;
        }
        if (lid) {
          const { end, lock, catches } = lid,
            close = catches ? ease(t, 0.69, 0.82) : lock ? ease(t, 0.615, 0.8) : ease(t, 0.65, 0.995),
            angle = (Q - (catches ? 0.5 * paper / depth : 0)) * close;
          const cap = bend(f, base, angle);
          // Use the die's actual second crease. Leave a small inside clearance even for zero caliper.
          const span = Math.abs(end - base),
            handle = lid.handleSlot && B.bounds([lid.handleSlot]),
            channel = handle ? (handle[3] - handle[1]) / 2 : (lid.header ? 2 : 1) * paper,
            inset = Math.max(0, span - depth + channel);
          if (inset > 1e-5 && span > inset) {
            const v = mul(cap.v, 1 - (close * inset) / span);
            cap.o = add(cap.o, sub(cap.v, v), base);
            cap.v = v;
          }
          strip(cap, base, end, top ? '顶盖' : '底盖');
          // Walk the lid tongue around the receiving edge. The free tip travels
          // down the channel between the dust flaps and the wall. A single rigid
          // over-rotation would sweep that tip straight through both dust flaps.
          const lead = ease(t, 0.5, catches ? 0.73 : lock ? 0.68 : 0.74),
            remaining = Q - angle;
          const unitV = blend(f.v, f.n, -sign * angle);
          const rawTab = bend(
            { ...cap, v: unitV, o: add(cap.o, sub(cap.v, unitV), end) },
            end,
            (Q + remaining / 2) * lead,
          );
          // A full-width flat tuck bows slightly between the glued corners.
          const tab = handle
            ? spanFrame(rawTab, (l + r) / 2, mul(rawTab.u, 1 - 0.1 * lead))
            : type === 1 && p.hegk >= 7
            ? spanFrame(rawTab, (l + r) / 2, mul(rawTab.u, 1 - paper * lead / (r - l)))
            : rawTab;
          // Upper segment is the chord to the seated edge. Lower segment follows
          // the wall; the moving bend is never drawn as an extra die score.
          const travel = 2 * (span - close * inset) * Math.sin(remaining / 2);
          const tipY = end + sign * Math.min(Math.abs(limit - end), travel);
          const boundary = [l, Math.min(end, limit), r - l, Math.abs(limit - end)];
          if (lead < 1 || Math.abs(tipY - limit) < 1e-5) strip(tab, end, limit, '盖舌');
          else {
            const upper = strip(tab, end, tipY, '盖舌');
            if (upper) upper.boundary = boundary;
            const guide = bend(tab, tipY, remaining / 2);
            const lower = strip(guide, tipY, limit, '盖舌');
            if (lower) lower.boundary = boundary;
          }
          continue;
        }
        const cover = !major && m.lids.find((q) => q.sign === sign && q.dust[i] !== undefined);
        if (cover) {
          // The seam wall may span the glue allowance; its hinged dust flap must
          // retain the die's shorter width. Leave the receiving channel open.
          const first = i === 1, overlap = depth >= m.dims[0] - paper;
          const begin = type === 1 ? 0.5 : 0.45, finish = cover.catches || cover.handleSlot ? 0.56 : 0.605;
          const middle = (begin + finish) / 2;
          const seated = ease(t, overlap && !first ? middle : begin, overlap && first ? middle : finish);
          const narrow = (cover.lock || cover.catches) && depth + p.cskd + paper >= m.dims[0];
          const tilt = narrow ? Math.min(0.28, (p.ckgd + paper) * 2 / m.dims[0]) : cover.handleSlot ? 0.07 : 0.012;
          const dust = bend(unscaled, base, (Q + tilt + (overlap && first ? 0.055 : 0)) * seated);
          const pivot = cover.side === 0 ? (i === 1 ? l : l + depth) : i === 1 ? r : l;
          const relief = 1 - (((cover.header ? 2.25 : 0.16) * paper) / depth) * seated;
          strip(spanFrame(dust, pivot, mul(dust.u, relief)), base, limit, top ? '顶侧翼' : '底侧翼');
          continue;
        }
        if (other && (type === 1 || type === 2 || type === 4)) continue;
        let dep = Math.abs(limit - base),
          second = 0,
          angle = major ? Q * ease(t, 0.68, 1) : (Q + 0.024) * ease(t, 0.45, 0.605);
        if (major) {
          if (type === 3 && top && p.stkxin === 2 && i === 0) {
            angle = (Q + 0.003) * ease(t, 0.56, 0.7);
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
  Object.assign(B.folding, { foldTuck });
})(globalThis.Box31);
