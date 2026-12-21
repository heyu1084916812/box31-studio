// Offline adapter for the optional local numeric die pack. Does not load scripts,
// authenticate, request URLs or execute expressions from source files.
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
for (const k of ['engine','paper','materials','catalog','contour','drafting','plates','rigs']) require('../panel/'+k);
const B=Box31;
const sheets=read('panel/refs.json').map(B.referenceSheet);
const styles=B.installPlates(sheets).flatMap(f=>f.styles);
const heyIds=read('analysis/catalog19/visible.json').map(row=>row[0]).filter(id=>!/^(fefco|corrugated-center)/.test(id));
const rad=Math.PI/180, xyz=v=>[v?.x||0,v?.y||0,v?.z||0];
// Endpoint form of an elliptical arc, with a sub-millimetre chord error.
// Half-round tabs have only a move and an arc, so endpoints alone lose them.
function arc(poly,p,offset) {
  const [x,y]=poly.at(-1),u=p.x+offset,v=p.y;
  const theta=(p.ang||0)*rad,c=Math.cos(theta),s=Math.sin(theta);
  let rx=Math.abs(p.rx),ry=Math.abs(p.ry);
  const a=(c*(x-u)+s*(y-v))/2,b=(c*(y-v)-s*(x-u))/2;
  const scale=Math.max(1,Math.hypot(a/rx,b/ry));
  rx*=scale;ry*=scale;
  const h=(a/rx)**2+(b/ry)**2;
  if(h<1e-12) return;
  const k=(!!p.arc===!!p.dir?-1:1)*Math.sqrt(Math.max(0,1/h-1));
  const dx=k*b*rx/ry,dy=-k*a*ry/rx;
  const start=Math.atan2((b-dy)/ry,(a-dx)/rx);
  let span=Math.atan2((-b-dy)/ry,(-a-dx)/rx)-start;
  if(p.dir && span<0)span+=2*Math.PI;
  if(!p.dir && span>0)span-=2*Math.PI;
  const n=Math.max(2,Math.ceil(Math.abs(span)*Math.sqrt(Math.max(rx,ry)/.4)));
  for(let i=1;i<n;i++) {
    const t=start+span*i/n,X=dx+rx*Math.cos(t),Y=dy+ry*Math.sin(t);
    poly.push([(x+u)/2+c*X-s*Y,(y+v)/2+s*X+c*Y]);
  }
}
function pac(id,sheet) {
  // The upper and lower leaves require coupled flexing that is absent
  // from the available rigid tracks. Keep this layout editable in 2D.
  if (id==='188270') return;
  const source=read('analysis/motion/pac'+id+'.json');
  const keys=read('analysis/catalog19/review/'+id+'.json').images.map(s=>s.match(/clip-path_([^"]+)/)[1]);
  const layers=keys.map(key=>source.layer[key]);
  const steps=Math.max(...layers.map(l=>l.animation?.animations?.length||0));
  if (!steps || !layers.some(l=>l.animation.animations.flat().length)) return;
  const panels=[];
  let offset=0;
  const groups=layers.map((l,group)=>{
    const start=panels.length;
    const names=new Map(l.faces.map(({name},i)=>[name,start+i]));
    const actions=l.animation.animations;
    const hinges=new Map();
    for (const f of l.folds) {
      const parent=l.faces.find(a=>f.name.startsWith(a.name+'_') && names.has(f.name.slice(a.name.length+1)));
      if (!parent) continue;
      const child=f.name.slice(parent.name.length+1);
      const keys=[[0,0]];
      let value=0,dx=f.x2-f.x1,dy=f.y2-f.y1;
      actions.forEach((step,i)=>{
        for(const op of step) if(op.action==='rotate' && op.name===f.name) {
          const v=op.vector;
          if (Math.hypot(dx,dy)<.0001) {dx=v.x;dy=v.y;}
          const dir=dx*v.x+dy*v.y<0?-1:1;
          if (keys.at(-1)[0]<i/steps) keys.push([i/steps,value]);
          value-=dir*op.rotate*rad;
          keys.push([(i+1)/steps,value]);
        }
      });
      // Disjoint blanks sometimes have an inert zero-length link solely
      // for registration. They must not inherit the carrier's translation.
      if (keys.length===1 && Math.hypot(dx,dy)<.0001 &&
          actions.some(step=>step.some(op=>op.action==='translate' && op.name===child))) continue;
      if (!hinges.has(child) || keys.length>1)
        hinges.set(child,[names.get(parent.name),[offset+f.x1,f.y1,dx,dy],keys]);
    }
    for(const face of l.faces) {
      const poly=[];
      for(const p of face.dlist) {
        if (p.mtd==='M' && poly.length===1) poly.pop();
        if (p.mtd==='Z' || (p.mtd==='M' && poly.length)) break;
        if (p.mtd==='Q' && poly.length) {
          const [x,y]=poly.at(-1);
          for(let i=1;i<5;i++){
            const k=i/5,h=1-k;
            poly.push([x*h*h+2*h*k*(offset+p.cx)+k*k*(offset+p.x),y*h*h+2*h*k*p.cy+k*k*p.y]);
          }
        }
        if (p.mtd==='A' && poly.length && p.rx && p.ry) arc(poly,p,offset);
        poly.push([offset+p.x,p.y]);
      }
      const moves=[];
      actions.forEach((step,i)=>{
        for(const op of step) if (op.name===face.name && op.action!=='rotate') {
          // Mesh rotations are in assembly space. The horizontal lid's
          // world Z axis is the negative V axis of its printable sheet.
          const direction=op.action==='rotateMesh' && op.vector.z===1 && l.transform.rotate.x===-Math.PI/2
            ? [0,-1,0] : xyz(op.vector);
          moves.push([i/steps,(i+1)/steps,op.action==='translate'?op.translate:op.rotate*rad,...direction,Number(op.action==='rotateMesh')]);
        }
      });
      const panel=[group,...(hinges.get(face.name)||[-1,[],[]]),poly,moves];
      if (id==='240110' && face.name==='FB3') {
        // The two separated F/FT scores define a real 62 mm slit. Aim
        // slightly past 90 degrees during entry, then spring back on FB2.
        const [x,y,dx]=panel[2];
        const wall=l.folds.find(q=>q.name==='F_FT');
        const width=Math.abs(dx),center=x+dx/2;
        if (Math.abs(wall.x2-center-width/2)>.01 || Math.abs(y-705.5)>.01)
          throw Error('changed tuck registration');
        panel[3]=[[0,0],[4/6,0],[5/6,90*rad],[5.66/6,105.5*rad],[5.98/6,91.2*rad],[1,90*rad]];
        panel.push([], [names.get('F'),center,wall.y1,width,1]);
      }
      panels.push(panel);
    }
    const a=[offset,...xyz(l.transform?.position),...xyz(l.transform?.rotate)];
    if (l.transform?.pivot) a.push(...xyz(l.transform.pivot));
    offset+=l.totalX+15;
    return a;
  });
  // A preview viewport can exclude an extended tab. Compare the actual
  // panel envelope with the die before rejecting a registration.
  if (Math.abs(offset-15-sheet.w)>1 || Math.abs(Math.max(...layers.map(l=>l.totalY))-sheet.h)>1) {
    const uv=panels.flatMap(p=>p[4]);
    if ([sheet.w,sheet.h].some((d,i)=>Math.abs(Math.max(...uv.map(p=>p[i]))-d)>.01))
      throw Error('Sheet registration mismatch');
  }
  return [steps,groups,panels];
}
function hey(id,sheet) {
  const {fold,bounds:b}=read('analysis/motion/'+id+'.json');
  const {parts,stageLabels}=fold;
  if(!parts.length || !stageLabels.length || fold.pouchSpec) return;
  const sx=sheet.w/b.width,sy=sheet.h/b.height;
  if(Math.abs(sx-1)>.02||Math.abs(sy-1)>.02) throw Error('Sheet registration mismatch');
  // Stock gauges in the preview and the saved die can differ slightly.
  // Calibrate each crease separately, keeping the die itself immutable.
  function calibrate(axis,extent) {
    const anchors=new Map([[0,0],[extent,extent]]);
    for(const {hinge} of parts) {
      if (!hinge) continue;
      const source=q=>axis?(b.maxY-q.y)*sy:(q.x-b.minX)*sx;
      const a=source(hinge.from),z=source(hinge.to);
      if(Math.abs(a-z)>.001||a<.1||a>extent-.1) continue;
      const scores=sheet.list.filter(it=>it.type==='crease'&&
        it.ps.every(q=>Math.abs(q[0][axis]-it.ps[0][0][axis])<.001))
        .map(it=>it.ps[0][0][axis]).sort((u,v)=>Math.abs(u-a)-Math.abs(v-a));
      if(Math.abs(scores[0]-a)<2.1) anchors.set(a,scores[0]);
    }
    const pairs=[...anchors].sort((u,v)=>u[0]-v[0]);
    const knots=pairs.filter(([x,y],i)=>!i||i===pairs.length-1||
      (pairs[i-1][1]<y&&pairs[i+1][1]>y));
    return x=>{
      const i=knots.findIndex(([a],j)=>j&&a>=x);
      if(i<1)return x;
      const [a,u]=knots[i-1],[z,v]=knots[i];
      return u+(x-a)*(v-u)/(z-a);
    };
  }
  const X=calibrate(0,sheet.w),Y=calibrate(1,sheet.h);
  const xy=p=>[X((p.x-b.minX)*sx),Y((b.maxY-p.y)*sy)];
  const n=stageLabels.length;
  const panels=parts.map(p=>{
    const parent=parts.findIndex(q=>q.id===p.parent);
    let axis=[],angles=[];
    if(p.hinge && parent>=0){
      const a=xy(p.hinge.from),c=xy(p.hinge.to);
      axis=[...a,c[0]-a[0],c[1]-a[1]];
      angles=p.track?.length ? p.track.map(v=>[v.at,p.sign*v.angle]) :
        [[p.stage/n,0],[(p.stage+1)/n,p.sign*p.target]];
    }
    const track=(p.rigidTrack||[]).map(f=>[f.at,...xy({x:f.pivot[0],y:f.pivot[1]}),-f.pivot[2],
      f.rotAxis[0],-f.rotAxis[1],-f.rotAxis[2],f.rotAngle,f.translate[0]*sx,-f.translate[1]*sy,-f.translate[2]]);
    return [0,parent,axis,angles,p.polygon.map(xy),[],track];
  });
  return [n,[],panels];
}
const pack={},jobs={};
for (const {sheet,spec} of styles) {
  if (spec.xs || spec.bag!==undefined) continue;
  const id=sheet.title.match(/ (\d+)$/)?.[1], i=sheets.indexOf(sheet);
  try {
    const rig=id?pac(id,sheet):hey(heyIds[i],sheet);
    if (!rig) continue;
    const {rings,blanks}=B.outline({...sheet,plate:true,p:{slian:-1}});
    const key=B.registration(sheet);
    pack[key]=JSON.parse(JSON.stringify(rig,(_,n)=>{
      if(typeof n!=='number')return n;
      if (!Number.isFinite(n)) throw Error('invalid coordinate');
      return +n.toFixed(6);
    }));
    jobs[key]=[blanks,rings,rig[2].map(q=>q[4]),rig[2].map(q=>q[7]?[q[2][1],q[7][1],q[7][3]]:null)];
  } catch(e) {console.log(sheet.title,e.message.slice(0,85));}
}
const output=require('node:child_process').execFileSync('python',[path.join(__dirname,'partition-motion.py')],
  {input:JSON.stringify(jobs),maxBuffer:64*1024*1024});
const fragments=JSON.parse(output);
for (const [key,rig] of Object.entries(pack)) {
  rig[2].forEach((p,i)=>{p[4]=fragments[key]?.[i];});
  if(!B.validRig(rig)) {
    console.log('Incomplete registration',sheets.find(s=>B.registration(s)===key)?.title);
    delete pack[key];
  }
}
console.log('Fold maps',Object.keys(pack).length);
if(!Object.keys(pack).length) throw Error('No valid motion data. Previous pack preserved.');
fs.writeFileSync(path.join(root,'panel/rigs.json'),JSON.stringify(pack,(_,x)=>typeof x==='number'?+x.toFixed(6):x));
