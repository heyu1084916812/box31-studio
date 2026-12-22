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
// Retain each score and its UV, but let independently cut parts form in
// free space before assembly. All distances here use the original sheet mm.
function scheduleFold(panel,begin,end,radians=panel[3].at(-1)[1]) {
  panel[3]=[[begin,0],[end,radians]];
}
// Split simultaneous sweeps at shared corners. Indices refer to this layout's
// ordered parts, never the user's paths. Preserve terminal rotations.
function stagger(id,panels,groups){
  function seq(a,b,stages){
    const step=(b-a)/stages.length;
    stages.forEach((indices,j)=>{
      for(const i of indices)scheduleFold(panels[i],a+j*step,a+(j+1)*step);
    });
  }
  switch(id){
    case '360110':
    case '36011001':{
      const closed=id==='360110',scale=closed?1:.5,offset=closed?0:4;
      seq(0,.25*scale,[[27,28],[31,34],[32,35]].map(ids=>ids.map(j=>j+offset)));
      seq(0,.24*scale,[[5,21],[9,17]]);
      seq(.25*scale,.50*scale,[[4,12,20],[3,11,19],[8,16],[7,15]]);
      if(closed){
        // Keep the lining clear of the base while the long edge is upright.
        for(const i of [2,13]){
          groups[panels[i][0]][2]+=32;
          panels[i][5].push([.5,.7,32,0,1,0,0]);
        }
      }else seq(.27,.50,[[47]]);
      break;
    }
    case '361010':
      seq(.25,.63,[[33,49],[31,51],[39,43],[38,44],[21],[25,27],[24,28],[20,22],[19,23]]);
      // The book cover swings through a full panel width. Seat the inserts
      // only after its spine comes up, before closing the cover.
      for(const i of [41,6]){
        groups[panels[i][0]][2]+=250;
        panels[i][5].push([.63,.745,250,0,i===41?0:1,i===41?-1:0,0]);
      }
      break;
    case '121111': // The two unscored side ears flare away from the handle.
      for(const i of [19,20])panels[i][3].at(-1)[1]*=-1;
      break;
    case '110090':
    case '112060':{
      const j=id==='110090'?0:2;
      if(j){
        seq(0,.44,[[0,4],[2,3]]);
        seq(.44,.73,[[7,8],[9,10],[5],[6]]);
      }else seq(.14,.71,[[5],[7,8],[6]]);
      seq(.73,1,[[14+j,15+j,17+j,18+j],[13+j],[16+j],[11+j,12+j],[9+j,10+j]]);
      break;
    }
    case 'flute-suitcase-box':
      seq(0,.42,[[4],[1,2,3],[9,15],[7],[13]]);
      seq(.43,.71,[[6,12],[5,11]]);
      // Direct erected assembly skips the factory flat-glue cycle.
      for(const i of [8,14])panels[i][3]=[[0,0],[1,0]];
      break;
    case 'film-routine-box':
      seq(0,.43,[[4],[1,3],[2]]);
      seq(.43,1,[[9,10,11,12],[6,8],[5,7]]);
      break;
    case 'film-snap-lock': seq(.2,.4,[[8],[7,11],[5]]);break;
    case 'flute-hanger-box':seq(5/7,1,[[15],[14]]);break;
    case 'flute-display-tray':seq(.71,1,[[13,14],[10,12],[1],[4],[2]]);break;
    case 'sos-bag-splay-bottom':seq(2/3,1,[[16,18,25,27],[3],[11]]);break;
    case 'sos-bag-auto-bottom':
      // Both ears have folded flat by stage 2.5. Seat one long flap first.
      for(const i of [12,30]) for(const key of panels[i][3])
        if(key[0]>5/6+1e-5)key[0]=5/6+(i===30?1/12:0)+(key[0]-5/6)*.5;
      break;
    case '128130':seq(0,1/7,[[4,6,22,24],[3,5,21,23],[2,18],[8,11]]);break;
    case '362010':
      seq(.5,2/3,[[8,15],[9,16],[2,5],[3,6]]);
      seq(.5,2/3,[[31,33],[35,37],[30,32],[34,36]]);
      break;
    case '112030':
    case '112031':
      seq(.11,.54,[[5],[6,8],[7]]);
      // The crown has two top slits but no matching bottom cut through
      // the other hearts. Hold these leaves out for manual threading.
      for(const i of [9,11]){
        panels[i][3]=[[.11,0],[.4,-.15],[.8,-.15],[1,0]];
        panels[i+4][3]=[[.2,0],[.52,-.42],[.74,-.42],[1,-.22]];
        // A break in a score is not a slot. Keep the narrow strip on
        // its own side of the original hinge instead of piercing the lid.
        const y=panels[i+4][2][1];
        for(const j of [i,i+4]){
          const poly=panels[j][4],xs=poly.map(pt=>pt[0]),ys=poly.map(pt=>pt[1]);
          const l=Math.min(...xs),r=Math.max(...xs),a=j===i?y:Math.min(...ys),b=j===i?Math.max(...ys):y;
          panels[j][4]=[[l,a],[r,a],[r,b],[l,b]];
        }
      }
      break;
    case '112090':seq(5/7,6/7,[[5],[11]]);break;
    case '156410':seq(1/7,4/7,[[8,9],[15,16],[1,4],[3,6],[2,5]]);break;
    case '16101203':seq(4/7,5/7,[[3,8,20,27],[2,7,19,26]]);break;
    case '160031':seq(8/11,10/11,[[23,26],[24,27],[34,35],[36,37]]);break;
    case '102010':
    case '10201102':{
      // Allow a shallow over-travel, then return all three layers to 90°.
      const start=id==='102010'?2/8:2/9,end=id==='102010'?6/8:5/9;
      const dt=(end-start)/4;
      for(const [i,k] of [[11,0],[9,1],[10,1],[12,2]]){
        const dir=Math.sign(panels[i][3].at(-1)[1]);
        panels[i][3]=[[start+k*dt,0],[start+(k+1)*dt,dir*1.66],
          ...(k<2?[[end-dt,dir*1.66]]:[]),[end,dir*Math.PI/2]];
      }
    }
  }
}
function sequenceGiftBox(id,layers,steps,groups,panels,sheet) {
  const faces=layers.flatMap(l=>l.faces);
  const byName=new Map(faces.map((f,i)=>[f.name,panels[i]]));
  const face=name=>faces.find(f=>f.name===name);
  function sequence(begin,end,stages){
    const dt=(end-begin)/stages.length/steps;
    stages.forEach((names,j)=>{
      for(const name of names.split(' '))
        scheduleFold(byName.get(name),begin/steps+j*dt,begin/steps+(j+1)*dt);
    });
  }
  const doors=/^36208(0|1|001)$/.test(id);
  if(doors||/^366012(04|05)?$/.test(id)){
    // Close the ears before raising the end walls. Fold the narrow turn-ins
    // over the rims only once both pairs of walls are upright.
    sequence(0,2,['BHL BHR BFL BFR','BH BF','BR BL','BHLB BHRB BFLB1 BFRB1',
      'BHLT BHRT BFLB BFRB','BH2 BF2','BH1 BF1','BL2 BR2','BL1 BR1']);
    if(doors){
      const bottom=byName.get('B'),lift=face('BH').h*1.7;
      groups[bottom[0]][2]+=lift;
      bottom[5].push([.51,.69,lift,0,0,-1,0]);
      if(id==='362081'){
        // Carry the separate bottom liner over the rim before seating it.
        byName.get('BB')[5].push([.15,.24,1.5*lift,0,0,-1,0],[.51,.65,1.5*lift,0,0,1,0]);
      }
    }
  }
  if(/^362011(03|04)?$/.test(id)){
    // Establish the sleeve before turning the tray's inside flaps. Keep the
    // fourth stage free for insertion along the original slide direction.
    sequence(0,1,['B1 H T F','HL FL BR TR','HR FR BL TL','HR1 FR1','BR1 TR1']);
    sequence(.85,2.85,['IHL IHR IFL IFR','IH IF','IL IR',
      'IH3 IF3 IL3 IR3 IHL1 IHR1 IFL1 IFR1','IH2 IF2','IH1 IF1','IL2 IR2','IL1 IR1']);
  }
  if(id==='36021001'){
    sequence(1,2,['F3T2L F3T3L F3BL F1T2R F1T3R F1BR','F3T2R2 F3R2 F1T2L2 F1L2',
      'F3T2R1 F3R1 F1T2L1 F1L1','F3T3R2 F3BR2 F1T3L2 F1BL2','F3T3R1 F3BR1 F1T3L1 F1BL1']);
  }
  if (/^360010(02|03)?$/.test(id)) {
    const lid=byName.get('T1'),base=groups[lid[0]];
    if (lid[5][0][6]) {
      // A half turn about world Z belongs in the blank orientation. Spinning
      // an already stacked lid sweeps its corners through the tray.
      base[1]*=-1;
      base[4]*=-1;
      base[6]=Math.PI;
      lid[5].shift();
    }
    const clearance=face('T1L2').w*3;
    lid[5][0][2]+=clearance;
    lid[5][1][2]-=clearance;
    const order=[['H','F'],['R','L'],['R1','R2','L1','L2']];
    for (const prefix of ['B1','T1']) order.forEach((suffixes,j)=>{
      for (const suffix of suffixes)
        scheduleFold(byName.get(prefix+suffix),.625+.075*j,.70+.075*j);
    });
  }
  if (/^360180(0[3-6])?$/.test(id)) {
    // Form the collar clear of the bottom wings. Raise the bottom onto it
    // during the pause before the lid descends.
    const collar=byName.get('N3'),bottom=byName.get('B');
    const lift=face('N3').h*1.2;
    groups[collar[0]][1]+=.12;
    groups[bottom[0]][2]-=lift;
    bottom[5].push([.51,.75,lift,0,0,1,0]);
    return .56;
  }
  if (/^361011(02|05)?$/.test(id)) {
    const liner=byName.get('X'),tray=byName.get('F1');
    const origin=groups[liner[0]],base=groups[tray[0]];
    const [begin,end,travel]=liner[5][2];
    const clear=sheet.h*.8,depth=base[3]+(face('F1').y+face('F1').h/2)*(base[6]?1:-1);
    // Register the liner above the tray, parallel to its floor. Keep it
    // centred irrespective of which way the print was laid out on the sheet.
    groups[liner[0]]=[origin[0],liner[5][0][2],clear,depth-face('X').h/2,Math.PI/2,0,0];
    liner[5]=[[begin,end,clear+origin[3]+travel,0,0,1,0]];
    const lift=face('F1T3').h*.9;
    base[2]+=lift;
    tray[5].push([end*.72,end,lift,0,0,-1,0]);
    // Fold the ears first. The small compensating turn brings the inner
    // walls upright after the two preceding bends of 89.8 degrees.
    const order=['T3L T3R B3L B3R','T3 B3','L3 R3','T0 L0 R0 B0 T2L T2R B2L B2R',
      'T1 B1','T2 B2','L1 R1','L2 R2'];
    const times=[0,.3,.65,1,1.23,1.41,1.6,1.8,2];
    order.forEach((names,j)=>{
      for(const name of names.split(' ')){
        const panel=byName.get('F1'+name), angle=panel[3].at(-1)[1];
        scheduleFold(panel,times[j]/steps,times[j+1]/steps,
          name.endsWith('1') ? Math.sign(angle)*90.4*rad : angle);
      }
    });
    const corner=1.6/steps;
    for(const panel of panels){
      if(panel[0]!==byName.get('F3')[0]) continue;
      const keys=panel[3];
      if(keys.length<3||keys[1][0]>1/steps+.001)continue;
      const spine=['HB','HT','H'].some(name=>panel===byName.get(name));
      keys[spine?1:2][0]=corner;
    }
    byName.get('F4')[5][1][0]=corner;
    return .50;
  }
  return .28;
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
  const spacing=sequenceGiftBox(id,layers,steps,groups,panels,sheet);
  return [steps,groups,panels,spacing];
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
  if(id==='card-drawer-box'){
    // Withdraw along the open end before crossing the sleeve's side wall.
    const tray=parts.findIndex(p=>p.id==='tray'),path=panels[tray][6];
    const clear=path[1].slice();
    clear[0]=.755;
    clear[8]=0;
    path.splice(1,0,clear);
    const order=[[25,26,27,28,15,16],[13,14],[10,12],[7,8],[5],[2],[6],[4]];
    order.forEach((ids,j)=>{
      for(const i of ids)
        scheduleFold(panels[parts.findIndex(p=>p.id==='tray#'+i)],(2+j*3/8)/n,(2+(j+1)*3/8)/n);
    });
  }
  return [n,[],panels];
}
const pack={},jobs={};
for (const {sheet,spec} of styles) {
  if (spec.xs || spec.bag!==undefined) continue;
  const id=sheet.title.match(/ (\d+)$/)?.[1], i=sheets.indexOf(sheet);
  try {
    if(spec.flex||spec.pillow||spec.bandForm)continue;
    const rig=require('./form-sheets.cjs')(B,id,sheet) || (id?pac(id,sheet):hey(heyIds[i],sheet));
    if (!rig) continue;
    stagger(id||heyIds[i],rig[2],rig[1]);
    if(id==='112030'||id==='112031')rig[4]=2;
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
  const title=sheets.find(s=>B.registration(s)===key)?.title;
  if(/ 1883[01]0$/.test(title))require('./gussets.cjs')(rig[2],title.endsWith('188310'));
  if(!B.validRig(JSON.parse(JSON.stringify(rig)))) {
    console.log('Incomplete registration',sheets.find(s=>B.registration(s)===key)?.title);
    delete pack[key];
  }
}
console.log('Fold maps',Object.keys(pack).length);
if(!Object.keys(pack).length) throw Error('No valid motion data. Previous pack preserved.');
fs.writeFileSync(path.join(root,'panel/rigs.json'),JSON.stringify(pack,(_,x)=>typeof x==='number'?+x.toFixed(6):x));
