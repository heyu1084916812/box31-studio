(function (B) {
  'use strict';
  const { add, dot, sub, ease, pos, pieces } = B.folding;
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
  Object.assign(B.folding, { pose, body, ordered });
})(globalThis.Box31);
