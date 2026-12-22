const assert = require('node:assert/strict');
const fs = require('node:fs');
for (const k of ['engine','paper','materials','catalog','assembly','contour','drafting','surfaces','rigs','plates','fold'])
  require('../panel/'+k);
const B=Box31;
const triangle=[[[0,0],[10,0],[0,10]]];
const panel=parent=>[0,parent,[],[],triangle,[]];
assert(B.validRig([1,[],[panel(-1)]]));
assert(!B.validRig([1,[],[panel(1),panel(0)]]));
assert(!B.validRig([1,[],[panel(2)]]));
assert(!B.validRig([1,[],[[0,-1,[],[],[],[]]]]));
if(!fs.existsSync('panel/refs.json')||!fs.existsSync('panel/rigs.json')){
  console.log('Fold graph validation OK. No local motion pack.');
  process.exit(0);
}
const sheets=require('../panel/refs.json').map(B.referenceSheet);
const pack=require('../panel/rigs.json');
const styles=B.installPlates(sheets,pack).flatMap(f=>f.styles).filter(s=>s.spec.rig);
assert.equal(styles.length,Object.keys(pack).length);
assert(styles.length>0);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const area=poly=>Math.abs(poly.reduce((s,[x,y],i)=>{
  const [u,v]=poly[(i+1)%poly.length];
  return s+x*v-y*u;
},0))/2;
const span=(faces,k)=>{
  const v=faces.flatMap(f=>f.poly.map(p=>p[k]));
  return Math.max(...v)-Math.min(...v);
};
let frames=0,panels=0;
for(const s of styles){
  const p=B.selectStyle(B.defaults,s),m=B.sketch(p);
  assert(m.rig&&!m.flatPlate,s.label);
  assert(B.sketch({...p,keepRatio:0}).flatPlate);
  assert.deepEqual(m.list,s.sheet.list);
  assert.equal(B.drawing(m).labels.filter(l=>l.role==='total').length,2);
  const {rings,blanks}=B.outline(m);
  const material=rings.reduce((n,q,i)=>n+(i<blanks?1:-1)*area(q),0);
  const flat=B.rigPieces(m,0);
  assert.equal(new Set(flat.map(f=>f.rigFace)).size,m.rig.panels.length,s.label);
  panels+=m.rig.panels.length;
  const covered=flat.reduce((a,f)=>a+area(f.uv),0);
  assert(Math.abs(covered-material)<material*.0001,s.label+' material '+covered+' vs '+material);
  for(const f of flat) for(const [i,q] of f.uv.entries())
    assert(dist(f.poly[i],[...q,0])<1e-4,s.label+' UV mismatch');
  const final=B.rigPieces(m,1);
  assert(span(final,2)>1,s.label+' has no depth');
  if(/ 36208[01]$/.test(s.label))assert(span(final,0)<132&&span(final,1)<47&&span(final,2)<110,s.label);
  if(/ 361011(02|05)?$/.test(s.label))assert(span(final,1)<100,s.label+' lining detached');
  if(/ 12802001$/.test(s.label))assert(span(final,2)<172,s.label+' sliding tray detached');
  if(s.label.endsWith(' 240110')){
    const tab=m.rig.panels.findIndex(p=>p.slot);
    const {parent,hinge:[x,y]}=m.rig.panels[tab];
    const dot=(u,v)=>u.reduce((n,x,j)=>n+x*v[j],0);
    const point=(f,x,y)=>f.o.map((n,j)=>n+f.u[j]*x+f.v[j]*y);
    let through=0,peak=0;
    for(let j=0;j<=140;j++){
      const fs=B.rigPieces(m,.86+j*.001);
      const tongue=fs.filter(f=>f.rigFace===tab),base=fs.find(f=>f.rigFace===parent);
      const face=fs.find(f=>f.rigFace===m.rig.panels[tab].slot[0]);
      const slit=point(face,408.95257,201.1);
      const angle=Math.acos(dot(base.n,tongue[0].n))*180/Math.PI;
      peak=Math.max(peak,angle);
      if(j===140)assert(Math.abs(angle-90)<.001);
      assert(dist(point(base,x,y),point(tongue[0],x,y))<1e-6);
      // Intersect every tab edge with the receiving wall and check the
      // original slit in local coordinates, including the rebound.
      for(const f of tongue) {
        const pts=f.poly.map(q=>{
          const v=q.map((n,k)=>n-slit[k]);
          return [dot(v,face.u),dot(v,face.n),dot(v,face.v)];
        });
        for(const [i,[u,v,w]] of pts.entries()){
          if(w>=0)assert(v<0,'tip protrudes through receiver');
          const [a,b,c]=pts[(i+1)%pts.length];
          if((w<0)===(c<0))continue;
          const k=w/(w-c),offset=u+k*(a-u),height=v+k*(b-v);
          assert(Math.abs(offset)<30.5&&height> -1&&height<0,'missed slot');
          through++;
        }
      }
    }
    assert(through>100&&peak>100,'insertion and spring-back');
  }
  if(/ 1883[01]0$/.test(s.label)){
    // Check the shared material vertex on both sides of each cap, including
    // poses between keys. The round stock uses a slightly asymmetric score.
    const sphere=s.label.endsWith('188310');
    for(const j of [0,1]){
      const tongue=(sphere?67:33)+j,receiver=15+j*2;
      const [left,,width]=m.rig.panels[receiver-1].rect;
      const pos=(f,x,y)=>f.o.map((v,i)=>v+f.u[i]*x+f.v[i]*y);
      const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
      let entries=0,peak=0;
      for(let k=0;k<=160;k++){
        const faces=B.rigPieces(m,1-k*.00005);
        const socket=faces.find(q=>q.rigFace===receiver);
        const origin=pos(socket,left+width/2,m.rig.panels[receiver].hinge[1]);
        const carrier=faces.find(q=>q.rigFace===7+2*j);
        const tabs=faces.filter(q=>q.rigFace===tongue);
        const [l,t]=m.rig.panels[tongue].hinge;
        assert(dist(pos(tabs[0],l,t),pos(carrier,l,t))<1e-5);
        const degrees=Math.acos(dot(tabs[0].n,carrier.n))*180/Math.PI;
        peak=Math.max(peak,degrees);
        if(!k)assert(Math.abs(degrees-90)<.001);
        for(const tab of tabs){
          const pts=tab.poly.map(q=>[socket.u,socket.v,socket.n].map(axis=>
            dot(q.map((v,i)=>v-origin[i]),axis)));
          for(const [i,[x,y,z]] of pts.entries()){
            const [r,u,h]=pts[(i+1)%pts.length];
            if(z*h>=0)continue;
            const frac=z/(z-h),depth=(y+(u-y)*frac)*(j?1:-1);
            assert(Math.abs(x+(r-x)*frac)<14&&depth>0&&depth<1,s.label+' missed cap slot');
            entries++;
          }
        }
      }
      assert(entries>100 && peak>92,s.label+' cap insertion and return');
    }
    const [x,y,b]=sphere?[119.5,103.218,321.782]:[120.4,83.1,344.9];
    for(let j=0;j<=120;j++){
      const faces=B.rigPieces(m,j/120);
      for(const v of [y,b]){
        const pts=faces.flatMap(f=>f.uv.flatMap(([l,t],i)=>Math.hypot(l-x,t-v)<.01?[f.poly[i]]:[]));
        assert(pts.length>=2 && pts.every(q=>dist(pts[0],q)<.2),s.label+' detached shoulder at '+j);
      }
    }
  }
  const angles=['product','front','under'].map(B.preset);
  for(const t of [0,.08,.15,.28,.42,.56,.7,.82,.86,.94,.98,1]){
    const views=angles.map(v=>B.camera(m,640,530,v,t));
    for (const frame of views) {
      frames++;
      assert.equal(frame.faces.length,flat.length);
      assert(frame.points.every(q=>frame.project(q)[2]>0&&frame.toScreen(q).every(Number.isFinite)),s.label);
    }
    for (const f of views[0].faces) {
      if(m.rig.panels[f.rigFace].slot) continue; // elastic tab checked below
      const [a,b]=f.poly,[u,v]=f.uv;
      assert(Math.abs(dist(a,b)-dist(u,v))<1e-5,s.label+' stretched panel');
    }
  }
}
console.log(styles.length,'fold maps,',panels,'panels,',frames,'projected frames OK');
