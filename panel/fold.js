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
  // Feed at the angle required by the aperture, then release the catch to
  // a right angle relative to its carrier. Keep both sides of the score joined.
  const springAngle = (feed, release) => Q + (feed - Q) * (1 - release);
  function flexCarrier(f, anchor, rim, extension) {
    const v = mul(f.v, 1 + extension / Math.abs(rim - anchor));
    const carrier = { ...f, v, o: add(f.o, sub(f.v, v), anchor) };
    const joint = { ...f, o: add(carrier.o, sub(v, f.v), rim) };
    return { carrier, joint };
  }
  const flat = { o: [0, 0, 0], u: X, v: Y, n: Z };
  function hinge(f, axis, at, a) {
    const h = { ...f };
    h[axis] = blend(f[axis], f.n, a);
    h.n = blend(f.n, f[axis], -a);
    h.o = add(f.o, sub(f[axis], h[axis]), at);
    return h;
  }
  // A flexible sheet can briefly slope in both local directions. Recompute the
  // plane from the actual tangents so visibility tests see the same plane as the UVs.
  function spanFrame(f, at, u) {
    const v = f.v,
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return { ...f, u, n: mul(n, 1 / Math.hypot(...n)), o: add(f.o, sub(f.u, u), at) };
  }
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
    if (m.flex) return B.formFilm(m,t,ease);
    if (m.bandForm) return B.rollBands(m,t,ease);
    if (m.pillow) return B.formPillow(m,t,ease);
    if (m.rig) return B.rigPieces(m,t);
    if (m.flatPlate) {
      put(flat,0,0,w,h,'展开刀模');
      return parts;
    }
    if (m.tube) {
      // Work in original sheet coordinates, even on dies with a left-hand seam.
      const {xs:axis,flip,ends}=m.tube, dir=flip?-1:1;
      const x=axis.map(v=>flip?w-v:v), D=axis[3]-axis[2];
      const gauge=Math.min(2,p[m.stock?.key || B.stockOf(p).key],D*.05);
      const roll=ease(t,.12,.5);
      const right=hinge(flat,'u',x[2],-dir*Q*roll);
      const back=hinge(right,'u',x[3],-dir*Q*ease(t,.08,.43));
      const width=axis[4]-axis[3];
      const relief=Math.max(0,width-(axis[2]-axis[1])+Math.min(.22,.35*gauge))*roll;
      const seam=axis[2]-axis[1]-width+relief;
      const rear=spanFrame(back,x[3],mul(back.u,1-relief/width));
      const tab=hinge({...back,o:add(back.o,back.u,-dir*relief)},'u',x[4],-dir*Q*ease(t,0,.24));
      const walls=[hinge(flat,'u',x[1],dir*Q*ease(t,.27,.5)),flat,right,rear,tab];
      for (const [i,wall] of walls.entries()) {
        const l=Math.min(x[i],x[i+1]), r=Math.max(x[i],x[i+1]);
        const strip=(f,a,b,name)=>put(f,l,Math.min(a,b),r,Math.max(a,b),name);
        strip(wall,ends[0].roots[i]??0,ends[1].roots[i]??h,['侧壁','正面','侧壁','背面','粘口'][i]);
        for (const {sign,roots,lid,tongue} of ends) {
          const root=roots[i], limit=sign<0?0:h;
          if (root===undefined) continue;
          const bend=(f,y,angle)=>hinge(f,'v',y,-sign*angle);
          if (i!==lid) {
            const first=i===0;
            const turn=ease(t,first ? .5 : .582,first ? .582 : .665);
            const wing=bend(wall,root,(Q+(first ? .055 : .012))*turn);
            const pivot=lid===1?x[first?1:2]:first?x[0]+dir*D*.27:x[3];
            // Seat the dust flap clear of the channel for the lid tongue.
            const channel=Math.max(0,D-Math.abs(tongue-roots[lid]))+.5*gauge+.7;
            const takeUp=channel/(lid===3 && first ? .73 : 1);
            strip(spanFrame(wing,pivot,mul(wing.u,1-turn*Math.min(.13,takeUp/D))),root,limit,'侧翼');
            continue;
          }
          const close=ease(t,.665,1), angle=Q*close, remain=Q-angle;
          const cap=bend(wall,root,angle);
          strip(cap,root,tongue,sign<0?'顶盖':'底盖');
          const lead=ease(t,.49,.745);
          const raw=bend(cap,tongue,(Q+remain/2)*lead);
          const tongueFrame=spanFrame(raw,(l+r)/2,mul(raw.u,1-(seam+.12)*2*lead/(r-l)));
          const travel=2*Math.abs(tongue-root)*Math.sin(remain/2);
          const at=tongue+sign*Math.min(Math.abs(limit-tongue),travel);
          if (lead<1 || Math.abs(at-limit)<1e-5) strip(tongueFrame,tongue,limit,'盖舌');
          else {
            const boundary=[l,Math.min(tongue,limit),r-l,Math.abs(tongue-limit)];
            const upper=strip(tongueFrame,tongue,at,'盖舌');
            const lower=strip(bend(tongueFrame,at,remain/2),at,limit,'盖舌');
            if (upper) upper.boundary=boundary;
            if (lower) lower.boundary=boundary;
          }
        }
      }
      return parts;
    }
    if (m.product === 'band') {
      // Fold the glue end first. Allow one caliper on the return wall
      // so the glue flap stays connected and seats inside the first panel.
      let wall = flat;
      const turn = ease(t, 0, .52);
      for (let i=0; i<m.xs.length; i++) {
        const l = m.xs[i];
        if (i) wall = hinge(wall, 'u', l, -Q * (i>=3 ? turn : ease(t,.52,1)));
        if (i===3) {
          const inset=p.zzhd2*turn;
          const panel=spanFrame(wall,l,mul(wall.u,1-inset/p.bandH));
          put(panel,l,0,xs[i+1],h,'套面');
          wall.o=add(wall.o,wall.u,-inset);
        } else put(wall,l,0,m.xs[i+1] || w,h,i===4?'粘口':'套面');
      }
      return parts;
    }
    if (m.product && !m.pouch) return B.productPieces(m,t,ease);
    if (m.kit) {
      B.assemblyPieces(m, t, { flat, hinge, put, ease, add, Q });
      return parts;
    }
    if (m.panels) {
      const tube = ease(t, 0, 0.42),
        angle = Q * tube;
      let wall = flat;
      for (const [i, { l, r, a, b, depth }] of m.panels.entries()) {
        if (i) wall = hinge(wall, 'u', l, -angle);
        put(wall, l, a, r, b, ['正面', '右侧', '背面', '左侧'][i]);
        const inner = i % 2 === 1,
          lower = i === 2 && p.caseStyle !== 0;
        const close = inner
          ? ease(t, 0.42, 0.63)
          : lower
            ? ease(t, 0.63, 0.81)
            : ease(t, p.caseStyle ? 0.81 : 0.63, 1);
        for (const sign of [-1, 1]) {
          const base = sign < 0 ? a : b,
            end = base + sign * depth;
          const flap = hinge(wall, 'v', base, -sign * Q * close);
          put(
            flap,
            l + m.pad,
            Math.min(base, end),
            r - m.pad,
            Math.max(base, end),
            (sign < 0 ? '顶' : '底') + ['前盖', '右翼', '后盖', '左翼'][i],
          );
        }
      }
      const right = p.seamSide,
        root = m.panels[right ? 3 : 0];
      const tab = hinge(right ? wall : flat, 'u', right ? root.r : root.l, right ? -angle : angle);
      // Keep the bond offset in the moving tab frame, never in world Z:
      // a world-space offset cuts back through the rotating last wall.
      tab.o = add(tab.o, tab.n, -p.board * tube * 0.5);
      put(tab, ...m.glueBounds, '粘口');
      return parts;
    }
    if (m.wrap) {
      const { a, u, v, b, ends } = m.wrap,
        [l, r] = xs,
        g = p.board;
      const base = hinge(flat, 'v', h / 2, -Q * ease(t, 0, 0.38));
      put(base, l, u, r, v, '底板');
      const sides = [];
      for (const sign of [-1, 1]) {
        const near = sign < 0,
          wall = hinge(base, 'v', near ? u : v, -sign * Q * ease(t, 0, 0.38));
        sides.push(wall);
        put(wall, l + g, near ? a : v, r - g, near ? u : b, near ? '正面' : '背面');
        const cover = hinge(wall, 'v', near ? a : b, -sign * Q * ease(t, 0.78, 1));
        put(cover, l, near ? 0 : b, r, near ? a : h, near ? '前半盖' : '后半盖');
      }
      for (const { root, tip, y, z, kind, side } of ends) {
        const main = kind === 1,
          parent = main ? base : sides[kind / 2];
        const fold = main ? ease(t, 0.58, 0.78) : ease(t, 0.38, 0.58);
        put(
          hinge(parent, 'u', root, -side * Q * fold),
          Math.min(root, tip),
          y,
          Math.max(root, tip),
          z,
          (side < 0 ? '左' : '右') + ['前副翼', '端墙', '后副翼'][kind],
        );
      }
      return parts;
    }
    if (m.pouch) {
      const { joined, gap } = m.pouch,
        gauge = p.filmGauge,
        [W, , H] = m.dims,
        fold = ease(t, 0, 0.66);
      if (m.pouch.fin) {
        put(flat,xs[0],0,xs[1],H,'正面');
        // Turn both seal strips out before their carriers wrap behind the bag.
        for (const dir of [-1,1]) {
          const x=dir<0?xs[0]:xs[1], end=x+dir*W/2;
          const back=hinge(flat,'u',x,-dir*(pi-2*gauge/W)*ease(t,.12,.66));
          const fin=hinge(back,'u',end,dir*(Q-2*gauge/W)*ease(t,0,.12));
          put(back,Math.min(x,end),0,Math.max(x,end),H,'背膜');
          put(fin,dir<0?0:end,0,dir<0?end:w,H,'中封边');
        }
        return parts;
      }
      put(flat, 0, 0, W, H, '正面');
      // Independent films turn about the gap midpoint, not a fictitious crease.
      // Keep the backing film just behind the front without altering either UV.
      if (m.pouch.gusset) {
        const g = m.pouch.gusset;
        // Alternating mountain/valley folds, with caliper relief in the pleat.
        const angle = (pi - gauge / g) * fold;
        const first = hinge(flat, 'v', H, -angle);
        const second = hinge(first, 'v', H + g, angle);
        const rear = hinge(second, 'v', H + 2 * g, -(pi - gauge / H) * fold);
        put(first, 0, H, W, H + g, '底折前片');
        put(second, 0, H + g, W, H + 2 * g, '底折后片');
        put(rear, 0, H + 2 * g, W, h, '背面');
        return parts;
      }
      const back = joined
        ? hinge(flat, 'v', H, -(pi - gauge / H) * fold)
        : hinge(flat, 'u', W + gap / 2, -(pi - (m.pouch.side ? gauge/W : 0)) * fold);
      if (!joined && !m.pouch.side) back.o = add(back.o, Z, -gauge * fold);
      put(back, joined ? 0 : W + gap, joined ? H : 0, w, h, '背面');
      return parts;
    }
    if (type === 0) {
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
  // The clickable bottom indicator has a separate camera action. These labels are passive.
  function foldPhase(m, t) {
    if (m.rig) {
      const {steps,setup}=m.rig;
      return !t?'展开':t===1?(m.plate.rig[4]===2?'预折 · 尚未装配':'折叠示意'):t<=setup?'纸片定位':'阶段 '+Math.ceil((t-setup)/(1-setup)*steps)+' / '+steps;
    }
    if(m.flex)return !t?'展开':t<.54?'折合膜片':t<.72?'收拢封边':'充盈成型';
    if(m.bandForm)return !t?'展开':t<.68?'卷合围条':m.bandForm==='loose'?'分件示意':'盖面就位';
    if(m.pillow)return !t?'展开':t<.5?'压弯弧边':'弧形预折';
    if (m.flatPlate) return '原刀线 · 展开状态';
    if (m.tube) return t===0?'展开':t<.5?'围合盒身':t<.665?'收侧翼':t<1?'插入盖舌':'双插成型';
    if (m.product && !m.pouch) return t===0 ? '展开' : t===1 ? '成型完成' :
      ({cup:'卷合杯壁',label:'包覆环标',band:'折合封套'})[m.product];
    if (m.kit) return B.assemblyPhase(m.kit.style, t);
    if (m.pouch)
      return t === 0
        ? '展开'
        : t < 0.66
          ? m.pouch.fin ? '背部中封' : m.pouch.side ? '沿侧折合' : m.pouch.joined
            ? '沿底折合'
            : '翻转背膜'
          : !m.p.fillLevel ? '平袋合拢' : t < 1 ? '充填鼓起' : '充填完成';
    if (m.wrap)
      return t === 0
        ? '展开'
        : t < 0.38
          ? '立前后壁'
          : t < 0.58
            ? '收副摇盖'
            : t < 0.78
              ? '合端墙'
              : t < 1
                ? '双盖对中'
                : '中缝合拢';
    if (m.panels)
      return t === 0
        ? '展开'
        : t < 0.42
          ? '围合箱身'
          : t < 0.63
            ? '收左右短翼'
            : t === 1
              ? '摇盖合拢'
              : m.p.caseStyle === 0
                ? '长盖对口'
                : t < 0.81
                  ? '落内长盖'
                  : '合外长盖';
    if (m.p.slian === 0) {
      const phases = [
        [0.015, '展开'],
        [0.205, '立前后壁'],
        [0.375, '折入前后耳'],
        [0.475, '立外侧壁'],
        [0.55, '翻折边'],
        [0.665, [2, 5, 16].includes(m.p.fjhxin) ? '卷入内侧壁' : '卷边收翼'],
        [0.855, '合上盒盖'],
        [0.91, [2, 4, 7].includes(m.p.fjhxin) ? '盒盖就位' : '折前插耳'],
        [1, '收前插片'],
      ];
      if (m.p.fjhxin >= 8 && m.p.fjhxin <= 15 && t >= 0.985)
        return t < 1 ? '锁舌回弹' : '插扣就位';
      return phases.find(([end]) => t < end)?.[1] || '折叠完成';
    }
    const hasLock = m.lids.some((q) => q.lock || q.catches);
    if ((hasLock || m.lids.some((q) => q.handleSlot)) && t >= 0.975)
      return t < 1 ? '锁舌回弹' : '插扣就位';
    if (m.lids.some((q) => q.header))
      return t === 0 ? '展开' : t < 0.32 ? '对折吊卡' : t < 0.5 ? '围合盒身' :
        t < 0.61 ? '收侧翼' : t < 0.9 ? '合盖让位' : t < 1 ? '沿吊卡插舌' : '吊卡就位';
    if (hasLock)
      return t === 0
        ? '展开'
        : t < 0.48
          ? '围合盒身'
          : t < 0.615
            ? '锁舌让位'
            : t < 0.8
              ? '合上大盖'
              : t <= 0.82
                ? '大盖就位'
                : t < 0.91
                  ? '锁舌对孔'
                  : '插入锁舌';
    return '';
  }
  // Split only polygons crossing a plane. Painter sorting by the face centre alone fails on partially folded lids.
  function ordered(polys, facing, depth = 0) {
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
    const near = facing(pivot) > 0;
    return [
      ...ordered(near ? back : front, facing, depth + 1),
      ...same,
      ...ordered(near ? front : back, facing, depth + 1),
    ];
  }
  // Clip the material outline in sheet space. Rectangle corners often belong
  // to waste, or to the adjacent panel at a shared tangent, not to this face.
  function material(ring, [x, y, w, h]) {
    let pts = ring;
    for (const [axis, sign, edge] of [
      [0, 1, x],
      [0, -1, x + w],
      [1, 1, y],
      [1, -1, y + h],
    ]) {
      if (!pts.length) break;
      const out = [];
      let a = pts[pts.length - 1],
        da = sign * (a[axis] - edge) - 0.0001;
      for (const b of pts) {
        const db = sign * (b[axis] - edge) - 0.0001;
        if (da >= 0 !== db >= 0) out.push(add(a, sub(b, a), da / (da - db)));
        if (db >= 0) out.push(b);
        a = b;
        da = db;
      }
      pts = out;
    }
    return pts;
  }
  // The box body, not the changing silhouette of its flaps, is the orbit anchor.
  // Cache one pose and a few constants per model, never a sequence of meshes.
  const poseCache = new WeakMap(),
    bodies = new WeakMap();
  function pose(m, t) {
    const last = poseCache.get(m);
    if (last?.t === t) return last;
    const faces = m.pouch && t > .66 && m.p.fillLevel
      ? B.puffed(m,ease(t,.66,1)*m.p.fillLevel/100) : pieces(m, t),
      rings = (m.outline || B.outline(m)).rings;
    const points = [], silhouettes = [];
    const blanks = m.outline?.blanks || m.kit?.sheets.length || m.pouch?.sheets.length || 1;
    for (const f of faces) {
      if (f.uv) {
        points.push(...f.poly);
        silhouettes.push([f.poly]);
        continue;
      }
      // Preserve the cut contour, holes and moving tab openings on each panel.
      const contours = [];
      for (const [i, ring] of rings.entries()) {
        const uv = material(ring, f.rect);
        if (uv.length < 3) continue;
        const path = uv.map((q) => pos(f, ...q));
        if (i < blanks) points.push(...path);
        contours.push(path);
      }
      for (const [x,y,w,h] of f.exclude || []) {
        const uv = material([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], f.rect);
        if (uv.length >= 3) contours.push(uv.map((q) => pos(f, ...q)));
      }
      if (contours.length) silhouettes.push(contours);
    }
    if (!points.length) for (const f of faces) points.push(...f.poly);
    const frame = { faces, points, silhouettes, t };
    poseCache.set(m, frame);
    return frame;
  }
  function body(m) {
    if (bodies.has(m)) return bodies.get(m);
    const [, depth, height] = m.dims,
      mailer = m.p.slian === 0;
    const x = (m.xs[0] + m.xs[1]) / 2,
      y = mailer ? m.ys[2] : (m.ys[0] + m.ys[1]) / 2;
    if (m.rig||m.flex||m.pillow||m.bandForm) {
      const points=pose(m,1).points;
      const mid=[0,1,2].map(j=>{
        const a=points.map(pt=>pt[j]);
        return (Math.min(...a)+Math.max(...a))/2;
      });
      const radius=points.reduce((r,q)=>Math.max(r,Math.hypot(...sub(q,mid))),1);
      const result={center:mid,radius,reach:Math.hypot(m.w,m.h)+Math.hypot(mid[0]-m.w/2,mid[1]-m.h/2,mid[2])};
      bodies.set(m,result);
      return result;
    }
    const center = m.center || [x, mailer ? y - height / 2 : y, -depth / 2];
    let radius = Math.max(0.01, Math.hypot(...m.dims) / 2);
    for (const p of pose(m, 1).points) radius = Math.max(radius, Math.hypot(...sub(p, center)));
    // A hinge cannot increase the sheet path from its fixed anchor. Keep even
    // the open net in front of the eye as it swings through an edge-on view.
    const reach =
      Math.hypot(Math.max(x, m.w - x), Math.max(y, m.h - y)) + Math.hypot(y - center[1], depth / 2);
    const result = { center, radius, reach };
    bodies.set(m, result);
    return result;
  }
  // Matched upper and lower viewing directions with the same perspective camera.
  const productPitch = pi / 6;
  const productYaw = Math.asin(Math.tan(productPitch));
  const views = {
    product: [pi / 6, pi / 8],
    iso: [productYaw, productPitch],
    under: [productYaw, -productPitch],
    front: [0, 0],
    side: [Q, 0],
    back: [pi, 0],
    top: [0, Q],
    bottom: [0, -Q],
  };
  function preset(name) {
    const [yaw, pitch] = views[name] || views.iso;
    return { yaw, pitch };
  }
  // One metric camera for the whole timeline. Fit a 35-degree gate to the shorter
  // viewport dimension, so switching between a narrow dock and full screen cannot
  // change perspective. Zoom magnifies the image plane, never one axis or face.
  function camera(m, W, H, view, t, zoom = 1) {
    const { center, radius, reach } = body(m),
      { faces, points, silhouettes } = pose(m, t);
    const { yaw, pitch: el } = view,
      turn = ease(t, 0, 0.53);
    const worldRight = [Math.cos(yaw), 0, -Math.sin(yaw)],
      normal = [Math.sin(yaw), 0, Math.cos(yaw)];
    const worldDown = blend(Y, normal, el),
      worldCam = blend(normal, Y, -el);
    // Express the world camera and lights in the object's local coordinates.
    // The pivot is the final product centre, invariant for every fold pose.
    const oy = view.objectYaw || 0,
      ox = view.objectPitch || 0;
    const local = ([x, y, z]) => {
      const v = y * Math.cos(ox) + z * Math.sin(ox),
        d = z * Math.cos(ox) - y * Math.sin(ox);
      return [x * Math.cos(oy) - d * Math.sin(oy), v, x * Math.sin(oy) + d * Math.cos(oy)];
    };
    const right = local(worldRight),
      down = local(worldDown),
      cam = local(worldCam);
    const gate = Math.min(W, H) / (2 * Math.tan((35 * pi) / 360));
    const scale = (0.42 * Math.min(W, H)) / radius;
    const distance = Math.max(gate / scale, (view.wide ? 2.35 : 1.12) * reach);
    // A multi-blank layout may span ten times the assembled box. Use a
    // longer lens for the product shot, keeping the same camera throughout.
    const focal = (m.rig||m.flex||m.pillow||m.bandForm) && !view.wide ? scale * distance : gate;
    const s = (focal / distance) * zoom;
    const cx = W / 2 + (view.x || 0),
      cy = H / 2 + (view.y || 0);
    // Truck the eye and the target together. Lens shifts used by fitFrame
    // are separate, so a fitted shot remains exact for the full sweep.
    const px = view.panX || 0,
      py = view.panY || 0;
    const displacement = local(view.position || [0, 0, 0]);
    // Orthographic rays are parallel. Depth still varies for hidden surfaces.
    const parallel=!!view.parallel;
    const eye = parallel ? mul(cam,distance) :
      sub(add(add(mul(cam, distance), right, -px / s), down, -py / s), displacement);
    const depth = q => 1-dot(add(sub(q,center),displacement),cam)/distance;
    const project = (q) => {
      const p = add(sub(q, center), displacement),
        w = parallel ? 1 : 1 - dot(p, cam) / distance;
      return [dot(p, right) * s + px * (1 - w), dot(p, down) * s + py * (1 - w), w];
    };
    const toScreen = (q) => {
      const [x, y, w] = project(q);
      return [cx + x / w, cy + y / w];
    };
    // For a perspective eye the sign depends on the plane's position as well
    // as its normal. The BSP walk and both sides of the paper use the same test.
    const facing = (f) => parallel ? dot(f.n,cam) : dot(f.n, sub(eye, sub(f.o, center))) / distance;
    const lamp = ((view.lamp || 0) * pi) / 180;
    const axis = local([Math.cos(lamp), 0.32, Math.sin(lamp)]),
      up = local(Y);
    // World Y increases downwards. Only rotating the object or lamp changes
    // diffuse light. The eye belongs in the specular half-vector alone.
    const az = lamp - pi / 4, altitude = (view.elevation ?? 52) * pi / 180;
    const worldLight = [Math.sin(az)*Math.cos(altitude), -Math.sin(altitude), Math.cos(az)*Math.cos(altitude)];
    const light = local(worldLight);
    const power=view.keyPower??1, softness=view.softness??.4;
    const ambient=view.ambient??.7, fill=view.fillLight??.25, rim=view.rimLight??.15;
    const second=(a,h)=>local([Math.sin(a)*Math.cos(h),-Math.sin(h),Math.cos(a)*Math.cos(h)]);
    const bounce=second(az+pi*.53,.42), kicker=second(az+pi*.93,.31);
    const spread=.48+1.3*softness;
    const bisector = add(light, mul(eye, 1 / Math.hypot(...eye)));
    const half = mul(bisector, 1 / Math.max(1e-8, Math.hypot(...bisector)));
    const originY = dot(sub(center, displacement), up);
    let ground = -Infinity;
    for (const q of points) ground = Math.max(ground, dot(q, up) - originY);
    const cast = (q) => add(q, light, (ground + originY - dot(q, up)) / worldLight[1]);
    const reflection = (p, n) => {
      const offset = sub(p, center),
        ray = parallel ? eye : sub(eye, offset);
      const reflected = sub(mul(n, 2 * dot(n, ray)), ray);
      const len = Math.hypot(...ray);
      return [
        dot(reflected, axis) / len + (0.26 * dot(offset, axis)) / radius,
        dot(reflected, up) / len + (0.2 * dot(offset, up)) / radius,
      ];
    };
    const shade = (f, front) => {
      const side=front>0?1:-1;
      const sun=dot(f.n,light)*side;
      const edge=1-Math.min(1,Math.abs(sun));
      const secondary=fill*Math.max(0,dot(f.n,bounce)*side)*.235+
        rim*Math.max(0,dot(f.n,kicker)*side)*(.14+.44*edge*edge);
      // Widen the terminator with the angular size of the key. The other
      // lights stay fixed in world space when only the camera orbits.
      const direct=power*(.18+.19*sun*(1.2-.5*softness));
      const dark=.715-.45*ambient-direct-secondary;
      return Math.min(.85,Math.max(-.14,dark))*(.18+.82*turn);
    };
    return {
      faces,
      points,
      center,
      radius,
      turn,
      power, softness, spread,
      intensity: (view.intensity ?? 1)*(.78*power+.22*ambient/.7),
      right,
      worldRight,
      worldDown,
      worldCam,
      worldLight, light, half, ground, cast, silhouettes, eye, parallel, depth,
      texture: view.texture ?? 1, roughness: view.roughness ?? .34, relief: view.relief ?? 1,
      reflection,
      focal: focal * zoom,
      px,
      py,
      down,
      cam,
      s,
      toScreen,
      project,
      cx,
      cy,
      distance,
      facing,
      shade,
    };
  }
  // Explicit fit only. Sample the sweep once at playback start or on request;
  // neither folding nor orbiting calls this from the frame loop. PNG uses one pose.
  function fitFrame(m, W, H, view, t) {
    const sweep = t === undefined,
      wide = sweep || !!view.wide,
      v = { ...view, wide, x: 0, y: 0, panX:0, panY:0, position:[0,0,0] };
    let l = Infinity,
      r = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (let i = 0; i <= (sweep ? 32 : 0); i++) {
      const f = camera(m, W, H, v, sweep ? i / 32 : t);
      for (const q of f.points) {
        const [x, y] = f.toScreen(q);
        l = Math.min(l, x);
        r = Math.max(r, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const z = 0.86 * Math.min(W / Math.max(0.01, r - l), H / Math.max(0.01, bottom - top));
    return { wide, z, panX:0,panY:0,position:[0,0,0],x: ((W - l - r) * z) / 2, y: ((H - top - bottom) * z) / 2 };
  }
  function floorGrid(c, m, W, H, f) {
    const { worldCam: cam, worldDown: down, worldRight: right, distance, s, cx, cy, px, py, radius } = f;
    const y = f.ground;
    const spacing = Math.pow(2, Math.round(Math.log2(radius / 115))) * 20;
    const fade = c.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, '#fafbfd');
    fade.addColorStop(1, '#eef2f7');
    c.fillStyle = fade;
    c.fillRect(0, 0, W, H);
    const horizon = f.parallel ? Infinity : cy - py + (f.focal * cam[1]) / (down[1] || 1e-7);
    const plane = f.parallel ? -cam[1] : y - distance * cam[1] + (py / s) * down[1];
    if (Math.abs(plane) < (f.parallel ? .045 : .001)) return;
    // Homogeneous clipping keeps lines finite even when the camera is level.
    const span = spacing * 130;
    const project = (x, z) => {
      const w = f.parallel ? 1 : 1 - dot([x, y, z], cam) / distance;
      return [
        (cx - px) * w + px + s * (x * right[0] + z * right[2]),
        (cy - py) * w + py + s * dot([x, y, z], down),
        w,
      ];
    };
    const line = (a, b) => {
      if (a[2] < 0.08 && b[2] < 0.08) return;
      if (a[2] < 0.08) a = add(a, sub(b, a), (0.08 - a[2]) / (b[2] - a[2]));
      if (b[2] < 0.08) b = add(b, sub(a, b), (0.08 - b[2]) / (a[2] - b[2]));
      c.moveTo(a[0] / a[2], a[1] / a[2]);
      c.lineTo(b[0] / b[2], b[1] / b[2]);
    };
    for (const major of [false, true]) {
      c.beginPath();
      for (let i = -130; i <= 130; i++) {
        if ((i % 5 === 0) !== major) continue;
        const d = i * spacing;
        line(project(-span, d), project(span, d));
        line(project(d, -span), project(d, span));
      }
      c.lineWidth = major ? 1 : 0.68;
      c.strokeStyle = major ? '#b5c4d8' : '#d3dce9';
      c.stroke();
    }
    if (Math.abs(horizon) < 4 * H) {
      const side = Math.sign(plane);
      const fog = c.createLinearGradient(0, horizon, 0, horizon + side * H * 0.82);
      fog.addColorStop(0, '#fafbfd');
      fog.addColorStop(0.24, '#fafbfd');
      fog.addColorStop(1, 'rgba(250,251,253,0)');
      c.fillStyle = fog;
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#dbe2ee';
      c.fillRect(0, horizon, W, 1);
    }
  }
  // Union opaque projections before softening, so overlapping flaps cast
  // one shadow. Keep the mask bounded even for high-resolution PNG exports.
  let shadowMask;
  function castShadow(c, W, H, frame) {
    const { ground, distance, worldCam, worldDown, py, s, cast, project, cx, cy } = frame;
    if (frame.parallel ? worldCam[1]>=0 : ground <= distance * worldCam[1] - py * worldDown[1] / s) return;
    const scale = Math.min(1, 1200 / Math.max(W, H));
    if (!shadowMask) shadowMask = document.createElement('canvas');
    const w = Math.ceil(W * scale), h = Math.ceil(H * scale);
    if (shadowMask.width !== w || shadowMask.height !== h) {
      shadowMask.width = w;
      shadowMask.height = h;
    }
    const mask = shadowMask.getContext('2d');
    mask.setTransform(w/W, 0, 0, h/H, 0, 0);
    mask.clearRect(0, 0, W, H);
    mask.fillStyle = '#142137';
    for (const contours of frame.silhouettes) {
      mask.beginPath();
      for (const path of contours) {
        let start = true;
        for (const q of path) {
          const [x,y,d] = project(cast(q));
          if (d <= 0.001) continue;
          if (start) mask.moveTo(cx + x/d, cy + y/d);
          else mask.lineTo(cx + x/d, cy + y/d);
          start = false;
        }
        mask.closePath();
      }
      mask.fill('evenodd');
    }
    c.save();
    const size = Math.max(1, s * frame.radius * c.getTransform().a);
    for (const [spread, alpha] of [[.001+.058*frame.softness,.13],[.0006+.009*frame.softness,.115]]) {
      c.filter = 'blur(' + Math.min(100,Math.max(.25, spread * size)) + 'px)';
      c.globalAlpha = alpha * frame.turn * frame.power;
      c.drawImage(shadowMask, 0, 0, W, H);
    }
    c.restore();
  }
  function compass(c,W,H,f) {
    if(W<160||H<135)return;
    c.save();
    c.translate(W-48,49);
    c.fillStyle='rgba(255,255,255,.84)';
    c.beginPath();c.arc(0,0,40,0,2*pi);c.fill();
    const axes=[[1,0,0],[0,-1,0],[0,0,1]].map((v,i)=>({
      x:dot(v,f.worldRight)*28,y:dot(v,f.worldDown)*28,z:dot(v,f.worldCam),
      name:'XYZ'[i],color:['#d44547','#188457','#2860db'][i]
    })).sort((a,b)=>a.z-b.z);
    c.lineCap='round';c.textAlign='center';c.textBaseline='middle';c.font='bold 10px Arial';
    for(const {x,y,color,z,name} of axes){
      c.globalAlpha=z<-.2?.62:1;
      c.strokeStyle=c.fillStyle=color;
      c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke();
      c.beginPath();c.arc(x,y,8,0,2*pi);c.fill();
      c.fillStyle='white';c.fillText(name,x,y+.5);
    }
    c.restore();
  }
  function folded(c, m, atlas, W, H, view, t, zoom = 1, mark = null) {
    const frame = camera(m, W, H, view, t, zoom);
    const { faces, points, turn, toScreen, facing } = frame;
    if (view.grid && c.canvas.isConnected) floorGrid(c, m, W, H, frame);
    const sorted = faces[0]?.uv
      ? m.pouch && m.windowCut
        ? [...faces.filter((f) => facing(f) < 0), ...faces.filter((f) => facing(f) >= 0)]
        : faces
      : ordered(faces, facing);
    if (turn > 0 && frame.power) castShadow(c, W, H, frame);
    B.renderPerspective(c, m, atlas, W, H, frame, sorted, mark, t);
    if(view.axes && c.canvas.isConnected) compass(c,W,H,frame);
    if (view.pivot && c.canvas.isConnected) {
      const [x, y] = toScreen(frame.center);
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.arc(0, 0, 7, 0, 2 * pi);
      c.moveTo(-12, 0);
      c.lineTo(12, 0);
      c.moveTo(0, -12);
      c.lineTo(0, 12);
      c.strokeStyle = 'white';
      c.lineWidth = 3.8;
      c.stroke();
      c.strokeStyle = '#2356e7';
      c.lineWidth = 1.6;
      c.stroke();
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
  Object.assign(B, { pieces, folded, stage, foldPhase, camera, preset, fitFrame });
})(globalThis.Box31);
