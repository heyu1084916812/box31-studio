// Explicit UV faces cannot be tested with the affine inverse in contact.cjs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
for(const k of ['engine','paper','catalog','materials','assembly','surfaces','contour','drafting','plates','rigs','fold'])
  require('../panel/'+k);
if(!fs.existsSync('panel/refs.json'))process.exit(0);
const B=Box31;
const area=q=>Math.abs(q.reduce((s,[x,y],i)=>{
  const [a,b]=q[(i+1)%q.length];return s+x*b-y*a;
},0))/2;
const sheets=require('../panel/refs.json').map(B.referenceSheet);
const styles=B.installPlates(sheets).flatMap(f=>f.styles).filter(s=>s.spec.flex||s.spec.bandForm||s.spec.pillow);
let frames=0;
for(const s of styles){
  const p=B.selectStyle(B.defaults,s);
  const m=B.sketch(p);
  assert(!m.flatPlate,s.label);
  assert.deepEqual(m.list,s.sheet.list);
  assert(B.sketch({...p,keepRatio:0}).flatPlate);
  const flat=B.pieces(m,0);
  const material=B.outline(m).rings.reduce((a,r)=>a+area(r),0);
  assert(Math.abs(flat.reduce((a,f)=>a+area(f.uv),0)-material)<.00001*material,s.label);
  for(const f of flat) for(const [i,q] of f.uv.entries())
    assert(Math.hypot(...f.poly[i].map((x,k)=>x-(q[k]||0)))<1e-4,s.label);
  for(const [scale,fillLevel] of [[1,100],[.76,35],[1,0]]){
    const q={...p,fillLevel};
    B.changeValue(q,'sheetWidth',q.sheetWidth*scale);
    const model=B.sketch(q);
    const source=B.drawing(model);
    for(let j=0;j<=40;j++){
      const frame=B.camera(model,480,510,B.preset(['product','under','side'][j%3]),j/40,1);
      frames++;
      for(const f of frame.faces){
        assert(Math.abs(1-Math.hypot(...f.n))<.001,s.label+' invalid normal');
        for(const v of f.normals||[])assert(Math.abs(1-Math.hypot(...v))<.001,s.label);
        for(const [u,v] of f.uv)assert(u>=-.01&&u<=model.w+.01&&v>=-.01&&v<=model.h+.01,s.label);
        for(const a of f.poly)assert(frame.project(a)[2]>0&&frame.toScreen(a).every(Number.isFinite),s.label);
      }
      if(j===40&&s.spec.flex){
        const faces=frame.faces.filter(f=>f.name==='正膜'||f.name==='背膜');
        const at=y=>faces.flatMap(f=>f.poly).filter(p=>Math.abs(p[1]-y)<.001).map(p=>p[2]);
        const body=at(model.h/2),seal=at(0);
        assert(Math.max(...body)-Math.min(...body)>=Math.max(...seal)-Math.min(...seal)-.001,s.label);
        if(fillLevel===100)assert(Math.max(...body)-Math.min(...body)>40*scale,s.label);
      }
    }
    assert.deepEqual(B.drawing(model),source);
  }
}
console.log(styles.length,'explicit UV models,',frames,'curved poses, sheet coverage and camera OK');
