(function (B) {
  'use strict';
  const { pi, Q, Z, add, ease, flat, hinge } = B.folding;
  function foldPouch(m, t, parts, put) {
    const { p, xs, w, h } = m;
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
  Object.assign(B.folding, { foldPouch });
})(globalThis.Box31);
