(function (B) {
  'use strict';
  const { pi, Q, mul, ease, pos, springAngle, flexCarrier, flat, hinge, spanFrame } = B.folding;
  const clearanceCache = new WeakMap();
  function mailerClearance(m, allowance) {
    if (clearanceCache.has(m)) return clearanceCache.get(m);
    const [a, b] = m.ys,
      [L, D, H] = m.dims,
      left = m.xs[0] + m.p.bjhd;
    let over = 0.055,
      span = 0;
    const ring = (m.outline || B.outline(m)).rings[0] || [];
    for (const [x, y] of ring) {
      const q = left - x,
        s = b - y;
      if (q < 0.1 || y <= a || y >= b) continue;
      span = Math.max(span, q);
      // The farthest swept point is at radius hypot(s, q*cos(over)).
      const radius = D + allowance - 0.08;
      const maxQ = Math.min(H - 0.2, Math.sqrt(Math.max(0, radius * radius - s * s)));
      if (q > maxQ && q > m.p.zzhd1 * 0.75) over = Math.max(over, Math.acos(Math.max(0, maxQ / q)));
    }
    const safe = Math.asin(Math.max(0, Math.min(0.96, (L / 2 - m.p.bjhd - 0.5) / Math.max(span, 0.1))));
    const value = { spring: Math.min(over, 0.86), safe };
    clearanceCache.set(m, value);
    return value;
  }
  function foldMailer(m, t, parts, put) {
    const { p, xs, ys, w, h } = m;
    // Roll-end mailer, in the base's moving frame. End tabs occupy the channel
    // between the outer side wall and its return; lid dust flaps go INSIDE that return.
    const [left, right] = xs,
      [a, b, c, d] = ys,
      [, depth, H] = m.dims;
    // A lid without a side score stays full width; do not invent a hinge in its margin.
    const lidWings = ![2, 5, 16].includes(p.fjhxin),
      lipWings = ![2, 4, 7].includes(p.fjhxin);
    const gauge = Math.max(0.08, Math.min(p.zzhd1, H * 0.12)),
      rail = p.bjhd;
    const allowance = Math.max(0, b - a - depth),
      lean = Math.min(allowance * 0.5, H * 0.045),
      rearLean = Math.asin(lean / H),
      frontLean = Math.asin(Math.min(0.28 * allowance, H * 0.035) / H);
    const rise = ease(t, 0.015, 0.205),
      seat = ease(t, 0.665, 0.855);
    const base = hinge(flat, 'v', c, -Q * ease(t, 0, 0.545));
    const front = hinge(base, 'v', d, -(Q - frontLean) * rise),
      rear = hinge(base, 'v', c, (Q - rearLean) * rise);
    const lid = hinge(rear, 'v', b, (Q + rearLean) * seat);
    const safety = m.frontCatches?.length > 0;
    const closeAt = safety ? 0.967 : 1;
    const lipTime = safety && t > 0.91 ? 0.91 + (t - 0.91) * 0.09 / (closeAt - 0.91) : t;
    const lipAngle = Q * ease(t, 0.91, closeAt);
    let lip = hinge(lid, 'v', a, lipAngle);
    // On locked mailers the last strip has its own score. Guide it from the
    // outside into the front/bottom fold, rather than extending below the box.
    const nose = p.fjhxin >= 8 && p.fjhxin <= 15 ? Math.max(0, a - H) : 0;
    if (nose > 0.001) {
      const opening = m.slots.length ? B.bounds([m.slots[0]])[3] - d : gauge;
      const clearance = Math.min(opening * 0.5, gauge * 0.3);
      // Flex the apron at a shallow slot and lift the heel clear at rest.
      const [, y, edge] = pos(lip, left, nose);
      const reach = ease(nose + depth + edge, -2, 1) * ease(lipTime, 0.95, 0.98);
      const flex = Math.max(0, c - y - opening) * reach -
        Math.max(0, y - c + clearance) * ease(lipTime, 0.975, 0.995);
      const { carrier, joint } = flexCarrier(lip, a, nose, flex);
      lip = carrier;
      const [, heelY, z] = pos(joint, left, nose),
        outside = Math.max(0.01, -depth - z);
      const entry = c - Math.min(Math.max(0.02, opening * 0.55), outside * 0.12);
      // A long tongue must also clear the floor beyond the back edge of the opening.
      const floorLimit = Math.asin(Math.max(-1, Math.min(1, (c - 0.06 - heelY) / nose)));
      const aim = pi - Math.min(floorLimit, Math.atan2(entry - heelY, outside)) - lipAngle;
      const feed = Q * ease(t, 0.855, 0.91) + (aim - Q) * ease(t, 0.91, 0.94);
      const release = ease(lipTime, 0.985, 1);
      const tab = hinge(joint, 'v', nose, springAngle(feed, release) + (Q - lipAngle) * release);
      // Each tab cups about its own centre to pass the rounded slot ends.
      const centers = m.frontCenters;
      const bow = Math.min(0.18, (safety ? 3 : p.csk === 0 ? 3.5 : 1.5) / p.cskd) * ease(t, 0.91, 0.95);
      centers.forEach((x, i) => {
        const l = i ? (centers[i - 1] + x) / 2 : left + p.zzhd1;
        const r = i + 1 < centers.length ? (centers[i + 1] + x) / 2 : right - p.zzhd1;
        put(spanFrame(tab, x, mul(tab.u, 1 - bow)), l, 0, r, nose, '前插锁舌');
      });
      if (safety) {
        // The opposing tongue is cut from the floor and front wall. Keep
        // it clear of the entering flap, then feed it up through that flap.
        const pull = pi / 3 * ease(t, 0.2, 0.38) * (1 - ease(t, 0.979, 0.998));
        for (const { l, r, y } of m.frontCatches) {
          const len = d - y, x = (l + r) / 2;
          const root = hinge(base, 'v', y, pull);
          put(root, l, y, r, d, '前保险扣根部');
          const drop = len * Math.sin(pull) + clearance;
          const run = len * (1 - Math.cos(pull));
          const aim = springAngle(Math.atan2(drop, run), ease(t, 0.985, 1));
          const bend = (pull + aim) * ease(t, closeAt, 0.979);
          const tongue = hinge(root, 'v', d, -bend);
          const relief = Math.min(0.3, bow + (gauge + 1.6) / (r - l)) * ease(t, closeAt, 0.979);
          const face = spanFrame(tongue, x, mul(tongue.u, 1 - relief));
          const travel = Math.min(len, Math.hypot(drop, run));
          put(face, l, d, r, d + travel, '前保险扣舌');
          if (travel < len)
            put(hinge(face, 'v', d + travel, aim - Q), l, d + travel, r, d + len, '前保险扣舌尖');
        }
      }
    }
    // A long tab cannot be allowed to swing through its opposite number.
    // Set the front pair first, then the outside pair, then roll the two sides up.
    const innerGap = Math.min(gauge * 0.6, rail * 0.24),
      pocket = Math.min(rail * 0.4, gauge);
    const flare = Math.min(0.04, innerGap / Math.max(1, H));
    const frontTurn = (Q - flare) * ease(t, 0.205, 0.295),
      rearTurn = (Q + 0.15 * flare) * ease(t, 0.295, 0.375);
    const roll = Q * ease(t, 0.375, 0.475),
      cap = Q * ease(t, 0.475, 0.55),
      returnAngle = (nose ? Q : Q + Math.min(0.02, (rail * 0.12) / H)) * ease(t, 0.55, 0.655);
    // Resolve the swept dust flap against the front, bottom and opposing flap.
    // Sample actual die points, not its bounding rectangle (which includes waste).
    const foldIn = ease(t, 0.545, 0.665),
      sweep = Math.sin(pi * seat);
    const { spring, safe } = lidWings
      ? mailerClearance(m, lean + Math.sin(frontLean) * (h - d))
      : { spring: 0, safe: 0 };
    const wingAngle = (Q + Math.min(safe, spring + 0.18 * sweep)) * foldIn;
    for (const [id, frame, y, end, gap, angle] of [
      ['底面', base, c, d, 0, roll],
      ['前壁', front, d, h, rail, frontTurn],
      ['背脊', rear, b, c, p.zzhd1, rearTurn],
      ['盒盖', lid, a, b, rail, wingAngle],
      ['插舌', lip, nose, a, p.zzhd1, (Q - Math.min(0.035, (pocket * 0.5) / H)) * ease(t, 0.855, 0.91)],
    ]) {
      if ((id === '盒盖' && !lidWings) || (id === '插舌' && !lipWings)) {
        put(frame, left, y, right, end, id);
        continue;
      }
      const l = left + gap,
        r = right - gap;
      const panel = put(frame, l, y, r, end, id);
      if (safety && (id === '底面' || id === '前壁'))
        panel.exclude = m.frontCatches.map(({ l, r, y }) => [l, y, r - l, 2 * (d - y)]);
      for (const dir of [-1, 1]) {
        const x = dir < 0 ? l : r,
          wall = hinge(frame, 'u', x, -dir * angle);
        const segment = (face, s1, s2, name) =>
          put(face, x + (dir > 0 ? s1 : -s2), y, x + (dir > 0 ? s2 : -s1), end, name);
        if (id !== '底面') {
          segment(wall, 0, w, id + '侧翼');
          continue;
        }
        const rim = hinge(wall, 'u', x + dir * H, -dir * cap);
        const inside = hinge(rim, 'u', x + dir * (H + rail), -dir * returnAngle);
        segment(wall, 0, H, '外侧壁');
        segment(rim, H, H + rail, '折边');
        if ([6, 16].includes(p.fjhxin)) {
          const at = 2 * H + rail - p.zzhd1 / 2;
          segment(inside, H + rail, at, '内侧壁');
          segment(hinge(inside, 'u', x + dir * at, -dir * Q * ease(t, 0.56, 0.65)), at, w, '无痕底返片');
        } else if (nose) {
          // The roll's locking feet extend beyond the nominal wall height.
          // Take up that allowance as the roll seats against the floor.
          const pivot = x + dir * (H + rail);
          const reach = dir < 0 ? pivot : w - pivot;
          const fit = 1 - Math.max(0, 1 - H / reach) * ease(t, 0.55, 0.62);
          segment(spanFrame(inside, pivot, mul(inside.u, fit)), H + rail, w, '内侧壁');
        } else segment(inside, H + rail, w, '内侧壁');
      }
    }
    return parts;
  }
  Object.assign(B.folding, { foldMailer });
})(globalThis.Box31);
