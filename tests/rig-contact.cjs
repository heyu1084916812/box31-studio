const assert=require('node:assert/strict');
for(const k of ['engine','paper','catalog','materials','assembly','surfaces','contour','drafting','plates','rigs','fold'])require('../panel/'+k);
const fs=require('node:fs'),path=require('node:path');
const pack=process.argv[2]||path.join(__dirname,'../panel/rigs.json');
if(!fs.existsSync(path.join(__dirname,'../panel/refs.json')) || !fs.existsSync(pack)){
  console.log('No local motion pack, skipping the rigid panel sweep.');
  process.exit(0);
}
const B=Box31,R=require('../panel/refs.json').map(B.referenceSheet);
const styles=B.installPlates(R,JSON.parse(fs.readFileSync(pack,'utf8'))).flatMap(f=>f.styles).filter(s=>s.spec.rig);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
// Test the actual folded material polygons rather than overlapping UV boxes.
// The one flexible tab is checked against its slit separately in rigs.cjs.
function group(m,t){
 const bins=new Map();
 for(const f of B.rigPieces(m,t)){
  const i=f.rigFace;
  if(m.rig.panels[i].slot)continue;
  // Each bent strip has its own plane. Test all of them, keeping the face
  // number of the original liner in diagnostics and rejoining it when flat.
  const key=f.rigBand ? i+':'+f.rigBand : i;
  if(!bins.has(key))bins.set(key,{i,n:f.n,o:f.poly[0],polys:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
  const b=bins.get(key);b.polys.push(f.poly);
  for(const v of f.poly)for(let k=0;k<3;k++){b.lo[k]=Math.min(b.lo[k],v[k]);b.hi[k]=Math.max(b.hi[k],v[k]);}
 }
 return [...bins.values()];
}
// A panel can be concave or have holes. Merge only touching convex fragments
// along the line of intersection. A gap must remain a gap in this test.
function section(a,b,ray,delta=0){
 let lo=Infinity,hi=-Infinity;const ranges=[];
 for(const poly of a.polys){
  let p=poly.at(-1),d=dot(sub(p,b.o),b.n)-delta,l=Infinity,h=-Infinity;
  for(const q of poly){
   const z=dot(sub(q,b.o),b.n)-delta;
   lo=Math.min(lo,z);hi=Math.max(hi,z);
   if(d*z<=0&&d!==z){
    const w=dot(p,ray)+dot(sub(q,p),ray)*d/(d-z);
    l=Math.min(l,w);h=Math.max(h,w);
   }
   d=z;p=q;
  }
  if(h-l>1e-6)ranges.push([l,h]);
 }
 if(lo>=-1e-6||hi<=1e-6||!ranges.length)return;
 const spans=[];
 for(const [l,h] of ranges.sort((u,v)=>u[0]-v[0])){
  const last=spans.at(-1);
  if(last&&l<=last[1]+1e-5)last[1]=Math.max(last[1],h);
  else spans.push([l,h]);
 }
 return spans;
}
function scan(m,t,e){
 const panels=group(m,t),result=[];
 for(let i=0;i<panels.length;i++)for(let j=0;j<i;j++){
  const a=panels[j],b=panels[i];
  if(a.lo.some((v,k)=>v>b.hi[k]||a.hi[k]<b.lo[k]))continue;
  const axis=cross(a.n,b.n),len=Math.hypot(...axis); if(len<1e-6)continue;
  const ray=axis.map(x=>x/len),p=section(a,b,ray); if(!p)continue;
  const q=section(b,a,ray);if(!q)continue;
  // Require material on both sides of each plane at the same projected
  // location. This rejects grazing contact, seams and isolated corner slivers.
  const bands=[q,...[-e,e].flatMap(offset=>[section(a,b,ray,offset),section(b,a,ray,offset)])];
  if(bands.some(s=>!s))continue;
  let spans=p;
  for(const other of bands){
   const keep=[];
   for(const [x,y] of spans)for(const [u,v] of other){
    if(Math.min(y,v)-Math.max(x,u)>e)keep.push([Math.max(x,u),Math.min(y,v)]);
   }
   spans=keep;
  }
  if(spans.length)result.push([a.i,b.i]);
 }
 return result;
}
// 0.5 mm probes find localized edge conflicts. A second 3 mm probe
// distinguishes broad crossings for triage. Neither is a penetration depth.
const fmt=x=>+(100*x).toFixed(2)+'%';
const rows=[],problems=[];
const tucks=['胶片自动锁底盒','胶片扣底盒','卡纸扣底盒','胶片管式组合盒','卡纸自动锁底盒'];
const collars=['360180','36018003','36018004','36018005','36018006'];
const drawers=['362010','603651','362011','36201103','36201104','36021001'];
const jackets=['128130','156410','161012','16101202','16101203','16101204','603950','卡纸抽屉盒',
  '362080','362081','36208001','360110','36011001','361010','361011','36101102','36101105','366012','36601204','36601205'];
const endTucks=['160031','110090','102010','10201102','10263002'];
const trays=['微坑飞机盒（外插）','微坑立牌展示盒'];
const micro=[...trays,'微坑手提礼箱','微坑吊口挂盒','微坑安全扣盒'];
const adjusted=[...micro,...endTucks,...jackets,...collars,...drawers,'12802001','112090','605360','16016001','603675','603674','615309','603673','615313','615311',
  '微坑扣底盒','微坑自动锁底盒',...tucks,'卡纸一体成型盒','15001103','15001104','603663','603668','603652'];
// Probe the cut edges of the actual moving polygons, not just the
// panel bounds. UV and hinge constraints are checked in rigs.cjs.
function checkTraySlots(m){
  const display=m.title==='微坑立牌展示盒',s=m.rig.s;
  const ids=display?[13,14,4]:[9,12];
  for(const id of ids){
    const {align,end}=m.rig.panels[id].feet;
    const k=id===4?2:0,normal=[+(k===0),0,+(k===2)],ray=[normal[2],0,normal[0]];
    let started=false,angled=false;
    for(let j=0;j<=80;j++){
      const parts=group(m,align+(end-align)*j/80),floor=parts.find(q=>q.i===0);
      const toes=parts.filter(q=>q.i===id),tip=toes.at(-1);
      assert(Math.abs(floor.n[1]-1)<1e-6,'floor not horizontal');
      assert(toes.slice(0,-1).every(q=>q.hi[1]<floor.o[1]),'liner touched the floor');
      const spans=section(tip,floor,ray);
      if(!spans){
        assert(!started && tip.hi[1]<=floor.o[1]+1e-6,'withdrawn tab');
        continue;
      }
      started=true;
      if(Math.abs(tip.n[1])>.02)angled=true;
      assert.equal(spans.length,2,'missing tab');
      // The slot walls are rounded. Probe the material on either side
      // at the actual crossing of each toe edge with the floor.
      for(const [i,[l,h]] of spans.entries())for(const v of [l,h]){
        const x=(dot(tip.n,tip.o)-floor.o[1]*tip.n[1]-v*tip.n[2-k])/tip.n[k];
        const edges=section(floor,{n:normal,o:normal.map(n=>n*x)},ray);
        assert.equal(edges?.length,3,'missed a slot');
        assert(l>edges[i][1] && h<edges[i+1][0],'clipped a rounded end');
      }
    }
    assert(started && angled,'no angled entry '+id);
    const final=group(m,1).filter(q=>q.i===id).at(-1);
    assert(Math.abs(final.n[1])<1e-5 && final.hi[1]>m.rig.trayCenter+s,'tab did not spring upright');
  }
}
function checkOpenings(m){
  if(trays.includes(m.title))return checkTraySlots(m);
  const {s}=m.rig;
  const axis=k=>[0,1,2].map(i=>+(i===k));
  const slice=(q,k,v,j)=>section(q,{n:axis(k),o:axis(k).map(a=>a*v)},axis(j));
  if(m.title==='微坑安全扣盒'){
    for(const [tab,wall,end] of [[6,11,5/9],[5,14,1]]){
      let started=false,oblique=false;
      for(let j=0;j<=240;j++){
        const parts=group(m,end-(240-j)/1440);
        const q=parts.find(p=>p.i===tab),r=parts.find(p=>p.i===wall);
        const crossing=slice(q,0,r.o[0],2);
        if(!crossing){
          assert(!started && q.hi[0]<=r.o[0]+1e-5,'catch pulled out during release');
          continue;
        }
        started=true;
        if(Math.abs(q.n[0])>.1)oblique=true;
        const y=q.o[1]-(r.o[0]-q.o[0])*q.n[0]/q.n[1];
        const edges=slice(r,1,y,2);
        assert.equal(edges?.length,2,'missed catch slot');
        for(const [l,h] of crossing)
          assert(l>edges[0][1] && h<edges[1][0],'catch clipped slot');
      }
      assert(started && oblique,'catch did not enter at an angle');
    }
  }else if(m.title==='微坑手提礼箱'){
    for(let j=0;j<=120;j++){
      const parts=group(m,.85+j/800);
      const handles=parts.filter(q=>q.i===6 || q.i===12);
      for(const wing of parts.filter(q=>q.i===10 || q.i===16)){
        const y=73.68*s,edges=slice(wing,1,y,0);
        assert.equal(edges?.length,2,'missing handle slot');
        const z=wing.o[2]-(y-wing.o[1])*wing.n[1]/wing.n[2];
        for(const q of handles){
          assert(q.lo[0]>edges[0][1] && q.hi[0]<edges[1][0],'handle clipped slot');
          assert(slice(q,1,y,2).some(([l,h])=>l<z && z<h),'empty handle slot');
        }
      }
    }
  }else{
    const parts=group(m,1);
    for(const i of [5,7]){
      const wall=parts.find(q=>q.i===i);
      const edges=slice(wall,1,67.25*s,2);
      assert.equal(edges?.length,2);
      assert(Math.abs(edges[0][1]+77.5*s)<.001*s && Math.abs(edges[1][0]+42.5*s)<.001*s,'hanger holes out of register');
    }
  }
}
let count=0, detailCount=0,detailStyles=0;
for(const style of styles){
  if(process.argv[2])delete style.spec.rigKey; // Compare the supplied pack as recorded.
  const m=B.sketch(B.selectStyle(B.defaults,style));
  const id=m.title.split(' ').at(-1),tuned=adjusted.includes(id);
  const card=m.title==='卡纸自动锁底盒',automatic=card||m.title==='微坑自动锁底盒';
  const liner=m.title==='卡纸一体成型盒';
  if(tuned&&!process.argv[2]){
    // Extra checks in the changed part of the motion. Keep the original
    // full sweep below for comparability, including the automatic bottom.
    const end=liner?2/3:1;
    detailStyles++;
    if(micro.includes(id))for(const scale of [.75,1,1.5]){
      const p=B.selectStyle(B.defaults,style);
      checkOpenings(B.sketch(B.changeValue({...p},'sheetWidth',m.w*scale)));
    }
    for(let i=0;i<=700;i++){
      const t=end*i/700, hit=scan(m,t,.1);
      detailCount++;
      if(hit.length)problems.push([m.title,fmt(t),hit[0],'0.1 mm']);
    }
    // The two lips break into narrow strips as the box squares up.
    // Check adjacent strips and the opposite flap with a finer probe.
    // Include both shoulders during insertion and release.
    const windows=[];
    if(automatic)windows.push([.33,540]);
    if(tucks.includes(m.title))windows.push([.74,520]);
    if(micro.includes(id) || endTucks.includes(id) || jackets.includes(id))windows.push([.1,1800]);
    if(collars.includes(id))windows.push([.2,800]); // Rim corners and collar joints.
    if(drawers.includes(id))windows.push([.14,1720]); // Sleeve closure, insert and slide.
    for(const [start,n] of windows)
      for(let i=0;i<=n;i++){
        const t=start+i/2000,hit=scan(m,t,.01);
        if(hit.length)problems.push([m.title,fmt(t),hit[0],'0.01 mm']);
      }
  }
  const lid=/ 360010(02|03)?$/.test(m.title);
  const collar=/ 360180(0[3-6])?$/.test(m.title);
  const magnetic=/ 361011(02|05)?$/.test(m.title);
  const drawer=m.title==='卡纸抽屉盒';
  const wrapped=/ (362080|362081|36208001|366012(04|05)?|362010|603651|362011(03|04)?|36021001)$/.test(m.title);
  const n=lid||collar||magnetic||drawer||wrapped?500:200;
  const hits=[],wide=[];
  for(let j=1;j<=n;j++){
    count++;
    const t=j/n,small=scan(m,t,.5);
    if(!small.length)continue;
    const large=scan(m,t,3);
    hits.push([t,small]);
    if(large.length)wide.push([t,large]);
    if(process.argv[2])continue; // Optional historical pack for comparison only.
    const groups=m.rig.panels.map(p=>p.g);
    const bad=small.find(([a,b])=>tuned ||
      lid || / (188300|188310|112030|112031)$/.test(m.title) ||
      (drawer && a<29 && b>=29) ||
      (collar && groups[a]<2 && groups[b]>=2) ||
      (magnetic && (groups[a]===2 || groups[b]===2 || groups[a]===3 && groups[b]===3)));
    if (bad || large.length)
      problems.push([m.title,fmt(t),bad||large[0]]);
  }
  const sample=wide[0]||hits[0];
  const pair=sample?.[1][0].map(i=>i+1).join(' / ');
  // Adjacent sampled frames only. Never imply a continuous failure between
  // two isolated events.
  function ranges(samples){
    const spans=[];
    for (const [t] of samples){
      const last=spans.at(-1);
      if(last&&t-last[1]<1.01/n)last[1]=t;
      else spans.push([t,t]);
    }
    return spans.map(([a,b])=>a===b?fmt(a):fmt(a)+'–'+fmt(b)).join('、')||'—';
  }
  rows.push({name:m.title,warning:m.rig.stopReason,n,hits:hits.length,wide:wide.length,
    text:'| '+[m.title,n,ranges(wide),ranges(hits),pair||'—'].join(' | ')+' |'});
}
const small=rows.filter(r=>r.hits).length,large=rows.filter(r=>r.wide).length;
console.log(rows.length,'rigs,',count,'poses,',large,'flagged at 3 mm,',small,'at 0.5 mm including wide cases');
assert(rows.length>0);
if(!process.argv[2]){
  console.log('Additional 0.1 mm checks:',detailStyles,'styles,',detailCount,'poses');
  const dir=path.join(__dirname,'results');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'折叠交叉复查.md'),[
    '# 扩展刀模折叠交叉复查','',
    '共检查 '+rows.length+' 款原尺寸刀模、'+count+' 个姿态。3 mm 筛查命中 '+large+' 款，0.5 mm 筛查命中 '+small+' 款。另对 '+detailStyles+' 款做了 '+detailCount+' 次 0.1 mm 检查。','',
    '在工作台搜索名称或编号，拖至对应进度附近，从侧面和底面复核。折片号为程序内部编号，从 1 开始。表中列出首次较大范围交叉的一对折片，未触发时列出首次小范围交叉。','',
    '检查折面相交线和两侧的材料，探测间距用于筛查，不代表穿透深度。进度区间只合并相邻采样点。破折号表示本轮未检出。未评估共面叠层、纸厚、采样点之间的运动以及自定义开窗。240110 弹性插舌另做入孔测试。','',
    ...rows.filter(r=>r.warning).map(r=>'**需核对原刀模**　'+r.name+' 的两段压痕之间没有插口刀线。预览停在盖舌对位处，未测试穿扣。\n'),
    '| 刀模 | 采样数 | 3 mm 筛查 | 0.5 mm 筛查 | 折片号示例 |',
    '| --- | ---: | --- | --- | --- |',
    ...rows.sort((a,b)=>b.wide/b.n-a.wide/a.n||b.hits/b.n-a.hits/a.n).map(r=>r.text),''
  ].join('\n'));
}
assert.equal(problems.length,0,JSON.stringify(problems.slice(0,6)));
