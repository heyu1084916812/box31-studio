// Recover material boundaries from the cut graph, not from the artwork or the crease color.
(function (B) {
  'use strict';
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function outline(m) {
    const paths = m.list.filter((it) => it.type === 'cut');
    const knots = paths.flatMap((it) => [it.ps[0][0], it.ps[it.ps.length - 1][0]]);
    const mesh = new Map(),
      key = (a) => a.map((n) => Math.round(n * 1000)).join(':');
    function node(a) {
      const k = key(a);
      if (!mesh.has(k)) mesh.set(k, { a, edges: [] });
      return mesh.get(k);
    }
    function edge(a, b) {
      const x = node(a),
        y = node(b);
      if (x === y || x.edges.some((e) => e.to === y)) return;
      const f = { to: y },
        r = { to: x };
      f.rev = r;
      r.rev = f;
      x.edges.push(f);
      y.edges.push(r);
    }
    for (const it of paths) {
      const ps = it.ps;
      for (let i = 1; i < ps.length + Number(it.closed); i++) {
        const a = ps[i - 1][0],
          b = ps[i - 1][2],
          c = ps[i % ps.length][1],
          d = ps[i % ps.length][0];
        if (distance(a, d) < 0.0001) continue;
        if (distance(a, b) + distance(c, d) < 0.0001) {
          const len = distance(a, d),
            middle = knots
              .filter((k) => Math.abs(distance(a, k) + distance(d, k) - len) < 1e-7)
              .sort((p, q) => distance(a, p) - distance(a, q));
          let last = a;
          for (const q of middle) {
            edge(last, q);
            last = q;
          }
          edge(last, d);
        } else {
          let last = a;
          const count = Math.max(
            5,
            Math.min(32, Math.ceil(Math.sqrt(distance(a, b) + distance(b, c) + distance(c, d)) * 3)),
          );
          for (let j = 1; j <= count; j++) {
            const t = j / count,
              u = 1 - t,
              q = a.map(
                (v, k) => v * u * u * u + 3 * b[k] * t * u * u + 3 * c[k] * u * t * t + d[k] * t * t * t,
              );
            // A perforation can end on the rounded edge rather than at a Bezier node.
            if (m.p.slian === 4 && m.p.zdhxin === 2) {
              const n = distance(last, q);
              for (const k of knots) {
                if (distance(k, last) < 0.0001 || distance(k, q) < 0.0001) continue;
                if (distance(k, last) + distance(k, q) - n < 0.02) {
                  edge(last, k);
                  last = k;
                  break;
                }
              }
            }
            edge(last, q);
            last = q;
          }
        }
      }
    }
    // Close only tiny manufacturing gaps. Slits traversed in both directions have zero area.
    const tips = [...mesh.values()].filter((v) => v.edges.length === 1);
    for (const v of tips) {
      if (v.edges.length !== 1) continue;
      let best = null,
        dist = 0.8;
      for (const u of tips)
        if (u !== v && u.edges.length === 1 && distance(u.a, v.a) < dist) {
          dist = distance(u.a, v.a);
          best = u;
        }
      if (best) edge(v.a, best.a);
    }
    for (const v of mesh.values()) {
      const angle = (e) => Math.atan2(e.to.a[1] - v.a[1], e.to.a[0] - v.a[0]);
      v.edges.sort((a, b) => angle(a) - angle(b));
    }
    const rings = [];
    for (const v of mesh.values())
      for (const start of v.edges) {
        if (start.done) continue;
        let e = start,
          area = 0,
          ring = [];
        do {
          e.done = true;
          const a = e.rev.to.a,
            b = e.to.a,
            es = e.to.edges;
          ring.push(a);
          area += a[0] * b[1] - a[1] * b[0];
          e = es[(es.indexOf(e.rev) + 1) % es.length];
        } while (!e.done);
        if (area > 0.08) rings.push({ area: area / 2, ring });
      }
    rings.sort((a, b) => b.area - a.area);
    const ratio = rings.length ? rings[0].area / (m.w * m.h) : 0;
    return { ratio, rings: rings.map((r) => r.ring) };
  }
  B.outline = outline;
})(globalThis.Box31);
