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
const point=(f,x,y)=>f.o.map((v,i)=>v+f.u[i]*x+f.v[i]*y);
const angle=(a,b)=>Math.acos(Math.min(1,Math.max(-1,a.n.reduce((s,x,k)=>s+x*b.n[k],0))))*180/Math.PI;

// The side tongues must physically pass through the original four U cuts.
// Verify both sides of every crossing edge, not only the tip at 100%.
function checkTurnIns(m){
  const {sx,sy,panels}=m.rig;
  const seated=new Set();
  let first=1, peak=0;
  for(let j=0;j<=200;j++){
    const t=.57+j*.0005;
    const faces=B.rigPieces(m,t);
    for(const [side,wall,x] of [[1,7,102.02],[-1,10,282.02]]){
      const rim=faces.find(f=>f.rigFace===wall+1);
      const strips=faces.filter(f=>f.rigFace===wall+2);
      const [u,v]=panels[wall+2].hinge;
      assert(dist(point(rim,u,v),point(strips[0],u,v))<1e-6,'detached liner');
      const seen=new Map();
      for(const f of strips)for(const [k,p] of f.poly.entries()){
        const uv=f.uv[k].join(','),q=f.poly[(k+1)%f.poly.length];
        if(seen.has(uv))assert(dist(p,seen.get(uv))<1e-6,'split in flexed liner');
        seen.set(uv,p);
        assert(Math.abs(dist(p,q)-dist(f.uv[k],f.uv[(k+1)%f.uv.length]))<1e-6,'stretched liner');
        if((p[2]>0)===(q[2]>0))continue;
        const ratio=p[2]/(p[2]-q[2]),at=k=>p[k]+ratio*(q[k]-p[k]);
        const across=side*(at(0)/sx-x),y=at(1)/sy;
        const slot=[240.56,300.56].find(y0=>y>y0 && y<y0+20);
        assert(across>0 && across<.92 && slot,'tip missed slot at '+t);
        first=Math.min(t,first);
        if(t>=2/3)seated.add(wall+'-'+slot);
      }
      const degrees=angle(rim,strips[0]);
      peak=Math.max(peak,Math.abs(degrees-90));
      if(t>=2/3){
        assert(Math.abs(degrees-90)<1e-6,'liner did not seat');
        assert(Math.abs(angle(rim,faces.find(f=>f.rigFace===wall))-90)<1e-6,'rim tilted');
      }
    }
  }
  assert(first>.64 && first<.65 && seated.size===4 && peak>.05,'expected four springing tabs');
}
// Follow the two glued corners in the receiving flaps' local coordinates.
// Check the entire sheet during the curl, including the transition triangles.
function checkAutomatic(m){
  const {s,sx,panels}=m.rig, joints=new Map();
  const card=m.title==='卡纸自动锁底盒';
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const tol=.0001*s;
  assert.deepEqual(m.rig.bottomMotion,[42,58]);
  assert(!m.rig.bottomReview);
  for(let j=0;j<80;j++){
    const t=1/6+j/480,faces=B.rigPieces(m,t);
    const seam=faces.filter(f=>f.rigFace===4);
    assert(seam.length && !seam.some(f=>f.innerGlue),'unbonded seam');
    for(const f of seam)for(const [x,,z] of f.poly)
      if(x>=0 && x<=panels[0].rect[2])assert(z<tol,'seam approached from outside');
  }
  for(let j=0;j<=132;j++){
    const t=(160+j)/480, pieces=B.rigPieces(m,t);
    const face=i=>pieces.find(f=>f.rigFace===i);
    const limits=[];
    // The 0.35 mm difference in wall widths rotates with the tube.
    const seamZ=card?-.35*sx*face(1).n[0]:0;
    for(const f of pieces)if(f.rigFace===4){
      assert(f.innerGlue && f.poly.every(p=>Math.abs(p[2]-seamZ)<tol),'detached seam');
    }
    if(card){
      const wing=pieces.filter(f=>f.rigFace===14),a=panels[14];
      const covered=wing.reduce((n,f)=>n+area(f.uv),0);
      assert(Math.abs(covered-a.fragments.reduce((n,q)=>n+area(q),0))<tol*s,'lost wing corner');
      for(const f of wing)for(const [k,p] of f.poly.entries()){
        const [x,y]=f.uv[k];
        if(Math.abs(y-x-a.hinge[1])<tol)
          assert(dist(p,point(face(14),x,y))<tol,'split wing corner');
      }
    }
    const [first,second]=m.title==='微坑吊口挂盒'?[9,16]:[5,12];
    for(const i of [first,second]){
      const wing=face(i+2),corner=face(i+1);
      const local=corner.poly.map(p=>[wing.u,wing.v,wing.n].map(axis=>
        dot(p.map((v,k)=>v-wing.o[k]),axis)));
      if(!j)joints.set(i,local);
      for(const [k,p] of local.entries()){
        assert(Math.abs(p[2])<tol && dist(p,joints.get(i)[k])<tol,'sliding glue joint at '+t);
      }
      const {parent,hinge:[x,y,dx,dy],fragments}=panels[i];
      for(const [u,v] of [[x,y],[x+dx,y+dy]])
        assert(dist(point(face(parent),u,v),point(face(i),u,v))<tol,'detached bottom');
      const flap=pieces.filter(f=>f.rigFace===i),seen=new Map();
      const original=fragments.reduce((n,q)=>n+area(q),0);
      assert(Math.abs(flap.reduce((n,f)=>n+area(f.uv),0)-original)<1e-6*s*s,'lost bottom UV');
      for(const {poly,uv} of flap)for(const [k,p] of poly.entries()){
        const key=uv[k].map(v=>v.toFixed(6)).join(','),next=(k+1)%poly.length;
        if(seen.has(key))assert(dist(p,seen.get(key))<tol,'split bottom at '+t);
        seen.set(key,p);
        assert(Math.abs(dist(p,poly[next])-dist(uv[k],uv[next]))<.01*s,'distorted bottom at '+t);
      }
      const vertices=flap.flatMap(f=>f.poly);
      const projection=vertices.map(p=>dot(p,face(1).n));
      limits.push(i===first?Math.max(...projection):Math.min(...projection));
      if(t>=.5){
        assert(Math.abs(angle(face(parent),face(i))-90)<.001,'tilted bottom');
        const lift=Math.max(...vertices.map(p=>Math.abs(p[1]-y)));
        if(t===.5)assert(lift>(card?10:14)*s,'bottom released too early');
        if(t>=7/12)assert(lift<tol,'bottom failed to seat');
      }
    }
    if(t>=5/12 && t<=.5)assert(limits[0]<=limits[1]+tol,'bottom lips crossed at '+t);
  }
}
function checkTuck(m,tab=m.rig.steps===7?10:11) {
  const axis=tab===6?2:0;
  const [u,v]=m.rig.panels[tab].hinge;
  const [start]=m.rig.panels[tab-1].track[0];
  let peak=0;
  for(let i=0;i<=140;i++){
    const faces=B.rigPieces(m,start+(1-start)*i/140);
    const lid=faces.find(f=>f.rigFace===tab-1), tongue=faces.find(f=>f.rigFace===tab);
    const front=faces.find(f=>f.rigFace===3);
    assert(dist(point(lid,u,v),point(tongue,u,v))<1e-6,'detached tuck');
    for(const f of faces)if(f.rigFace===tab)
      for(const pt of f.poly)assert(pt[axis]>=front.poly[0][axis]-1e-4,'tuck swept through front');
    peak=Math.max(peak,angle(lid,tongue));
    if(i===140)assert(Math.abs(angle(lid,tongue)-90)<1e-6,'tuck did not seat');
  }
  assert(peak>100,'tuck missing lead-in');
}
// Tab index, start of lid, width, height of opening and rim on the source sheet.
const slits={
  '卡纸自动锁底盒':[11,50.35,100.35,64.825,.35],
  '卡纸扣底盒':[10,50.46,100.46,64.77,.46],
  '胶片扣底盒':[10,49.825,80,64.35,0],
  '胶片自动锁底盒':[10,49.825,80,64.35,0],
  '胶片管式组合盒':[6,49.825,80,64.35,0]
};
// Check both shoulders during crossing and release, including between keys.
function checkSlitLid(m,index,x0,w,h,gauge){
  const {panels,s,sx,sy}=m.rig;
  const tol=.0001*s;
  assert(panels[index].tuck,'missing slit registration for '+m.title);
  const entries=new Set(),tube=index===6;
  const width=w*sx,level=h*sy,offset=8+2*gauge,scoreY=(gauge?15:15.35)*sy;
  const project=p=>tube?[p[2]+49.825*sx,p[0]-x0*sx]:[p[0],-p[2]];
  const shared=tube?[1,2,5,6,7,10,11,12]:[index-1,index];
  const original=shared.flatMap(i=>m.plate.rig[2][i][4]).reduce((n,q)=>n+area(q),0)*sx*sy;
  for(let j=0;j<=300;j++){
    const t=.7+j/1000,fs=B.rigPieces(m,t);
    const face=i=>fs.find(f=>f.rigFace===i);
    const lid=face(index-1),tab=face(index),back=face(tube?0:1),rim=gauge?face(index-2):back;
    for(const x of [x0*sx,(x0+w)*sx]){
      if(gauge)assert(dist(point(back,x,level),point(rim,x,level))<tol,'detached back strip');
      const y=panels[index-1].hinge[1];
      assert(dist(point(rim,x,y),point(lid,x,y))<tol,'detached lid');
    }
    for(const x of [(x0+offset)*sx,(x0+w-offset)*sx])
      assert(dist(point(lid,x,scoreY),point(tab,x,scoreY))<tol,'tuck left score');
    const tongues=fs.filter(f=>f.rigFace===index),seen=new Map();
    const covered=fs.filter(f=>shared.includes(f.rigFace)).reduce((n,f)=>n+area(f.uv),0);
    assert(Math.abs(original-covered)<tol*s,'lost slit material');
    for(const {uv,poly} of tongues)for(const [k,p] of poly.entries()){
      const next=(k+1)%poly.length,q=poly[next];
      const key=uv[k].map(v=>v.toFixed(6)).join(',');
      if(seen.has(key))assert(dist(p,seen.get(key))<tol,'tear in tuck');
      seen.set(key,p);
      assert(Math.abs(dist(p,q)-dist(uv[k],uv[next]))<tol,'stretched shoulder');
      if((p[1]>level)===(q[1]>level))continue;
      const r=(level-p[1])/(q[1]-p[1]),[x,along]=project(p.map((v,i)=>v+r*(q[i]-v)));
      const d=Math.min(along,width-along);
      if(x<=(gauge?3:2.5)*sx)assert(d>(gauge?8:7)*sy+x,'missed dust flap cutout at '+t);
      if(d<10*s && t<.95)entries.add(along<width/2?'left':'right');
    }
    const breadth=span(tongues,tube?0:2);
    if(t>=.92 && t<=.95)assert(breadth<width-2*offset*sx+s,'shoulders released early');
    if(j===300){
      assert(Math.abs(angle(lid,tab)-90)<.001 && Math.abs(angle(lid,back)-90)<.001);
      assert(breadth>width-1.1*s && span(tongues,tube?2:0)<tol,'shoulders failed to spring back');
      const points=tongues.flatMap(f=>f.poly.map(project));
      assert(points.every(([x])=>x>0 && x<(gauge===.35 ? .7 : 1)*s),'tuck missed the front wall');
      if(tube){
        assert(Math.abs(angle(face(7),face(8))-90)<.001,'tube bottom angle');
        for(const f of fs)for(const [x,y] of f.uv){
          if(f.rigFace===5)assert(x>=x0*sx-tol && x<=(x0+w)*sx+tol,'lid corner crossed cut');
          if(f.rigFace===7)assert(x>=179.825*sx-tol,'bottom corner crossed cut');
          if([1,2].includes(f.rigFace))assert(y>=level-tol && y<=184.35*sy+tol,'wall crossed wing');
          if([10,12].includes(f.rigFace))assert(y<=level+tol,'wing crossed wall');
          if(f.rigFace===11)assert(y>=184.35*sy-tol,'lower wing crossed wall');
        }
      }
      const gap=gauge||.35;
      for(const [a,b] of [[x0+gap,x0+offset],[x0+w-offset,x0+w-gap]]){
        const edge=tongues.flatMap(f=>f.poly.filter((_,k)=>f.uv[k][0]>(a+.01)*sx && f.uv[k][0]<(b-.01)*sx));
        assert(edge.length && edge.every(p=>p[1]>level),'shoulder stayed above dust flap');
      }
    }
  }
  assert.equal(entries.size,2,'insertion at both slits');
}
function checkCovers(m){
  const {panels,s}=m.rig;
  const tol=.001*s;
  const gap=(a,p)=>Math.abs(p.reduce((v,x,k)=>v+(x-a.o[k])*a.n[k],0));
  for(let j=0;j<=80;j++){
    const pieces=B.rigPieces(m,j/80);
    const face=i=>pieces.find(f=>f.rigFace===i);
    const end=i=>pieces.find(f=>f.rigFace===i && !f.rigBand);
    for(const [i,{parent,hinge:[x,y,dx,dy]}] of panels.entries()){
      if(parent<0)continue;
      for(const [u,v] of [[x,y],[x+dx,y+dy]]){
        assert(dist(point(face(i),u,v),point(end(parent),u,v))<tol,'detached cover '+m.title);
        if(panels[i].margin){
          const {y:edge}=panels[i].margin;
          assert(dist(point(face(i),u,edge),point(end(i),u,edge))<tol,'split in lip');
        }
      }
    }
    if(j!==80)continue;
    // A collision-free preview must still reach its seat.
    if(panels.length===19){
      for(const i of [17,18]){
        assert(Math.abs(angle(face(i),face(12))-90)<.001,'tilted liner');
        const [x,y,w,h]=panels[i].rect;
        for(const u of [x,x+w]){
          assert(gap(face(12),point(face(i),u,i===17?y:y+h))<tol,'liner missed floor');
        }
      }
    }else if(panels.length===6){
      assert(Math.abs(angle(face(0),face(4))-180)<.001,'cover still raised');
      assert(angle(face(4),face(5))>80,'front flap still open');
      assert(Math.abs(angle(face(0),face(1))-angle(face(0),face(2)))<.001,'asymmetric side clearance');
    }else{
      const single=panels.length===10;
      const lid=face(single?9:8);
      const contact=face(single?4:10);
      assert(Math.min(...contact.poly.map(p=>gap(lid,p)))<tol,'cover missed its seat');
      // A long strip attached to a short ear sticks out of the finished box
      // even if it misses every other face. Check the two full lid edges.
      const [l,,w]=panels[0].rect;
      for(const i of single?[9]:[8,10]){
        const xs=pieces.filter(f=>f.rigFace===i).flatMap(f=>f.uv.map(q=>q[0]));
        assert(Math.min(...xs)<l-3*s && Math.max(...xs)>l+w+3*s,'missing lid corners');
      }
      assert(span(pieces,0)<(single?129:140)*s,'protruding strip');
    }
  }
}
// Tray and collar corners bend at the same material point. Check the
// joint all along the shared edge, including poses between the track keys.
function checkCorners(m,corners,vertical,gap){
  const {panels,s,sx,sy}=m.rig, tol=.001*s;
  const bent=new Set(corners.flat());
  const original=panels.map((_,i)=>m.plate.rig[2][i][4].reduce((sum,q)=>sum+area(q),0)*sx*sy);
  const offsets=[0,.15,.17,.19,.2,...Array.from({length:50},(_,i)=>.2+(i+1)*.008),.7,.8,.9,1];
  for(const t of offsets){
    const fs=B.rigPieces(m,t),parts=panels.map(()=>[]);
    for(const f of fs)parts[f.rigFace].push(f);
    const face=i=>parts[i][0];
    for(const [i,{parent,hinge:[x,y,dx,dy]}] of panels.entries()){
      if(parent<0)continue;
      for(const [u,v] of [[x,y],[x+dx,y+dy]])
        assert(dist(point(face(i),u,v),point(face(parent),u,v))<tol,'disconnected hinge '+i);
      if(!bent.has(i))continue;
      const seen=new Map();
      let covered=0;
      for(const f of parts[i]){
        const {poly,uv,rigBand}=f;
        covered+=area(uv);
        for(const [k,[u,v]] of uv.entries()){
          const j=(k+1)%poly.length,key=u.toFixed(5)+','+v.toFixed(5);
          assert(Math.abs(dist(poly[k],poly[j])-dist(uv[k],uv[j]))<tol,'corner stretch');
          if(seen.has(key))assert(dist(poly[k],seen.get(key))<tol,'open corner '+i);
          seen.set(key,poly[k]);
          if(Math.abs(vertical?x-u:y-v)<tol){
            const support=parts[parent].find(q=>q.rigBand===rigBand)||face(parent);
            // Rounded cut samples can sit a fraction of a micron off the hinge.
            const hinge=vertical?[x,v]:[u,y];
            assert(dist(point(f,...hinge),point(support,...hinge))<tol,'detached rim '+i);
          }
        }
      }
      assert(Math.abs(covered-original[i])<tol*s,'changed rim area '+i);
    }
    if(t<.6)continue;
    for(const [i,j] of corners){
      assert(Math.abs(angle(face(i),face(j))-90)<.001);
      for(const band of [1,3]){
        const end=j=>parts[j].find(f=>f.rigBand===band);
        assert(angle(face(i),end(i))>179.99,'rim corner did not tuck under');
        assert(Math.abs(angle(face(j),end(j))-90)<.001,'liner corner not seated');
      }
    }
    if(gap===undefined)continue;
    // Both glue tabs must actually reach the mating wall.
    for(const [ear,wall] of [[43,51],[45,50]]){
      const mate=face(wall);
      assert(angle(face(ear),mate)<.001);
      for(const f of parts[ear])for(const p of f.poly)
        assert(Math.abs(p.reduce((sum,v,k)=>sum+(v-mate.o[k])*mate.n[k],0))<tol,'open collar joint');
    }
    if(t!==1)continue;
    const box=ids=>[0,1,2].map(k=>{
      const vs=ids.flatMap(i=>parts[i].flatMap(f=>f.poly.map(p=>p[k])));
      return [Math.min(...vs),Math.max(...vs)];
    });
    const bottom=box([0,1,4,7,14]),lid=box([21,22,25,28,35]),insert=box([42,44,50,51]);
    for(const k of [0,2]){
      assert(dist(bottom[k],lid[k])<tol,'lid shifted');
      assert(insert[k][0]>bottom[k][0] && insert[k][1]<bottom[k][1],'collar protrudes');
    }
    assert(Math.abs(bottom[1][0]-lid[1][1]-gap*s)<tol,'wrong exposed collar height');
    assert(insert[1][0]>lid[1][0] && insert[1][0]<lid[1][1] &&
      insert[1][1]>bottom[1][0] && insert[1][1]<bottom[1][1],'collar missed one tray');
  }
}
// The mirrored sleeves have an exposed end. The other three carry a
// separate board that must descend inside the tray before sliding.
function checkDrawer(m,id){
  const {panels,s}=m.rig,tol=.001*s;
  const pair=id==='36021001',perfume=id==='362011';
  const a=perfume?26:0,b=perfume?1:17,board=perfume?0:42;
  const corners=pair?[[3,4],[10,11],[19,18],[27,26]]:[[a+9,a+13],[a+11,a+15]];
  checkCorners(m,corners,true);
  let previous=Infinity;
  for(let j=0;j<=100;j++){
    const t=.2+.8*j/100,fs=B.rigPieces(m,t);
    const faces=panels.map(()=>[]);
    for(const f of fs)faces[f.rigFace].push(f);
    const range=(i,k)=>{
      const values=faces[i].flatMap(f=>f.poly.map(p=>p[k]));
      return [Math.min(...values),Math.max(...values)];
    };
    if(pair && j>=48){
      for(const [lip,wall,liner] of [[0,14,16],[17,32,30]]){
        const [lo,hi]=range(lip,2),[front,edge]=range(wall,2);
        assert(range(lip,1)[0]<range(wall,1)[1],'lip missed the wall');
        assert(lo>range(liner,2)[1] && hi<=front+tol,'lip outside the seam');
        if(j>=56)assert(Math.abs(lo-edge)<tol,'seam not seated');
      }
    }
    if(!pair && t>=.4){
      const roof=range(a+2,1)[0];
      assert(Math.abs(range(a+16,1)[0]-roof)<tol,'inner rim missed roof');
      if(t<.8)assert(range(b,0)[0]>range(a+2,0)[1],'tray started inside sleeve');
      if(t<=.696){
        const top=Math.min(...faces.slice(b,b+25).flatMap(arr=>arr.flatMap(f=>f.poly.map(p=>p[1]))));
        assert(range(board,1)[0]<top,'board swept through raised lining');
      }else{
        const [l,r]=range(board,0),[u,v]=range(board,2);
        assert(l>range(b+11,0)[1] && r<range(b+15,0)[0],'board caught short liner');
        assert(u>range(b+7,2)[1] && v<range(b+3,2)[0],'board caught long liner');
      }
    }
    if(t<.8)continue;
    const shell=range(pair?12:a+2,0),tray=range(pair?28:b,0);
    const travel=tray[0]-shell[0];
    assert(travel<previous,'drawer reversed or stalled');
    previous=travel;
    if(pair){
      assert(range(28,1)[0]>range(11,1)[1] && range(20,1)[1]<range(4,1)[0]);
      assert(range(24,2)[0]>range(7,2)[1] && range(32,2)[1]<range(16,2)[0]);
    }else{
      assert(range(b+2,1)[0]>range(a+13,1)[1] && range(b,1)[1]<range(a+15,1)[0]);
      assert(range(b+5,2)[0]>range(a+16,2)[1] && range(b+1,2)[1]<range(a+14,2)[0]);
      const inset=range(board,0),rise=range(b,1)[0]-range(board,1)[0];
      assert(Math.abs(rise-(perfume?3.425:3.45)*s)<tol,'board offset');
      assert(Math.abs(inset[0]+inset[1]-tray[0]-tray[1])<tol,'board slid out of tray');
    }
    if(j===100){
      assert(Math.abs(travel-(pair?2.5:1.45)*s)<tol,'drawer seat');
      assert(Math.abs(tray[1]-shell[1]-(pair?32.5:-1.45)*s)<tol,'changed exposed end');
    }
  }
}
// 603651 keeps both edges of each slit. Non-cut neighbours must remain
// joined through the wall, the liner turn and the return onto the floor.
function checkHardCorners(m,parts){
  const {panels,s,sx,sy}=m.rig,tol=.001*s;
  const slits=[2,3,5,6,12,13,16,17];
  const points=new Map();
  for(const [i,faces] of parts.entries()){
    const [x,y]=panels[i].hinge;
    const original=m.plate.rig[2][i][4].reduce((a,q)=>a+area(q),0)*sx*sy;
    assert(Math.abs(faces.reduce((a,f)=>a+area(f.uv),0)-original)<tol*s,'lost material '+i);
    const regions=new Set();
    for(const {uv,poly,rigBand} of faces){
      regions.add(rigBand);
      for(const [j,[u,v]] of uv.entries()){
        const k=(j+1)%uv.length;
        assert(Math.abs(dist(poly[j],poly[k])-dist(uv[j],uv[k]))<tol,'stretched corner '+i);
        // The free end of the diagonal cut occurs on two independent faces.
        const slit=slits.includes(i) && Math.abs(u-x)>tol && Math.abs(v-y)>tol;
        const wing=slit?1+Number(rigBand>=(i<9?1:3)):0;
        const key=[u.toFixed(5),v.toFixed(5),wing].join(',');
        if(points.has(key))assert(dist(points.get(key),poly[j])<tol,'torn margin '+i+' at '+key);
        points.set(key,poly[j]);
      }
    }
    if(slits.includes(i))assert.equal(regions.size,i<9?2:6,'undivided slit '+i);
  }
}

function checkFittedDrawer(m,jewel){
  const {panels,s}=m.rig,tol=.001*s;
  if(jewel)checkCorners(m,[[30,34],[32,36]],true);
  let last=-Infinity;
  for(let j=0;j<=100;j++){
    const t=j/100,parts=panels.map(()=>[]);
    for(const f of B.rigPieces(m,t))parts[f.rigFace].push(f);
    const range=(i,k)=>{
      const vs=parts[i].flatMap(f=>f.poly.map(q=>q[k]));
      return [Math.min(...vs),Math.max(...vs)];
    };
    const near=(x,y)=>Math.abs(x-y)<tol;
    if(jewel){
      if(t<.52)continue;
      const [lip,tip]=range(29,2),wall=range(24,2);
      assert(lip>range(37,2)[1] && tip<=wall[0]+tol && range(29,1)[0]<range(24,1)[1],'missed glue seam');
      if(t>=.58)assert(near(lip,wall[1]),'seam not seated');
      if(t<.86)continue;
      for(const i of [3,6])for(const k of [0,1]){
        assert(near(range(i,2)[k],range(k?9:16,2)[0]),'short liner missed long return');
      }
      assert(range(2,1)[0]>range(36,1)[1] && range(0,1)[1]<range(34,1)[0],'sleeve height');
      assert(range(14,2)[0]>range(35,2)[1] && range(7,2)[1]<range(37,2)[0],'sleeve width');
      if(t===1)for(const k of [0,1])assert(near(Math.abs(range(0,0)[k]-range(21,0)[k]),1.45*s),'sleeve inset');
    }else{
      checkHardCorners(m,parts);
      const base=range(9,1)[0];
      if(t>=.59)for(const i of [11,15,19,21]){
        assert(range(i,1)[1]<=base+tol,'liner penetrated floor');
        if(t<.81)continue;
        const foot=parts[i].find(f=>f.rigBand===1);
        assert(foot && foot.poly.every(q=>near(q[1],base)),'liner tip not flat');
        assert(angle(parts[i][0],parts[i-1][0])>179.99,'unseated liner');
      }
      if(t<.81)continue;
      for(const f of parts.slice(9).flat())for(const [x,y] of f.poly){
        assert(x>range(1,0)[1] && x<range(4,0)[0] && y>range(7,1)[1] && y<range(8,1)[0],'tray clearance');
      }
      if(t===1)assert(near(range(0,2)[0]-range(9,2)[1],1.78515*s),'tray seat');
    }
    const at=jewel?range(21,0)[0]:range(9,2)[0];
    assert(at>last,'reversed or stalled slide');
    last=at;
  }
}

// Check both sides of each jacket score during the whole closing
// sweep. Two separated, collision-free sheets are not a bonded cover.
function checkGiftCover(m,book){
  const {panels:p,s}=m.rig,tol=.001*s;
  const near=(a,b)=>Math.abs(a-b)<tol;
  let prev=Infinity;
  for(let step=0;step<=100;step++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,step/100))parts[f.rigFace].push(f);
    const face=i=>parts[i][0];
    const range=(i,k)=>{
      const v=parts[i].flatMap(f=>f.poly.map(q=>q[k]));
      return [Math.min(...v),Math.max(...v)];
    };
    for(const [i,{parent,hinge:[x,y,u,v]}] of p.entries()){
      if(parent<0)continue;
      for(const [a,b] of [[x,y],[x+u,y+v]])assert(dist(point(face(i),a,b),point(face(parent),a,b))<tol,'open hinge '+i);
    }
    if(book && step>=72){
      for(const [i,j] of [[1,11],[4,16]]){
        const [x,y,w]=p[i].hinge,[u,v,d]=p[j].hinge;
        assert(dist(point(face(i),x+w/2,y),point(face(j),u+d/2,v))<tol,'misregistered jacket');
      }
      for(const [a,b] of [[0,11],[3,16],[6,21]])assert(angle(face(a),face(b))>179.99,'loose lining');
      const root=p.length===52?41:44;
      if(root===44){
        for(const k of [0,2]){
          const [l,r]=range(31,k),[u,v]=range(root,k);
          assert(l>u && r<v && near(l+r,u+v),'misaligned board');
        }
        assert(range(31,1)[0]<range(root,1)[0],'board below base');
      }
      if(step===100){
        for(const i of [11,16,21])assert(near(angle(face(i),face(p[i].parent)),90),'open jacket');
        assert(range(root,2)[0]>range(21,2)[1] && range(root,2)[1]<range(11,2)[0],'tray outside jacket');
      }
    }
    if(!book && step>=80){
      for(const i of [29,37]){
        const tip=parts[i].find(f=>f.rigBand);
        if(m.title.endsWith('36601204')){
          assert(tip && tip.poly.every(q=>near(q[1],range(25,1)[0])),'short return unseated');
        }
      }
      assert(range(1,2)[1]<range(37,2)[0] && range(2,2)[0]>range(29,2)[1],'lid depth');
      assert(range(22,0)[0]>range(49,0)[1] && range(19,0)[1]<range(46,0)[0],'lid width');
      const gap=range(1,1)[0]-range(25,1)[0];
      assert(gap<prev && gap>tol,'reversed lid');
      prev=gap;
      if(step===100)assert(near(gap,2*s),'lid not seated');
    }
  }
}

// A planar overlap across the door gap will not register as a
// crossing. Measure all four corners as well as the two centre edges.
function checkDoorsAndPeak(m,id){
  const {panels:p,s,sx,sy}=m.rig,tol=.001*s;
  const doors=id.startsWith('362'),d=doors?p.length-68:p.length-53;
  const corners=(doors?[34,38,44,48]:[52]).map(i=>i+d);
  assert(m.rig.phases,'missing assembly '+id);
  for(let step=0;step<=100;step++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,step/100))parts[f.rigFace].push(f);
    const range=(i,k)=>{
      const v=parts[i].flatMap(f=>f.poly.map(q=>q[k]));
      return [Math.min(...v),Math.max(...v)];
    };
    for(const i of corners){
      const seen=new Map();
      const orig=m.plate.rig[2][i][4].reduce((a,q)=>a+area(q),0);
      assert(Math.abs(parts[i].reduce((a,q)=>a+area(q.uv),0)-orig*sx*sy)<tol*s);
      assert.equal(new Set(parts[i].map(f=>f.rigBand)).size,doors?2:3);
      for(const {uv,poly} of parts[i])for(const [j,q] of uv.entries()){
        const k=(j+1)%uv.length,key=q.map(x=>x.toFixed(5)).join(',');
        if(seen.has(key))assert(dist(poly[j],seen.get(key))<tol,'detached wrap '+i);
        seen.set(key,poly[j]);
        assert(Math.abs(dist(poly[j],poly[k])-dist(q,uv[k]))<tol,'stretched wrap '+i);
      }
    }
    if(doors && step>=80){
      const left=range(41+d,0)[1],right=range(31+d,0)[0];
      const gap=(id==='36208001'?2.3:1.5)*s;
      assert(right-left>=gap-tol && Math.abs(left+right-m.w)<tol,'asymmetric doors');
      const mid=m.w/2;
      for(const i of [32,34,36,38,42,44,46,48]){
        const [lo,hi]=range(i+d,0);
        assert(i<40?lo>=mid+gap/2-tol:hi<=mid-gap/2+tol,'corner crossed seam');
      }
      if(step===100)assert(Math.abs(right-left-gap)<tol,'doors did not close');
    }
    if(!doors && step===100){
      for(const i of [33+d,38+d,43+d])assert(Math.abs(angle(parts[i][0],parts[p[i].parent][0])-90)<.001);
      assert(range(13,2)[1]<range(23,2)[0] && range(13,1)[0]>range(38+d,1)[1],'frame outside shell');
      assert(Math.abs(range(27+d,0)[0]-range(28+d,0)[1])<tol,'open peak');
      assert(Math.abs(range(48+d,1)[0]-range(13,1)[1]-2.3*s)<tol,'frame not seated');
    }
  }
}

function checkPostAndCoffee(m,coffee){
  const {panels:p,s,sx,sy}=m.rig,tol=.001*s;
  if(!coffee){
    assert(m.rig.stopReason);
    const [x,y,dx]=p[17].hinge;
    const center=x-p[17].rect[2]/2;
    assert(Math.abs(2*(x+dx-center)-51.5*sx)<tol);
    assert(!m.list.some(q=>q.type==='cut' && q.ps.some((b,i)=>{
      if(!i)return false;
      const [u,v]=q.ps[i-1][0],[r,w]=b[0];
      return (u-center)*(r-center)<=0 && Math.min(v,w)<=y && Math.max(v,w)>=y;
    })),'check original for updated slot');
  }
  for(let n=0;n<=160;n++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,n/160))parts[f.rigFace].push(f);
    const face=i=>parts[i][0];
    const extent=(i,k,max)=>Math[max?'max':'min'](...parts[i].flatMap(f=>f.poly.map(q=>q[k])));
    if(coffee){
      for(const i of [3,5,21,23]){
        const [x,y]=i<20?[254,i===3?111.5:211.5]:[374,i===21?111.5:211.5];
        for(const offset of [0,16.9706,33.234]){
          const a=(x+(i<20?-offset:offset))*sx,b=(y+(i===3||i===21?-offset:offset))*sy;
          assert(dist(point(face(i),a,b),point(face(i+1),a,b))<tol,'opened diagonal '+i);
        }
      }
      if(n>=140){
        const gap=.5*s;
        assert(Math.abs(extent(12,1)-extent(28,1)-gap)<tol,'sleeve above lid');
        assert(Math.abs(extent(25,1)-extent(15,1,true)-gap)<tol,'sleeve below rim');
        assert(extent(29,2)<extent(11,2) && extent(27,2)>extent(15,2,true));
        if(n===160)for(const high of [true,false])
          assert(Math.abs(Math.abs(extent(25,0,high)-extent(12,0,high))-s)<tol,'sleeve off centre');
      }
    }else{
      const seen=new Map();
      const uvArea=parts[18].reduce((a,q)=>a+area(q.uv),0);
      assert(Math.abs(uvArea-m.plate.rig[2][18][4].reduce((a,q)=>a+area(q),0)*sx*sy)<tol*s);
      for(const {uv,poly} of parts[18])for(const [i,q] of uv.entries()){
        const key=q.map(v=>v.toFixed(6)).join(','),j=(i+1)%uv.length;
        if(seen.has(key))assert(dist(poly[i],seen.get(key))<tol,'broken front lining');
        seen.set(key,poly[i]);
        assert(Math.abs(dist(poly[i],poly[j])-dist(q,uv[j]))<tol,'distorted return');
      }
      if(n===160){
        assert(extent(18,0)<extent(6,0) && extent(18,0,true)>extent(3,0,true));
        assert(Math.abs(extent(13,1,true)-extent(17,1))<tol && Math.abs(extent(13,2,true)-extent(14,2))<tol);
        assert(Math.abs(angle(face(10),face(7))-79.741)<.01,'cover must stop before insertion');
        assert(parts[13].every(f=>f.poly.every(v=>v[1]<=extent(17,1)+tol)),'passed through uncut rim');
      }
    }
  }
}

function checkSlottedTray(m){
  const {panels:p,s,sx,sy}=m.rig,tol=s*1e-5;
  const display=m.title==='微坑立牌展示盒';
  const creases=m.list.filter(q=>q.type==='crease');
  for(const q of p.slice(1)){
    const [x,y,u,v]=q.hinge;
    assert(creases.some(line=>{
      const [a,b]=line.ps.map(t=>t[0]);
      return [[a,b],[b,a]].some(([l,r])=>dist(l,[x,y])<tol && dist(r,[x+u,y+v])<tol);
    }),'hinge missed the original score');
  }
  const original=m.plate.rig[2].flatMap(a=>a[4]).reduce((n,q)=>n+area(q),0)*sx*sy;
  const feet=display?[4,13,14]:[9,12];
  for(let j=0;j<=100;j++){
    const parts=p.map(()=>[]),t=j/100;
    let material=0;
    for(const f of B.rigPieces(m,t)){
      parts[f.rigFace].push(f);
      material+=area(f.uv);
    }
    assert(Math.abs(original-material)<tol*s,'material changed in folded tray');
    const face=i=>parts[i][0];
    for(let i=1;i<p.length;i++){
      const {parent,hinge:[x,y,u,v]}=p[i];
      for(const [a,b] of [[x,y],[x+u,y+v]])
        assert(dist(point(face(i),a,b),point(face(parent),a,b))<tol,'open tray score '+i);
    }
    for(const i of feet){
      const {n,bands,begin,end}=p[i].feet;
      if(t<=begin)continue;
      const fs=new Map(parts[i].map(f=>[f.rigBand,f]));
      for(let k=1;k<bands.length;k++){
        const {pos}=bands[k-1];
        for(const offset of [0,100*s]){
          const x=pos*n[0]-offset*n[1],y=pos*n[1]+offset*n[0];
          assert(dist(point(fs.get(k-1),x,y),point(fs.get(k),x,y))<tol,'disconnected liner');
        }
      }
      if(t>=end){
        assert(Math.abs(angle(face(i),face(0))-90)<.001,'liner not upright');
        assert(angle(face(i),parts[i].at(-1))<.001,'tab not seated');
      }
    }
    if(j!==100)continue;
    assert(dist(face(0).n,[0,1,0])<tol,'tray on its side');
    if(display){
      assert(face(1).n[2]>.999 && face(5).n[2]<-.999,'sign obscures opening');
      assert(angle(face(5),face(3))<.001 && angle(face(5),face(7))>179.999,'open sign');
      assert(Math.abs(angle(face(1),face(4))-180)<.001,'front lining');
    }else{
      for(const k of [0,1]){
        const x=i=>face(i).poly[0][0];
        assert((x(13+k)-x(7+3*k))*(x(13+k)-x(9+3*k))<0,'outer ear outside pocket');
        assert(parts[13+k].some(f=>f.poly.some(v=>v[2]<p[2].hinge[1]-m.rig.trayCenter-35*s)),'short insertion');
      }
      const y=p[4].hinge[1];
      assert(Math.abs(point(face(3),m.w/2,y)[1]-m.rig.trayCenter+51*s)<tol,'lid clearance');
    }
  }
}

function checkMicroFlaps(m){
  const {panels:p,s}=m.rig,tol=.0001*s;
  const safety=m.title==='微坑安全扣盒',hanger=m.title==='微坑吊口挂盒';
  const ids=safety?[3,5,6,10,11,13,14]:hanger?[5,6,7,8,14,15]:[5,6,10,11,12,16];
  const original=ids.reduce((sum,i)=>sum+m.plate.rig[2][i][4].reduce((a,q)=>a+area(q),0),0);
  for(let j=0;j<=240;j++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,j/240))parts[f.rigFace].push(f);
    const face=i=>parts[i][0];
    let coverage=0;
    for(const i of ids){
      const seen=new Map();
      for(const {poly,uv} of parts[i]){
        coverage+=area(uv);
        for(const [k,v] of uv.entries()){
          const key=v.map(x=>x.toFixed(6)).join(','),next=(k+1)%uv.length;
          if(seen.has(key) && dist(poly[k],seen.get(key))>=tol){
            // Each free corner of the lock root shares a UV with the wall
            // at the end of a real cut. Its other edge must remain hinged.
            const slit=safety && i===3 && m.list.some(({type,ps})=>type==='cut' && ps.length===2 &&
              ps.some(q=>dist(q[0],v)<tol) && ps.every(q=>Math.abs(q[0][0]-v[0])<tol) &&
              Math.abs(dist(ps[0][0],ps[1][0])-16*s)<tol);
            assert(slit,'unconnected material at '+i+' '+key);
          }
          seen.set(key,poly[k]);
          assert(Math.abs(dist(poly[k],poly[next])-dist(v,uv[next]))<tol,'distorted fold '+i);
        }
      }
      const {parent,hinge:[x,y,u,v]}=p[i];
      const hinge=safety && (i===5 || i===6)?parts[3].find(f=>f.rigBand===(i===6?1:2))
        :hanger && i===8?parts[7].at(-1):face(parent);
      for(const [a,b] of [[x,y],[x+u,y+v]])
        assert(dist(point(face(i),a,b),point(hinge,a,b))<tol,'detached hinge '+i);
      if(safety && (i===5 || i===6)){
        const base=y+(i===5?15:-15)*s;
        for(const a of [x,x+u])assert(dist(point(face(3),a,base),point(hinge,a,base))<tol);
        if(j===240){
          assert(angle(face(3),hinge)<.001,'catch base not seated');
          assert(Math.abs(angle(face(i),hinge)-90)<.001,'tilted catch');
        }
      }
    }
    assert(Math.abs(coverage-original*m.rig.sx*m.rig.sy)<tol*s,'lost flap UV');
    if(j===240){
      const square=safety?[10,11,13,14]:hanger?[14,15]:[5,6,11,12];
      for(const i of square)assert(Math.abs(angle(face(i),face(p[i].parent))-90)<.001,'tilted closure '+i);
      if(hanger)assert(Math.abs(angle(face(8),face(3))-180)<.001,'unseated hanger lining');
    }
  }
}

function checkEndTucks(m,windowed){
  const {panels:p,s,sy,sx}=m.rig,tol=.001*s;
  const carry=m.title.endsWith(' 110090'),shoe=m.title.endsWith(' 160031');
  const [base,back,receiver,lock]=shoe?[5,4,17,20]:carry?[0,3,5,6]:[2,0,11,12];
  const tabs=windowed?[10,12]:carry||shoe?[]:[5];
  const flex=shoe?[2,3,13,14,20,24,27]:windowed?tabs:carry?[6,11,12,14,15,17,18]:[...tabs,9,10,12];
  const tilted=new Set(),curled=new Set(),settled=new Set();
  let outside=false,passed=false;
  for(let step=0;step<=500;step++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,step/500))parts[f.rigFace].push(f);
    const face=i=>parts[i][0],extent=(i,k,max)=>Math[max?'max':'min'](...parts[i].flatMap(f=>f.poly.map(q=>q[k])));
    for(const i of flex){
      const seen=new Map(),original=m.plate.rig[2][i][4].reduce((a,q)=>a+area(q),0)*sx*sy;
      assert(Math.abs(parts[i].reduce((a,f)=>a+area(f.uv),0)-original)<tol*s,'paper area '+i);
      for(const {uv,poly} of parts[i])for(const [j,v] of uv.entries()){
        const key=v.map(x=>x.toFixed(6)).join(','),k=(j+1)%uv.length;
        if(seen.has(key))assert(dist(poly[j],seen.get(key))<tol,'open bend '+i);
        seen.set(key,poly[j]);
        assert(Math.abs(dist(poly[j],poly[k])-dist(v,uv[k]))<tol,'stretched lip '+i);
      }
      const [x,y,u,v]=p[i].hinge;
      for(const [a,b] of [[x,y],[x+u,y+v]])
        assert(dist(point(face(i),a,b),point(face(p[i].parent),a,b))<tol,'detached tongue '+i);
    }
    for(const i of tabs){
      const lid=i-1,theta=angle(face(lid),face(i));
      if(theta>96)tilted.add(i);
      if(parts[i].some(f=>f.rigBand))curled.add(i);
      if(tilted.has(i) && Math.abs(theta-90)<.001)settled.add(i);
      if(step===500){
        assert(settled.has(i) && curled.has(i) && Math.abs(theta-90)<.001);
        assert(Math.abs(angle(face(lid),face(p[lid].parent))-90)<.001);
        assert(parts[i].every(f=>angle(f,face(i))<.001),'shoulder still bent');
        const wall=windowed?1:2,k=windowed?1:2;
        assert(Math.abs(extent(wall,k,true)-extent(i,k,true)-.75*(windowed?sx:sy))<tol);
        const reach=windowed?(i===10?extent(i,0,true)-extent(lid,0):extent(lid,0)-extent(i,0))
          :extent(i,1,true)-extent(lid,1);
        assert(reach>12*s,'short insertion');
      }
    }
    if(windowed || step<(shoe?95:185))continue;
    if(shoe){
      for(const [i,parent] of [[2,24],[3,27]]){
        // Check both ends of the shared hinge even while the corner
        // bends off the plane of its parent and returns to the lid.
        const joined=new Map();
        let shared=0;
        for(const id of [parent,i])for(const f of parts[id])for(const [j,v] of f.uv.entries()){
          if(Math.abs(v[0]-p[i].hinge[0])>tol)continue;
          const key=v[1].toFixed(5);
          if(id===parent)joined.set(key,f.poly[j]);
          else if(joined.has(key)){
            assert(dist(joined.get(key),f.poly[j])<tol,'detached shoe liner corner');
            shared++;
          }
        }
        assert(shared>=2);
      }
      if(step===500){
        assert(Math.abs(extent(0,1)-extent(9,1))<tol,'gap under shoe lid');
        assert(extent(24,0)<extent(6,0) && extent(27,0)>extent(7,0));
        assert(extent(36,2)<extent(4,2) && extent(37,2)>extent(5,2));
        for(const i of [2,3,13,14,24,27])
          assert(parts[i].every(f=>Math.abs(angle(f,face(p[i].parent))-90)<.001));
      }
    }
    if(carry && step>=410){
      const mid=(extent(0,0)+extent(0,0,true))/2;
      for(const i of [14,15])assert(extent(i,0,true)<=mid+tol,'left tab crossed centre');
      for(const i of [17,18])assert(extent(i,0)>=mid-tol,'right tab crossed centre');
      if(step===500){
        for(const i of [9,10,11,12,13,14,15,16,17,18])
          assert(Math.abs(angle(face(i),face(p[i].parent))-90)<.001);
        assert(Math.abs(angle(face(11),face(12))-180)<.001 && face(12).innerLayer<0);
        for(const i of [11,12])assert(Math.abs(extent(i,2))<tol && Math.abs(extent(i,2,true))<tol);
      }
    }
    const tongue=parts[lock].at(-1),edge=extent(base,1,true);
    const [x,y,w,h]=p[lock].rect,tip=point(tongue,x+w/2,y+h);
    if(tip[1]>edge+5*s)outside=true;
    if(outside && !passed && tip[1]<edge){
      // At the first crossing the tip must fit between the lifted
      // receiving edge and the two side wings, inside the actual notch.
      const [l,r]=shoe?[148,249]:carry?[79.5,134.5]:m.title.endsWith(' 102010')?[46,106.6]:[42.5,69.5];
      const notch=[l,r].map(a=>point(face(receiver),a*sx,p[receiver].hinge[1]+(p[shoe?6:1].hinge[0]-p[back].hinge[0])/2));
      const side=notch.map(q=>q[0]).sort((a,b)=>a-b);
      const lip=parts[lock].filter(f=>f.rigBand).flatMap(f=>f.poly);
      assert(lip.length && lip.every(v=>v[0]>side[0] && v[0]<side[1]));
      assert(tip[2]>notch[0][2] && tip[2]<(extent(back,2)+extent(base,2))/2,'missed notch');
      assert(angle(tongue,face(base))>90 && angle(tongue,face(base))<179,'no oblique entry');
      passed=true;
    }
    if(step===500){
      assert(passed);
      for(const i of shoe?[17,18,19,20]:carry?[5,6,7,8]:[9,10,11,12])for(const f of parts[i]){
        assert(Math.abs(angle(f,face(p[i].parent))-90)<.001);
        assert(f.poly.every(q=>Math.abs(q[1]-edge)<tol),'bottom not seated');
      }
    }
  }
}

function checkTrayClearance(m,id){
  const {panels:p,s}=m.rig,tol=1e-4*s;
  const handle=id==='603950',card=id==='卡纸抽屉盒';
  for(let step=0;step<=100;step++){
    const parts=p.map(()=>[]);
    for(const f of B.rigPieces(m,step/100))parts[f.rigFace].push(f);
    const range=(i,k)=>{
      const v=parts[i].flatMap(f=>f.poly.map(q=>q[k]));
      return [Math.min(...v),Math.max(...v)];
    };
    for(const [i,q] of p.entries()){
      assert(parts[i].length,'missing panel '+i);
      if(q.parent<0 || (!card && !handle && i===28))continue;
      const [x,y]=q.hinge;
      assert(dist(point(parts[i][0],x,y),point(parts[q.parent][0],x,y))<tol,'detached panel '+i);
    }
    if(handle){
      const seen=new Map(),bands=parts[10];
      const original=p[10].fragments.reduce((a,q)=>a+area(q),0);
      assert(Math.abs(bands.reduce((a,q)=>a+area(q.uv),0)-original)<tol*s);
      for(const {uv,poly} of bands)for(const [j,v] of uv.entries()){
        const k=(j+1)%uv.length,key=v.join(',');
        if(seen.has(key))assert(dist(poly[j],seen.get(key))<tol,'broken front edge');
        seen.set(key,poly[j]);
        assert(Math.abs(dist(poly[j],poly[k])-dist(v,uv[k]))<tol,'stretched front edge');
      }
      if(step===100){
        assert(Math.abs(range(8,2)[0]-range(5,2)[1]-.25*s)<tol,'spine clearance');
        assert(range(9,1)[1]<range(5,1)[0] && range(9,1)[0]<range(6,1)[0]);
        assert(Math.abs(angle(bands.at(-1),parts[7][0])-90)<.001);
        const gap=range(7,1)[0]-range(10,1)[1];
        assert(gap>0 && gap<.5*s && range(10,2)[0]<range(6,2)[0],'front not wrapped');
      }
    }else if(card){
      if(step>=45){
        for(const i of [10,12])assert(Math.abs(angle(parts[i][0],parts[0][0])-180)<.001);
        for(const i of [5,6]){
          assert(range(i,0)[0]>range(10,0)[1] && range(i,0)[1]<range(12,0)[0],'blocked shoulder');
        }
      }
      if(step>=86){
        const l=range(9,0)[0]-range(33,0)[1],r=range(31,0)[0]-range(11,0)[1];
        assert(l>0 && Math.abs(l-r)<tol,'off-centre drawer');
        assert(range(2,2)[0]>range(32,2)[1] && range(0,2)[1]<range(29,2)[0]);
      }
    }else{
      if(step>=75){
        for(const i of [2,7,12,15,19,26,29,32])
          assert(Math.abs(angle(parts[i][0],parts[p[i].parent][0])-180)<.001);
      }
      if(step>=88){
        for(const k of [0,2]){
          const [l,r]=range(0,k),[u,v]=range(17,k);
          assert(Math.abs(l-u-2.5*s)<tol && Math.abs(v-r-2.5*s)<tol,'off-centre cap');
        }
        for(const i of [20,27,30,33]){
          const gap=range(1,1)[0]-range(i,1)[1];
          assert(gap>=-tol && (step<100 || gap<tol),'cap seating');
        }
      }
    }
  }
}

const collarGaps={360180:11.55,36018003:.15,36018004:11.55,36018005:.15,36018006:.6};
let frames=0,panels=0;
for(const s of styles){
  const p=B.selectStyle(B.defaults,s),m=B.sketch(p);
  assert(m.rig&&!m.flatPlate,s.label);
  assert(B.sketch({...p,keepRatio:0}).flatPlate);
  assert.deepEqual(m.list,s.sheet.list);
  const cover=/ (1500110[34]|603663|603668|603652)$/.test(m.title);
  const slit=slits[m.title];
  const id=m.title.split(' ').at(-1),collarGap=collarGaps[id];
  const drawer=['362011','36201103','36201104','36021001'].includes(id);
  const fitted=id==='362010' || id==='603651';
  const book=['361010','361011','36101102','36101105'].includes(id);
  const lid=['366012','36601204','36601205'].includes(id);
  const paired=['362080','362081','36208001','360110','36011001'].includes(id);
  const tray=['161012','16101202','16101203','16101204','603950','卡纸抽屉盒'].includes(id);
  const endTuck=['160031','110090','102010','10201102','10263002'].includes(id);
  const micro=['微坑手提礼箱','微坑吊口挂盒','微坑安全扣盒'].includes(m.title);
  const slottedTray=['微坑飞机盒（外插）','微坑立牌展示盒'].includes(m.title);
  const postOrCoffee=id==='156410' || id==='128130';
  if(slottedTray || postOrCoffee || micro || endTuck || tray || paired || book || lid || cover || slit || drawer || fitted || collarGap || ['卡纸一体成型盒','微坑扣底盒','微坑自动锁底盒'].includes(m.title)){
    const original=JSON.stringify(s.spec.rig);
    for(const scale of [.75,1,1.5]){
      const params=B.changeValue({...p},'sheetWidth',m.w*scale);
      const model=B.sketch(params);
      if(postOrCoffee)checkPostAndCoffee(model,id==='128130');
      else if(slottedTray)checkSlottedTray(model);
      else if(micro)checkMicroFlaps(model);
      else if(endTuck)checkEndTucks(model,id==='10263002');
      else if(tray)checkTrayClearance(model,id);
      else if(paired)checkDoorsAndPeak(model,id);
      else if(book || lid)checkGiftCover(model,book);
      else if(collarGap)checkCorners(model,[8,15,29,36,46,52].map(i=>[i,i+1]),false,collarGap);
      else if(fitted)checkFittedDrawer(model,id==='362010');
      else if(drawer)checkDrawer(model,id);
      else if(cover)checkCovers(model);
      else if(m.title==='卡纸一体成型盒')checkTurnIns(model);
      else checkTuck(model,slit?.[0]);
      if(['微坑自动锁底盒','卡纸自动锁底盒','微坑吊口挂盒'].includes(m.title))checkAutomatic(model);
      if(slit)checkSlitLid(model,...slit);
    }
    assert.equal(JSON.stringify(s.spec.rig),original,'mutated shared track');
  }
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
      const curling=m.rig.bottomMotion && t>5/12 && t<7/12;
      if(curling)assert(frame.faces.length>flat.length,'missing flexible bottom');
      else assert.equal(frame.faces.length,flat.length);
      assert(frame.points.every(q=>frame.project(q)[2]>0&&frame.toScreen(q).every(Number.isFinite)),s.label);
    }
    for (const f of views[0].faces) {
      const panel=m.rig.panels[f.rigFace];
      if(panel.slot || (panel.curl && f.rigBand))continue; // tested across the motion above
      const [a,b]=f.poly,[u,v]=f.uv;
      assert(Math.abs(dist(a,b)-dist(u,v))<1e-5,s.label+' stretched panel');
    }
  }
}
console.log(styles.length,'fold maps,',panels,'panels,',frames,'projected frames OK');
