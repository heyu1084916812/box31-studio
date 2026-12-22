const assert = require('node:assert/strict');
for (const name of ['engine', 'paper', 'catalog', 'materials', 'assembly', 'contour', 'surfaces', 'fold'])
  require('../panel/' + name);
const B = Box31;
let count = 0;
const options = new Set();
for (const family of B.families)
  for (const style of family.styles) {
    const p = B.selectStyle(B.defaults, style),
      stock = B.stockOf(p);
    assert.equal(p[stock.key], stock.gauge);
    for (const choice of stock.choices) {
      const next = B.chooseStock(p, choice.id),
        g = B.stockOf(next);
      assert.equal(next[g.key], choice.gauge);
      assert.equal(B.currentStyle(next), style);
      const m = B.sketch(next),
        rings = B.outline(m);
      assert(rings.ratio > 0.1, `unclosed ${style.id}/${choice.id}`);
      assert(B.pieces(m, 1).every((f) => f.poly.flat().every(Number.isFinite)));
      assert.equal(B.dieChanged(p, next), stock.gauge !== g.gauge || next.kdhxin !== p.kdhxin);
      const [lo, hi] = B.gaugeRange[g.key];
      assert(g.gauge >= lo && g.gauge <= hi);
      options.add(choice.id);
      count++;
    }
  }
assert.equal(options.size, 27);
const base = { ...B.defaults, slian: 1, hzcd2: 146, schxin: 1 };
const kraft = B.chooseStock(base, 'kraft');
assert.equal(B.svg(B.sketch(base)), B.svg(B.sketch(kraft)));
assert.notEqual(B.svg(B.sketch(base)), B.svg(B.sketch(B.chooseStock(base, 'light'))));
assert(!B.dieChanged(base, kraft));
assert(!B.dieChanged(kraft, { ...kraft, zzhd2Finish: 'gloss' }));
assert.throws(() => B.chooseStock(base, 'al'), /不适用/);
const snap = B.selectStyle(kraft, B.families[2].styles[2]);
assert.equal(snap.hzcd2, 146);
assert.equal(B.stockOf(snap).id, 'kraft');
const film = B.selectStyle(snap, B.families[7].styles[1]);
assert.equal(B.stockOf(film).id, 'al');
const pouch = B.chooseStock(film, 'pe');
assert.equal(pouch.filmGauge, 0.07);
assert(Math.abs(B.pieces(B.sketch(pouch), 1)[1].poly[2][2] + 0.07) < 1e-5);
const back = B.selectStyle(pouch, B.families[1].styles[1]);
assert.equal(back.schxin, 1);
assert.equal(back.hzcd2, 146);
assert.equal(B.stockOf(back).id, 'kraft');
const auto = B.chooseStock({ ...base, slian: 6 }, 'auto');
assert.equal(auto.board, 2.5);
B.changeValue(auto, 'caseL', 550);
assert.equal(auto.board, 3.5);
B.changeValue(auto, 'board', 3.2);
B.changeValue(auto, 'caseL', 280);
assert.equal(auto.board, 3.2);
assert(B.stockOf(auto).custom);
assert.equal(B.stockOf(auto).id, 'c');
assert.equal(B.chooseStock(auto, 'c').board, 3.5);
const paperE = B.chooseStock({ ...base, slian: 2, hegk3: 4 }, 'paperE');
assert.equal(paperE.kdhxin, 3);
const horizontal = { ...paperE, zzhd2Grain: 'horizontal' };
assert(!B.dieChanged(paperE, horizontal));
assert.equal(B.svg(B.sketch(paperE)), B.svg(B.sketch(horizontal)));
const [x, y, strength] = B.surface(B.stockOf(paperE), { s: 3 });
assert(x > 0 && y === 0 && strength > 0);
assert.deepEqual(B.surface(B.stockOf(horizontal), { s: 3 }), [0, x, strength]);
assert.equal(B.surface(B.stockOf(horizontal), { s: 0.1 })[2], 0);
assert.equal(B.surface(B.stockOf(kraft), { s: 3 })[2], 0);
assert.equal(B.currentStyle(B.selectStyle(paperE, B.currentStyle(paperE), true)).id, '2-4');
console.log(
  'Stock:',
  count,
  'compatible die/stock combinations, manual override, auto sizing, geometry and history identities OK',
);

// Resize every V3.1 style without changing the requested dimensions.
let sizedCount=0;
for(let t=0;t<=5;t++)for(const style of B.families[t].styles){
  for(const dims of [[80,60,85],[125,80,165],[190,110,214],[62,72,43],[45,33,52]]){
    const p=B.selectStyle(B.defaults,style);
    B.dimensionKeys(t).forEach((k,i)=>p[k]=dims[i]);
    B.sizeToFit(B.fitStock(p));
    assert.deepEqual(B.dimensionKeys(t).map(k=>p[k]),dims);
    const m=B.sketch(p);
    assert(B.outline(m).ratio>.1,style.id+' '+dims);
    for(const stage of [0,.65,.86,1])
      assert(B.pieces(m,stage).every(f=>f.poly.flat().every(Number.isFinite)));
    sizedCount++;
  }
}
const sized=B.sizeToFit({...B.defaults,slian:1,hzcd2:80,hegk:2});
const double=B.selectStyle(sized,B.families[2].styles[6]);
assert.equal(double.hzcd2,80);
assert(double.cskd*6<=80);
B.sizeToFit(B.changeValue(sized,'cskd',18),'cskd');
B.sizeToFit(B.changeValue(sized,'hzcd2',150),'hzcd2');
assert.equal(sized.cskd,18);
assert.equal(B.sizeToFit({...sized,sizePins:{}}).cskd,37.5);
console.log(sizedCount,'recommended cartons, outlines and poses OK');

let catalogCases=0;
for(let t=6;t<12;t++)for(const style of B.families[t].styles){
  for(const scale of [.55,1,1.6]){
    const p=B.selectStyle(B.defaults,style);
    if(!B.canSize(p))continue;
    for(const key of B.dimensionKeys(t,p))p[key]*=scale;
    const before=B.dimensionKeys(t,p).map(key=>p[key]);
    B.sizeToFit(B.fitStock(p));
    assert.deepEqual(B.dimensionKeys(t,p).map(key=>p[key]),before);
    assert.equal(B.checkNet(p),'',style.id+' '+scale);
    const m=B.sketch(p);
    assert(B.outline(m).ratio>.1,style.id+' '+scale);
    assert(B.pieces(m,1).every(f=>f.poly.flat().every(Number.isFinite)));
    catalogCases++;
  }
}
console.log(catalogCases,'additional catalog sizing cases OK');
