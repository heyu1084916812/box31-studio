(function (B) {
  'use strict';
  const { Q, add, pos, flat, ease, hinge, foldTube, foldBand, foldCarton, foldWrap,
    foldPouch, foldMailer, foldTuck } = B.folding;
  function pieces(m, t) {
    const { w, h } = m, parts = [];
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
    if (m.tube) return foldTube(m, t, parts, put);
    if (m.product === 'band') return foldBand(m, t, parts, put);
    if (m.product && !m.pouch) return B.productPieces(m,t,ease);
    if (m.kit) {
      B.assemblyPieces(m, t, { flat, hinge, put, ease, add, Q });
      return parts;
    }
    if (m.panels) return foldCarton(m, t, parts, put);
    if (m.wrap) return foldWrap(m, t, parts, put);
    if (m.pouch) return foldPouch(m, t, parts, put);
    if (m.p.slian === 0) return foldMailer(m, t, parts, put);
    return foldTuck(m, t, parts, put);
  }
  Object.assign(B.folding, { pieces });
})(globalThis.Box31);
