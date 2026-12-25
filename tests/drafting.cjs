const assert = require('node:assert/strict');
for (const k of ['engine', 'paper', 'materials', 'catalog', 'assembly', 'contour', 'drafting', 'surfaces', 'fold'])
  require('../panel/' + k);
const B = Box31;
{
  const pouch=B.sketch({...B.defaults,slian:7,pouchStyle:0,doubleCut:5});
  const before=B.svg(pouch), issue=B.checkOutput(pouch,6);
  assert.match(issue.warning,/出血重叠.*10 mm.*5 mm/);
  assert.equal(issue.paths.length,2,'retain preview paths');
  for(const output of [B.drawing,B.drawingSVG]){
    assert.throws(()=>output(pouch,{bleed:6}),/出血重叠/);
    assert.throws(()=>output(pouch,{bleed:3.05,confirmedOverlap:issue}),/步长/);
    assert.throws(()=>output(pouch,{bleed:NaN}),/出血位/);
    assert.throws(()=>output({...pouch,outline:{ratio:0,rings:[]}}),/轮廓未闭合/);
  }
  assert.throws(()=>B.drawing(pouch,{bleed:6,confirmedOverlap:issue}),/出血重叠/);
  const current=B.checkOutput(pouch,6);
  assert(B.drawingSVG(pouch,{bleed:6,confirmedOverlap:current}).includes('id="bleed_2"'));
  assert.throws(()=>B.drawing(pouch,{bleed:6}),/出血重叠/);
  assert.throws(()=>B.drawing(pouch,{bleed:7,confirmedOverlap:current}),/出血重叠/);
  assert.throws(()=>B.drawing(B.sketch(pouch.p),{bleed:6,confirmedOverlap:current}),/出血重叠/);
  assert.equal(B.checkOutput(pouch,5).warning,'','touching offsets are allowed');
  assert.equal(B.svg(pouch),before);
  for(const j of [0,3,14]){
    const kit=B.sketch({...B.defaults,slian:8,kitStyle:j,sheetGap:12});
    assert.equal(B.checkOutput(kit,6).warning,'');
    assert.throws(()=>B.drawing(kit,{bleed:6.1,dims:false}),/出血重叠/);
  }
  const single=B.sketch({...B.defaults,slian:7,pouchStyle:1});
  assert.equal(B.checkOutput(single,20).warning,'');
  // Two triangular blanks share a bounding box region but have a 7.07 mm gap.
  const diagonal={outline:{ratio:.3,blanks:2,rings:[
    [[0,0],[30,0],[0,30]], [[30,10],[30,30],[10,30]]
  ]}};
  assert.equal(B.checkOutput(diagonal,3.5).warning,'');
  assert.match(B.checkOutput(diagonal,3.6).warning,/7.071 mm/);
  console.log('Output checks: two and three blanks, holes, tangent edges, oblique gaps and one-sheet confirmation OK');
}
const filenames=new Set();
function checkName(m) {
  const name=B.exportName(m,'刀模');
  assert(!/[<>:"/\\|?*\x00-\x1f]/.test(name),name);
  assert(!filenames.has(name.toLowerCase()),'Duplicate export name: '+name);
  filenames.add(name.toLowerCase());
}
function checkSize(m,caption,dims,drawing,svg) {
  const expected=caption+'  '+dims.map(B.fmt).join(' × ')+' mm';
  assert.equal(B.sheetInfo(m).sizes,expected,m.title);
  assert.equal(drawing.labels.find(l=>l.align==='right').text,expected,m.title);
  assert(svg.includes('>'+expected+'</text>'),m.title);
}
let count = 0;
for (const family of B.families) for (const style of family.styles) {
  const m = B.sketch(B.selectStyle(B.defaults, style));
  const original = B.svg(m);
  const bare = B.drawing(m, { dims: false });
  assert(bare.margin >= 15 && bare.labels.length === 0);
  assert(bare.list.every((it) => it.ps.length === 2 && !it.closed));
  const match = (n, i) => Math.abs(n - B.bounds(m.list)[i]) < 0.00001;
  assert(B.bounds(bare.list).every(match), style.id);
  const rings = B.outline(m).rings;
  for (const d of [0.1, 3, 5, 20]) {
    const paths = B.bleeds(m, d);
    assert.equal(paths.length, m.kit?.sheets.length || m.pouch?.sheets.length || 1);
    for (const [i, path] of paths.entries()) {
      const ring = rings[i];
      assert(path.closed && path.ps.length > 3);
      const expected = B.bounds([{ ps: ring.map((v) => [v,v,v]) }])
        .map((v, j) => v + (j < 2 ? -d : d));
      assert(B.bounds([path]).every((v, j) => Math.abs(v - expected[j]) < 0.02), style.id);
      // Every output vertex must lie on the exterior offset, even in narrow slots.
      for (const [p] of path.ps) {
        let nearest = Infinity;
        for (let j = 0; j < ring.length; j++) {
          const [x, y] = ring[j], [a, b] = ring[(j+1) % ring.length];
          const u = a - x, v = b - y;
          const t = Math.min(1, Math.max(0, ((p[0]-x)*u + (p[1]-y)*v) / (u*u+v*v)));
          nearest = Math.min(nearest, Math.hypot(p[0]-x-t*u, p[1]-y-t*v));
        }
        assert(Math.abs(nearest-d) < 0.02, style.id + ' distance ' + nearest);
      }
    }
  }
  const spec = B.drawing(m, { bleed: 3 });
  const svg = B.drawingSVG(m, { bleed: 3 });
  checkName(m);
  if(family.key==='pouchStyle')checkSize(m,'袋宽 × 袋高',[m.p.bagW,m.p.bagH],spec,svg);
  assert.equal((svg.match(/<path /g) || []).length, spec.list.length);
  assert.equal((svg.match(/<text /g) || []).length, spec.labels.length);
  assert(spec.margin > 18 && spec.pens.cut.width === spec.pens.crease.width);
  assert(!/NaN|undefined|Infinity/.test(svg));
  assert(spec.topMargin>spec.bottom && spec.labels.filter(l=>l.role==='header').length===2);
  for(const {at:[x,y],size,role} of spec.labels){
    assert(x>=-spec.margin+15 && x<=spec.w+spec.margin-15 &&
      y>=-spec.topMargin+15 && y<=spec.h+spec.bottom-15,style.id+' '+role);
    assert(size*25.4/72>=3.99);
  }
  assert(!/LAYER_BLEED|LAYER_DIMENSION/.test(B.drawingSVG(m, { dims: false })));
  assert.equal(B.svg(m), original);
  count++;
}
console.log('Drawing: independent paths, labels, sheet margins and exterior offsets for', count, 'styles');

{
  const names=new Set();
  for(const hegk of [0,1,2])for(const schxin of [0,1,2,3]){
    const m=B.sketch({slian:1,hegk,schxin});
    const name=B.exportName(m,'刀模',{productName:'茶礼 <A:B>/C?*|'});
    assert(name.includes('茶礼') && name.includes('120x60x160') && !/[<>:"/\\|?*]/.test(name),name);
    assert(name.includes(B.currentStyle(m.p).label) && name.includes(B.options.schxin[schxin]));
    names.add(name);
  }
  assert.equal(names.size,12);
  const lock=B.sketch({slian:1,hegk:2,csk:0});
  assert.notEqual(B.exportName(lock,'图稿'),B.exportName(B.sketch({...lock.p,csk:1}),'图稿'));
  const name=B.exportName(lock,'烫金_层1_'+'测试'.repeat(80)+'_374.5x312mm',{productName:'CON.txt%2F'});
  assert(!/^(con\.|.*%)/i.test(name) && name.length<160 && name.endsWith('_374.5x312mm'),name);
  const front=B.sketch({slian:1,hzkc:1});
  assert.notEqual(B.exportName(front,'折叠'),B.exportName(B.sketch({...front.p,hzkc:2}),'折叠'));
}

{
  const example=B.sketch({slian:2,hegk3:2,csk:0,hzcd2:320,hzkd2:270,hzgd2:130});
  const options={productName:'测试 <A&B>',bleed:3};
  const drawing=B.drawing(example,options);
  const parts=drawing.labels.filter(l=>l.role==='part');
  assert.deepEqual(parts.map(l=>l.text),['15','320','270','320','269.5','16.5','269.5','130','175']);
  assert(parts.every(l=>l.size>44));
  const svg=B.drawingSVG(example,options);
  assert(svg.includes('测试 &lt;A&amp;B&gt;') && svg.includes('扣底盒') && svg.includes('插孔-矩形'));
  assert(!/防尘翼高|出血 3|粘口|压痕线|裁切线|产品名称|____|\d{4}-\d{2}-\d{2}/.test(svg));
  assert(svg.includes('LAYER_BLEED') && svg.includes('text-anchor="end"'));
  const header=drawing.labels.filter(l=>l.align);
  assert.deepEqual(header.map(l=>l.align),['left','left','right']);
  assert(header.every(l=>l.at[1]===header[0].at[1]));
  const detail=d=>d.labels.filter(l=>l.role==='detail').map(l=>[l.key,l.text]);
  assert.deepEqual(detail(drawing),[['zsjg','135'],['cskd','30'],['csgd','17']]);
  for(const schxin of [0,1,2,3]){
    const m=B.sketch({slian:1,hegk:2,schxin,zsjg:2,cskd:32,csgd:18});
    const d=B.drawing(m,{bleed:3});
    assert.deepEqual(detail(d),[['zsjg','32'],['cskd','32'],['csgd','18']]);
    const wing=d.labels.find(l=>l.key==='zsjg');
    assert(wing.at[0]>m.xs[m.lids[0].mate] && wing.at[0]<m.xs[m.lids[0].mate+1]);
  }
  const narrow=B.drawing(B.sketch({slian:10}),{productName:'瓶装气泡水'.repeat(5)});
  assert(narrow.labels.at(-3).at[1]<narrow.labels.at(-1).at[1]);
  assert(narrow.labels.filter(l=>l.align).every(l=>l.maxWidth>0));
  assert(!B.drawingSVG(example,{...options,dims:false}).includes('产品名称'));
}
const fs=require('node:fs');
assert.throws(()=>B.referenceSheet(['abc','<script>',[['cut',0,1,2,3]]]));
assert.throws(()=>B.referenceSheet(['abc','title',[['cut',0,1,NaN,3]]]));
if (fs.existsSync('panel/refs.json')) {
  const sheets=JSON.parse(fs.readFileSync('panel/refs.json','utf8')).map(B.referenceSheet);
  for (const m of sheets) {
    const output=B.drawing(m);
    assert(output.margin>=15 && output.labels.filter(l=>l.role==='total').length===2);
    assert(m.list.some(it=>it.type==='cut'));
    const svg=B.drawingSVG(m);
    checkSize(m,'展开尺寸',[m.w,m.h],output,svg);
    assert(!/undefined|Infinity|NaN/.test(svg));
    for (const type of new Set(m.list.map(it=>it.type)))
      assert(svg.includes('LAYER_'+type.toUpperCase()),m.title);
  }
  require('../panel/plates');
  require('../panel/rigs');
  const rigs=fs.existsSync('panel/rigs.json')?require('../panel/rigs.json'):{};
  const styles=B.installPlates(sheets,rigs).flatMap(f=>f.styles);
  assert.equal(styles.length,sheets.length);
  assert.equal(new Set(styles.map(s=>s.id)).size,styles.length);
  let folded=0;
  for (const style of styles) {
    const p=B.selectStyle(B.defaults,style), original=B.sketch(p);
    checkName(original);
    function checkPlateSize(model,output) {
      const {plateL,plateW,plateH}=model.p;
      const [caption,dims]=style.spec.xs ? ['成盒尺寸',[plateL,plateW,plateH]] :
        style.spec.bag!==undefined ? ['袋宽 × 袋高',[plateL,plateH]] : ['展开尺寸',[model.w,model.h]];
      checkSize(model,caption,dims,output,B.drawingSVG(model));
    }
    checkPlateSize(original,B.drawing(original));
    assert.equal(B.currentStyle(p),style);
    assert.deepEqual(original.list,style.sheet.list,style.label);
    if (!original.flatPlate) folded++;
    if (style.spec.opening) {
      const d=B.drawing(original);
      assert.equal(d.windows.length,1);
      assert.equal(d.list.filter(it=>it.opening).length,d.windows[0].ps.length);
      const customWindow={registration:d.registration,paths:d.windows.map(it=>it.ps)};
      assert.deepEqual(B.drawing(B.sketch({...p,customWindow})).windows,d.windows);
    }
    const first=style.fields[0];
    B.changeValue(p,first,+(p[first]*1.15).toFixed(3));
    const m=B.sketch(p), outline=B.outline(m);
    assert(m.w>original.w && outline.ratio>.1,style.label);
    const check=B.checkOutput(m,3);
    if(check.warning){
      assert.equal(style.label,'精装折叠书型盒');
      assert.throws(()=>B.drawing(m,{bleed:3}),/出血重叠/);
    }
    const output=B.drawing(m,{bleed:3,confirmedOverlap:check});
    checkPlateSize(m,output);
    assert(output.registration && output.registration!==B.registration(original));
    assert.equal(output.list.filter(it=>it.type==='bleed').length,outline.blanks);
    if (style.label.endsWith(' 362080')) assert.equal(outline.blanks,4);
    for (const t of [0,.5,.86,1]) {
      const frame=B.camera(m,700,530,B.preset('product'),t);
      assert(frame.points.length && frame.points.every(pt=>frame.toScreen(pt).every(Number.isFinite)),style.label);
    }
    B.resetPlate(p,style);
    assert.deepEqual(B.sketch(p).list,original.list);
  }
  console.log('Editable dies, original coordinates, resizing, view, outer bleeds and export:',styles.length,'animated:',folded);
}

// The AI layer may return the inner loop before its enclosing Bézier path.
const loop=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]].map(p=>[p,p,p]);
const paths=[loop(125,130,145,150),loop(95,110,165,190)];
paths[1][1][2]=[174,130];
const base=B.sketch({slian:1}), registration=B.registration(base);
const customWindow={registration,paths};
const shape=B.sketch({slian:1,hzkc:1,windowShape:3,customWindow});
assert.equal(B.registration(shape),registration);
const win=B.drawing(shape);
assert.deepEqual(win.windows.map(it=>it.ps), paths);
assert.equal(win.list.filter(it=>it.opening).length,8);
assert(B.drawingSVG(shape).includes('LAYER_WINDOW'));
const spans=shape.list.filter(it=>it.type==='crease' && it.ps.every(([p])=>p[0]===135))
  .map(it=>it.ps.map(([p])=>+p[1].toFixed(3)));
assert.deepEqual(spans,[[76.5,110],[130,150],[190,235.5]]);
assert.deepEqual(B.bleeds(shape,3),B.bleeds(base,3));
assert.throws(()=>B.sketch({slian:1,hzcd2:170,customWindow}),/刀模已变化/);
assert.throws(()=>B.sketch({slian:1,customWindow:{registration,paths:[loop(-2,100,30,180)]}}),/材料内/);
assert.throws(()=>B.sketch({slian:1,customWindow:{registration,paths:[[[null]]]}}),/无效/);
console.log('Cross-panel compound curves, clipped creases and registration OK');
