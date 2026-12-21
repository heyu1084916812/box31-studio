// Engineering overlay. Coordinates stay in sheet mm, stroke and type sizes in pt.
(function (B) {
  'use strict';
  const pt = 25.4 / 72;
  const pens = {
    cut: { color: '#e14b43', width: 1.2, dash: [] },
    crease: { color: '#277bdb', width: 1.2, dash: [5, 3] },
    seal: { color: '#8338aa', width: 1.2, dash: [2, 2] },
    halfcut: { color: '#b25b16', width: 1.2, dash: [6, 2, 1, 2] },
    perf: { color: '#008076', width: 1.2, dash: [3, 2] },
    bleed: { color: '#008566', width: 1, dash: [7, 3, 1, 3] },
    dimension: { color: '#64748b', width: 0.65, dash: [] },
  };
  const point = (a) => [a, a, a];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const length = (a) => Math.hypot(...a);
  const eps = 1e-7;

  // Parallel offsets can form loops at notches and slits. Split at crossings,
  // then walk the outer face from the leftmost point, keeping paper on the right.
  function exterior(points) {
    const edges = points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      return { a, b, v: sub(b, a), cuts: [0, 1] };
    }).filter((e) => length(e.v) > eps);
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      for (let j = 0; j < i; j++) {
        const f = edges[j], den = cross(e.v, f.v);
        if (Math.abs(den) < 1e-12) continue;
        const d = sub(f.a, e.a), s = cross(d, f.v) / den, t = cross(d, e.v) / den;
        if (Math.min(s, t) < -1e-10 || Math.max(s, t) > 1 + 1e-10) continue;
        if (s > 0 && s < 1) e.cuts.push(s);
        if (t > 0 && t < 1) f.cuts.push(t);
      }
    }
    const nodes = new Map();
    function node(p) {
      const key = p.map((v) => Math.round(v / eps)).join(',');
      if (!nodes.has(key)) nodes.set(key, { p, links: new Set() });
      return nodes.get(key);
    }
    let start;
    for (const { a, v, cuts } of edges) {
      let prev;
      for (const t of cuts.sort((a, b) => a - b)) {
        const n = node(a.map((x, i) => x + t * v[i]));
        if (!start || n.p[0] < start.p[0]) start = n;
        if (prev && prev !== n) {
          n.links.add(prev);
          prev.links.add(n);
        }
        prev = n;
      }
    }
    const ring = [];
    let n = start, from = Math.PI;
    do {
      ring.push(n.p);
      let next, best = Infinity;
      for (const candidate of n.links) {
        const [dx, dy] = sub(candidate.p, n.p);
        const angle = Math.atan2(dy, dx);
        const turn = (angle - from + 2 * Math.PI) % (2 * Math.PI);
        if (turn > 1e-8 && turn < best) {
          best = turn;
          next = candidate;
        }
      }
      if (!next || ring.length > 2 * nodes.size) throw Error('出血轮廓无法闭合，请调整出血位。');
      from = Math.atan2(n.p[1] - next.p[1], n.p[0] - next.p[0]);
      n = next;
    } while (n !== start);
    return ring;
  }
  function offset(ring, d) {
    const points = [], count = ring.length;
    const normals = ring.map((p, i) => {
      const [x, y] = sub(ring[(i + 1) % count], p);
      return Math.atan2(-x, y);
    });
    for (let i = 0; i < count; i++) {
      const p = ring[i], a = normals[(i + count - 1) % count];
      let turn = normals[i] - a;
      if (turn <= -Math.PI + 1e-9) turn += 2 * Math.PI;
      if (turn > Math.PI + 1e-9) turn -= 2 * Math.PI;
      const steps = Math.max(1, Math.ceil(turn / Math.min(0.25, Math.sqrt(0.08 / d))));
      for (let j = 0; j <= steps; j++) {
        if (j && turn < 0) points.push(p);
        const t = a + turn * j / steps;
        points.push([p[0] + d * Math.cos(t), p[1] + d * Math.sin(t)]);
      }
    }
    return { type: 'bleed', closed: true, ps: exterior(points).map(point) };
  }
  const cache = new WeakMap();
  function bleeds(m, distance) {
    if (!distance) return [];
    if (cache.get(m)?.distance === distance) return cache.get(m).paths;
    const outline = m.outline || B.outline(m);
    const count = outline.blanks || m.kit?.sheets.length || m.pouch?.sheets.length || 1;
    if (outline.ratio <= 0.1 || outline.rings.length < count)
      throw Error('请先闭合刀模外轮廓，再开启出血线。');
    const paths = outline.rings.slice(0, count).map((ring) => offset(ring, distance));
    cache.set(m, { distance, paths });
    return paths;
  }

  function dimensions(m, bleed, unit = pt) {
    const list = [], labels = [], gap = bleed + 18 * unit;
    function measure(x, y, len, vertical = false) {
      const xy = (u, v) => vertical ? [x + v, y - u] : [x + u, y + v];
      const line = (a, b) => list.push({ type: 'dimension', closed: false, ps: [point(a), point(b)] });
      const text = B.fmt(len) + ' mm', size = Math.min(10, len / (unit * (text.length * 0.56 + 2)));
      const half = (text.length * 0.28 + 0.6) * size * unit;
      line(xy(0, 0), xy(len / 2 - half, 0));
      line(xy(len / 2 + half, 0), xy(len, 0));
      for (const u of [0, len]) {
        line(xy(u, -4 * unit), xy(u, 4 * unit));
        line(xy(u - 2 * unit, 2 * unit), xy(u + 2 * unit, -2 * unit));
      }
      labels.push({ at: xy(len / 2, 0), text, vertical, size });
    }
    measure(0, -gap, m.w);
    measure(-gap, m.h, m.h, true);
    if (m.flatPlate || m.rig || m.product === 'cup' || m.product === 'label') return { list, labels };
    for (let i = 1; i < Math.min(m.xs.length, 3); i++)
      measure(m.xs[i - 1], m.h + gap, m.xs[i] - m.xs[i - 1]);
    if (!m.product || m.plate) measure(m.w + gap, m.ys[1], m.ys[1] - m.ys[0], true);
    return { list, labels };
  }
  // Local, fixed-size reference plates contain numeric geometry only.
  // Never interpret imported data as SVG markup, scripts or fold instructions.
  function referenceSheet([group,title,segments]) {
    if (![group,title].every(s=>typeof s==='string' && s.length<=60 && !/[<>&"'/\\]/.test(s)) ||
        !Array.isArray(segments) || !segments.length || segments.length>5000) throw Error('参考刀线格式有误');
    const list = segments.map(([type,...v])=>{
      if (!['cut','crease','halfcut','perf','seal'].includes(type) || ![4,8].includes(v.length) ||
          !v.every(n=>Number.isFinite(n) && Math.abs(n)<10000)) throw Error('参考线段格式有误');
      const a=v.slice(0,2), b=v.slice(2,4);
      return {type,closed:false,ps:[[a,a,v.length===8?v.slice(4,6):a],[b,v.length===8?v.slice(6):b,b]]};
    });
    const [l,t,r,b] = B.bounds(list), w=r-l, h=b-t;
    if (!(w>0 && h>0 && w<5400 && h<5400)) throw Error('参考图尺寸超出范围');
    for (const it of list) it.ps=it.ps.map(pt=>pt.map(([x,y])=>[x-l,y-t]));
    return {group,title,list,w,h,product:'reference',xs:[],dims:[+B.fmt(w),+B.fmt(h)]};
  }
  B.referenceSheet = referenceSheet;
  function drawing(m, { dims = true, bleed = 0 } = {}) {
    const { list, labels } = dims ? dimensions(m, bleed) : { list: [], labels: [] };
    const windows = B.windowPaths(m);
    for (const it of m.list) {
      const { type, ps, closed } = it;
      const opening = windows.includes(it) || !!m.windowSegments?.has(it);
      for (let i = 1; i < ps.length + Number(closed); i++) {
        const [a, , out] = ps[i - 1], [b, into] = ps[i % ps.length];
        if (length(sub(a, b)) + length(sub(a, out)) + length(sub(b, into)) < eps) continue;
        list.push({ type, opening, closed: false, ps: [[a, a, out], [b, into, b]] });
      }
    }
    list.push(...bleeds(m, bleed));
    const margin = 15 + bleed + (dims ? 30 * pt : pt);
    return { w: m.w, h: m.h, margin, list, labels, pens, windows,
      registration: m.product==='reference' ? null : B.registration(m) };
  }
  function drawingSVG(m, options) {
    const { w, h, margin, list, labels } = drawing(m, options);
    const fmt = B.fmt, width = fmt(w + 2 * margin), height = fmt(h + 2 * margin);
    const groups = Object.entries({...pens,window:pens.cut}).map(([type, pen]) => {
      const paths = list.filter((it) => (it.opening?'window':it.type) === type);
      if (!paths.length) return '';
      const dash = pen.dash.length ? ' stroke-dasharray="' + pen.dash.map((v) => v * pt).join(' ') + '"' : '';
      const lines = paths.map((it, i) => `<path id="${type}_${i+1}" d="${B.path(it)}"/>`);
      if (type === 'dimension') for (const { at, text, size, vertical } of labels) {
        lines.push(`<text transform="translate(${at.map(fmt).join(' ')}) rotate(${vertical ? -90 : 0})" text-anchor="middle" dy="0.35em" font-family="Arial" font-size="${size * pt}" stroke="none" fill="${pen.color}">${text}</text>`);
      }
      return `<g id="LAYER_${type.toUpperCase()}" stroke="${pen.color}" stroke-width="${pen.width * pt}"${dash}>\n${lines.join('\n')}\n</g>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="${fmt(-margin)} ${fmt(-margin)} ${width} ${height}" fill="none" overflow="visible">
<title>${m.title || B.options.slian[m.p.slian]} ${(m.printDims || m.dims).join(' × ')} mm</title>
<metadata>DESIGN_TEMPLATE · REQUIRES_MANUFACTURER_REVIEW</metadata>
${groups.join('\n')}
<g id="LAYER_ARTWORK"/>
</svg>`;
  }
  Object.assign(B, { pens, bleeds, dimensions, drawing, drawingSVG });
})(globalThis.Box31);
