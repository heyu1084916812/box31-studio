(function (B) {
  'use strict';
  const { Q, mul, add, ease, flat, hinge, spanFrame } = B.folding;
  function foldBand(m, t, parts, put) {
    const { p, xs, w, h } = m;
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
  Object.assign(B.folding, { foldBand });
})(globalThis.Box31);
