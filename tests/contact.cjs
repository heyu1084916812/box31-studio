// Independent 3-D contact check: intersect face planes, split their intersection
// at every UV cut, hole, crease boundary and excluded lock root. A midpoint must
// not lie in the interior of both sheets. Flush contacts use separate layer tests.
const assert = require('node:assert/strict');
let cases = 0,
  frames = 0,
  pairs = 0;
for (const k of ['engine', 'paper', 'catalog', 'materials', 'assembly', 'contour', 'surfaces', 'fold'])
  require('../panel/' + k);
const B = Box31;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  sub = (a, b) => a.map((x, i) => x - b[i]),
  world = (f, x, y) => f.o.map((v, i) => v + x * f.u[i] + y * f.v[i]);
function uv(f, p) {
  const a = sub(p, f.o),
    s = dot(a, f.u),
    t = dot(a, f.v),
    u = dot(f.u, f.u),
    v = dot(f.v, f.v),
    k = dot(f.u, f.v),
    d = u * v - k * k;
  return [(v * s - k * t) / d, (u * t - k * s) / d];
}
function inside([x, y], ring) {
  let yes = false;
  for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
    const [a, b] = ring[k],
      [c, d] = ring[i];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) yes = !yes;
  }
  return yes;
}
function rect([x, y], [l, t, w, h], e = 0) {
  return x > l + e && x < l + w - e && y > t + e && y < t + h - e;
}
function cut(a, b, rings) {
  if (Math.abs(dot(a.n, b.n)) > 0.99999999) return;
  let pts = [];
  function edges(f, g) {
    const [x, y, w, h] = f.rect;
    let vals = [dot(f.u, g.n), dot(f.v, g.n), dot(sub(f.o, g.o), g.n)];
    const d = ([u, v]) => vals[0] * u + vals[1] * v + vals[2];
    const box = [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
    const range = box.map(d);
    if (Math.min(...range) > -0.0001 || Math.max(...range) < 0.0001) return false;
    const excluded = (f.exclude || []).map(([l, t, w, h]) => [
      [l, t],
      [l + w, t],
      [l + w, t + h],
      [l, t + h],
    ]);
    for (const ring of [box, ...rings, ...excluded])
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i],
          q = ring[(i + 1) % ring.length],
          dp = d(p),
          dq = d(q);
        if (dp * dq > 0 || Math.abs(dp - dq) < 1e-8) continue;
        const k = dp / (dp - dq),
          z = p.map((v, j) => v + (q[j] - v) * k);
        if (rect(z, f.rect, -0.001)) pts.push(world(f, ...z));
      }
    return true;
  }
  if (!edges(a, b) || !edges(b, a) || pts.length < 2) return;
  const axes = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]))),
    i = axes.indexOf(Math.max(...axes));
  pts.sort((a, b) => a[i] - b[i]);
  function valid(f, p) {
    const q = uv(f, p);
    return (
      rect(q, f.rect, 0.015) &&
      !f.exclude?.some((r) => rect(q, r, -0.01)) &&
      rings.reduce((s, r) => (inside(q, r) ? !s : s), false)
    );
  }
  for (let j = 1; j < pts.length; j++) {
    if (pts[j][i] - pts[j - 1][i] < 0.03) continue;
    const p = pts[j].map((x, k) => (x + pts[j - 1][k]) / 2);
    if (valid(a, p) && valid(b, p)) return [p, uv(a, p), uv(b, p)].map((t) => t.map((z) => +z.toFixed(3)));
  }
}
const plates=[];
if (require('node:fs').existsSync(require('node:path').join(__dirname,'../panel/refs.json'))) {
  require('../panel/drafting');
  require('../panel/plates');
  for (const family of B.installPlates(require('../panel/refs.json').map(B.referenceSheet)))
    for (const style of family.styles) {
      // This plane test assumes affine sheet coordinates. Explicit UV
      // meshes are checked independently in formed.cjs.
      if (style.spec.mode==='展开材质'||style.spec.flex||style.spec.bandForm||style.spec.pillow) continue;
      const p=B.selectStyle(B.defaults,style);
      plates.push(p,{...p,plateL:150,plateW:76,plateH:180});
      if (style.spec.xs) plates.push({...p,plateL:60,plateW:40,plateH:80},{...p,plateL:160,plateW:130,plateH:100});
    }
}
for (const p of [
  ...plates,
  ...[0.25, 0.5, 1, 1.5, 2].map((zzhd2) => ({ slian: 3, stkxin: 2, zzhd2 })),
  ...[8, 9, 10, 11, 12, 13, 14, 15].flatMap((fjhxin) => [
    { slian: 0, fjhxin },
    { slian: 0, fjhxin, zzhd1: 1 },
    { slian: 0, fjhxin, csk: 0 },
  ]),
  ...[0, 1, 2, 3].flatMap((schxin) => [
    ...[7, 8, 9].map((hegk) => ({ slian: 1, schxin, hegk })),
    { slian: 1, schxin, hegk: 5, hzcd2: 80, hzkd2: 75 },
    { slian: 1, schxin, hegk: 6, hzcd2: 85, hzkd2: 90, zzhd2: 1, degd: 42 },
    ...[0.5, 1.5].flatMap((zzhd2) => [
      { slian: 2, kdhxin: schxin, hegk3: 5, zzhd2 },
      { slian: 2, kdhxin: schxin, hegk3: 6, zzhd2, hzcd2: 200 },
    ]),
  ]),
  ...[3, 4, 5, 6].flatMap((hegk) =>
    [2, 0, 1, 3].flatMap((schxin) =>
      [0.5, 1.5, 0.25].map((zzhd2) => ({ slian: 1, hegk, schxin, zzhd2, csk: 0 })),
    ),
  ),
  ...[3, 4].flatMap((hegk3) =>
    [0, 1, 2, 3].map((kdhxin) => ({ slian: 2, hegk3, kdhxin })),
  ),
  ...B.options.kitStyle.flatMap((_,kitStyle) => [
    { slian: 8, kitStyle },
    { slian: 8, kitStyle, kitGauge: 2, kitH: 75, kitW: 90, clearance: 0.3 },
    { slian: 8, kitStyle, kitL: 90, kitW: 60, kitH: 25, flapDrop:20, collarRise:8, thumbRadius:8, cordD:3, kitGauge: 1.5, clearance: 0, sheetGap: 1 },
  ]),
  ...[0, 1, 2].flatMap((caseStyle) =>
    [0, 1].flatMap((seamSide) => [
      { slian: 6, caseStyle, seamSide },
      { slian: 6, caseStyle, seamSide, caseL: 150, caseW: 150, caseH: 65, board: 6, overlap: 60 },
    ]),
  ),
  { slian: 6, caseStyle: 3 },
  { slian: 6, caseStyle: 3, wrapW: 125, wrapH: 95, board: 4 },
  { slian: 7, pouchStyle: 4, hang:1, bagRadius: 4 },
  { slian: 7, pouchStyle: 5 },
  { slian: 7, pouchStyle: 0, hang: 1, bagRadius: 4 },
  { slian: 7, pouchStyle: 2, hang: 1, bagRadius: 4 },
  { slian: 7, pouchStyle: 3, hang: 1, bagRadius: 4 },
  { slian: 1, hzkc:1, windowShape:3, hegk:2 },
  { slian: 2, hzkc:2, windowShape:3, hegk3:2 },
  { slian: 7, pouchStyle: 1, hang: 1, bagRadius: 4 },
  // Adjusted dust wings, shallow lock relief and quarter-width shoulders.
  ...[0,1,2,3].flatMap(d=>[1,2].flatMap(slian=>
    [[79,60,90],[62,72,43]].map(([hzcd2,hzkd2,hzgd2])=>
      B.sizeToFit(B.fitStock({...B.defaults,slian,schxin:d,kdhxin:d,
        hegk:2,hegk3:2,hzcd2,hzkd2,hzgd2}))))),
  // The receiver on a short mirrored carton must clear the inside glue seam.
  { slian: 2, hzcd2: 70, hzkd2: 45, zzhd2: 0.25, kdhxin: 3 },
  { slian: 2, hzcd2: 130, hzkd2: 45, zzhd2: 1.5, kdhxin: 3 },
  { slian: 2, hzcd2: 80, hzkd2: 40, kdhxin: 1 },
  { slian: 2, kdhxin: 2, hegk3: 2, zzhd2: 1.5 },
  { slian: 2, hegk3: 2, csk: 2 },
  { slian: 1, schxin: 1, zzhd2: 1.5, hegk: 2 },
  { slian: 1, schxin: 3, hegk: 2, zzhd2: 2 },
  { slian: 2, hegk3: 2, zzhd2: 2 },
  { slian: 2, hegk3: 2, csk: 0 },
  { slian: 2, tssl: 1, tsys: 1, kdhxin: 3 },
  { slian: 2 },
  { slian: 2, kdhxin: 1 },
  { slian: 2, kdhxin: 2 },
  { slian: 2, kdhxin: 3, hegk3: 2 },
  { slian: 1 },
  { slian: 1, schxin: 2, hegk: 2 },
  { slian: 2, zzhd2: 2 },
  { slian: 2, hzkd2: 90, zzhd2: 0.2 },
  { slian: 2, tsys: 1, tssl: 1 },
  { slian: 2, hzcd2: 80, hzkd2: 60 },
]) {
  const m = B.sketch(p),
    r = B.outline(m).rings;
  cases++;
  const start = p.slian === 0 || p.slian >= 6 || p.hegk >= 3 || p.hegk3 >= 3 ? 0 : 380;
  for (let i = start; i <= 1000; i += 5) {
    const fs = B.pieces(m, i / 1000);
    for (let j = 0; j < fs.length; j++)
      for (let k = 0; k < j; k++) {
        const a = fs[k], b = fs[j];
        const hit = cut(a, b, r);
        pairs++;
        if (hit)
          assert.fail(
            `${JSON.stringify(p)}, ${i / 10}%: ${a.name} cuts ${b.name} at world/UVs ${JSON.stringify(hit)}`,
          );
      }
    frames++;
  }
}
console.log('Contact:', cases, 'configurations,', frames, 'poses,', pairs, 'face pairs');
