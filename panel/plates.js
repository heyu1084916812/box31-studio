// Editable local dies. Keep the source immutable, including every Bézier handle.
// Only assign motion to a known layout after checking its actual score pattern.
(function (B) {
  'use strict';
  const mm = x => +B.fmt(x);
  const abs = Math.abs;
  const bags = ['三边封袋','三边封底折袋','中封枕形袋'];
  function profile(sheet) {
    const {title, list, w, h} = sheet;
    const scores = list.filter(it => it.type==='crease').map(it=>it.ps.map(q=>q[0]));
    const film={'自立袋':['doy',470,1],'风琴中封袋':['center',420,6],
      '侧封风琴袋':['edge',420,6],'四边封袋':['quad',400,5],'八边封平底袋':['flat',590,7]}[title];
    if(film && sheet.group==='软包装袋' && abs(w-film[1])<.01 && abs(h-200)<.01 && scores.length===film[2])
      return {flex:film[0],base:sheet.dims,mode:'立体袋成型'};
    const id=title.split(' ').at(-1);
    const bandForm=({'510340':'round','603610':'round','315303':'loose','512220':'loose','615312':'heart'})[id];
    if(bandForm)return {bandForm,base:sheet.dims,mode:bandForm==='loose'?'围条卷合 · 分件预览':'围条卷合'};
    if(id==='187010' && scores.length===9)return {pillow:true,base:sheet.dims,mode:'弧形压痕预折'};
    const bag = bags.indexOf(title);
    if (bag>=0 && sheet.group==='软包装袋' && scores.length===bag &&
        abs(w-[310,150,320][bag])<.001 && abs(h-[200,400,200][bag])<.001)
      return {bag, base:[150,200], mode:'袋身成型'};
    if (/^(卡纸|胶片|微坑)(反插|直插)盒$| (10001002|10001003|10001402)$/.test(title)) {
      const lines=scores.filter(([[x,y],[r,b]])=>abs(x-r)<.001 && abs(y-b)>h*.25);
      const flip=lines.some(([[x]])=>x<w*.08);
      const nx=x=>flip?w-x:x;
      const walls=lines.map(([[x]])=>nx(x)).sort((a,b)=>a-b);
      if (walls.length===4) {
        const xs=[0,...walls,w], L=xs[2]-xs[1], D=xs[3]-xs[2];
        const joints=xs.slice(0,4).map((x,i)=>{
          const mid=(x+xs[i+1])/2;
          return scores.filter(([[l,y],[r,b]])=>abs(y-b)<.001 && (nx(l)-mid)*(nx(r)-mid)<0)
            .map(([[,y]])=>y).sort((a,b)=>a-b);
        });
        const [a,b]=joints[0];
        if (joints[0].length===2 && joints[2].length===2 && abs(xs[1]-D)<3 &&
            abs(xs[4]-xs[3]-L)<3 && b-a>10 && w-xs[4]<D*.6) {
          // Lid and tuck tongue share two horizontal scores on the same wall.
          const ends=[-1,1].map(sign=>{
            const half=ys=>ys.filter(y=>sign*(y-(a+b)/2)>0).sort((a,b)=>sign*(a-b));
            const roots=joints.map(ys=>half(ys)[0]);
            const lid=[1,3].find(i=>half(joints[i]).length===2);
            if (!lid || ![0,2].every(i=>Number.isFinite(roots[i]))) return null;
            const tongue=half(joints[lid])[1];
            if (abs(abs(roots[lid]-tongue)-D)>4) return null;
            return {sign,roots,lid,tongue};
          });
          if (ends.every(Boolean)) {
            const opening=title.includes('窗') && list.filter(it=>it.type==='cut' &&
              it.ps.every(([[x,y]])=>nx(x)>xs[1] && nx(x)<xs[2] && y>a && y<b));
            const closed=opening && opening.length && opening.every((it,i)=>{
              const [x,y]=it.ps[1][0], [l,t]=opening[(i+1)%opening.length].ps[0][0];
              return Math.hypot(x-l,y-t)<.00001;
            });
            return {xs,flip,ends,a,b,opening:closed?opening.map(it=>list.indexOf(it)):null,
              base:[mm(L),mm(D),mm(b-a)],mode:'双插成型'};
          }
        }
      }
    }
    return {base:sheet.dims,mode:'展开材质'};
  }
  B.installPlates = (sheets,rigs={},refresh=false) => {
    const old = B.families.filter(f=>f.plates);
    if (old.length && !refresh) throw Error('刀模已加载');
    const start = B.families.length - old.length;
    const groups=new Map();
    for (const sheet of sheets) {
      const name=sheet.group;
      if (!groups.has(name)) {
        const t=start+groups.size,key='plateStyle'+t;
        const gauge=name==='软包装袋'||name==='胶片盒'?'filmGauge':name==='微坑盒'?'zzhd1':
          name==='精装盒'||name.startsWith('礼盒')?'kitGauge':'zzhd2';
        const family={name,key,t,gauge,plates:true,styles:[]};
        groups.set(name,family);
      }
      const {key,t,styles}=groups.get(name), j=styles.length, spec=profile(sheet);
      const rigKey=rigs && B.registration(sheet);
      const rig=rigs?.[rigKey];
      if (rig && B.validRig(rig) && !spec.xs && spec.bag===undefined) {
        spec.rig=rig;
        spec.rigKey=rigKey;
        spec.mode=rig[4]===2?'分步折叠 · 仅预折':rig[4]?'分步折叠 · 按刀线推演':'分步折叠';
      }
      const fields=spec.xs?['plateL','plateW','plateH']:spec.bag!==undefined?['plateL','plateH']:['sheetWidth','sheetHeight'];
      const style={id:t+'-'+j,t,j,label:sheet.title,sheet,spec,fields};
      styles.push(style);
    }
    // Build first. A live refresh may append styles but must not reassign a saved index.
    const next = [...groups.values()];
    if (old.some((f,i)=>f.name!==next[i]?.name ||
        f.styles.some((s,j)=>s.label!==next[i].styles[j]?.label))) throw Error('刀模顺序变化，需重开工作台');
    Object.assign(B.defaults,{sheetWidth:0,sheetHeight:0,plateL:0,plateW:0,plateH:0,keepRatio:1});
    Object.assign(B.labels,{sheetWidth:'展开宽',sheetHeight:'展开高',plateL:'前面宽',plateW:'侧面宽',plateH:'盒身高',keepRatio:'尺寸联动'});
    B.options.keepRatio=['分别调整宽高','保持原图比例'];
    B.families.splice(start,old.length,...next);
    B.options.slian.splice(start,old.length,...next.map(f=>f.name));
    for (const {key,styles} of next) {
      if (!B.styleKeys.includes(key)) B.styleKeys.push(key);
      B.options[key]=styles.map(s=>s.label);
      B.defaults[key]=0;
    }
    return next;
  };
  B.resetPlate=(p,style)=>{
    style.fields.forEach((key,i)=>{p[key]=style.spec.base[i];});
    p.keepRatio=1;
  };
  B.resizePlate=(p,key)=>{
    if (!p.keepRatio || !['sheetWidth','sheetHeight','keepRatio'].includes(key)) return;
    const [w,h]=B.currentStyle(p).spec.base;
    if (key==='sheetHeight') p.sheetWidth=mm(p.sheetHeight*w/h);
    else p.sheetHeight=mm(p.sheetWidth*h/w);
  };
  B.checkPlate=(p,fail=(key,message)=>message)=>{
    const {fields,spec,sheet}=B.currentStyle(p);
    const [L,D,H]=fields.map(k=>p[k]);
    const bad=fields.find(k=>!Number.isFinite(p[k])||p[k]<10||p[k]>5000);
    if(bad)return fail(bad,'刀模尺寸范围为 10–5000 mm。');
    if (spec.xs) {
      const [l,d,h]=spec.base;
      const minSide=Math.max(30,sheet.w-spec.xs[4]+5);
      if(L<35)return fail(fields[0],'前面宽至少 35 mm。');
      if(D<minSide)return fail(fields[1],'侧面宽至少 '+B.fmt(minSide)+' mm。');
      if(H<50)return fail(fields[2],'盒身高至少 50 mm。');
      if(D>L+.001)return fail(fields[1],'侧面宽不能超过前面宽。');
      if(sheet.w+2*(L-l+D-d)>5350)return fail(fields[0],'展开宽度超过 5350 mm，请缩小前面宽或侧面宽。');
      if((sheet.h-h)*D/d+H>5350)return fail(fields[2],'展开高度超过 5350 mm，请缩小盒身高或侧面宽。');
    } else if (spec.bag!==undefined) {
      if(L<40 || L>2400)return fail(fields[0],'袋宽须在 40–2400 mm 之间。');
      if(D<50 || D>2400)return fail(fields[1],'袋高须在 50–2400 mm 之间。');
    }
    return '';
  };
  function linear(q,from,to) {
    const i=from.findIndex((n,i)=>i && q<=n);
    const j=i<0?from.length-1:i;
    return to[j-1]+(q-from[j-1])*(to[j]-to[j-1])/(from[j]-from[j-1]);
  }
  B.plateNet=p=>{
    const {fields,sheet,spec}=B.currentStyle(p),error=B.checkPlate(p);
    if (error) throw Error(error);
    const dims=fields.map(k=>p[k]);
    const m={p,product:'plate',title:sheet.title,plate:spec,printDims:dims,lids:[],slots:[]};
    let X,Y;
    if (spec.xs) {
      const [L,D,H]=dims,[l,d,h]=spec.base, dx=L-l, dz=D-d;
      const xs=spec.xs.map((x,i)=>x+[0,dz,dz+dx,2*dz+dx,2*(dx+dz),2*(dx+dz)][i]);
      const w=xs[5], a=spec.a*D/d, b=a+spec.b-spec.a+H-h;
      X=x=>spec.flip?w-linear(sheet.w-x,spec.xs,xs):linear(x,spec.xs,xs);
      Y=y=>y<spec.a?y*D/d:y>spec.b?b+(y-spec.b)*D/d:a+(y-spec.a)*(b-a)/(spec.b-spec.a);
      const ends=spec.ends.map(e=>({...e,roots:e.roots.map(v=>v===undefined?v:Y(v)),tongue:Y(e.tongue)}));
      const front=spec.flip?[w-xs[2],w-xs[1]]:[xs[1],xs[2]];
      Object.assign(m,{dims,xs:front,ys:[a,b],tube:{xs,ends,flip:spec.flip}});
    } else if (spec.bag!==undefined) {
      const [W,H]=dims,fin=spec.bag===2?10:0,joined=spec.bag===1;
      const gap=joined||fin?0:10, seal=fin?15:5;
      const sheets=joined?[[0,0,W,2*H]]:fin?[[0,0,2*(W+fin),H]]:[[0,0,W,H],[W+gap,0,W,H]];
      // Keep seal bands and the gap between separate webs at their actual widths.
      const face=x=>linear(x,[0,5,145,150],[0,5,W-5,W]);
      X=x=>fin?linear(x,[0,10,310,320],[0,10,10+2*W,20+2*W]):
        joined||x<=150?face(x):x>=160?W+10+face(x-160):W+x-150;
      Y=y=>joined?y*H/200:linear(y,[0,200-seal,200],[0,H-seal,H]);
      const start=fin?W/2+fin:0;
      Object.assign(m,{p:{...p,bagW:W,bagH:H,seal,zipper:0,hang:0},xs:[start,start+W],ys:[0,H],
        dims:[W,0,H],pouch:{joined,gap,fin,gusset:0,sheets}});
    } else {
      const [w,h]=dims;
      const sx=w/spec.base[0],sy=h/spec.base[1];
      X=x=>x*sx;
      Y=y=>y*sy;
      Object.assign(m,{dims:[w,0,h],xs:[0,X(sheet.w)],ys:[0,Y(sheet.h)],flatPlate:true});
    }
    // Identity dimensions keep even sub-micron source coordinates exact.
    if (dims.every((d,i)=>d===spec.base[i])) X=Y=q=>q;
    m.w=X(sheet.w);
    m.h=Y(sheet.h);
    // Always transform from the source so undo and repeated resizes cannot accumulate drift.
    m.list=sheet.list.map(it=>({...it,ps:it.ps.map(q=>q.map(([x,y])=>[X(x),Y(y)]))}));
    if (spec.opening) {
      // Preserve the segmented die, but let Illustrator edit the closed window.
      const segments=spec.opening.map(i=>m.list[i]);
      m.windowSegments=new Set(segments);
      if (p.customWindow) m.list=m.list.filter(it=>!m.windowSegments.has(it));
      else {
        const ps=segments.map((it,i)=>[it.ps[0][0],segments[(i+segments.length-1)%segments.length].ps[1][1],it.ps[0][2]]);
        m.windowCut={type:'cut',tag:'window',closed:true,ps};
      }
    }
    if (p.keepRatio && (spec.flex||spec.pillow||spec.bandForm)){
      Object.assign(m,{flatPlate:false,flex:spec.flex,pillow:spec.pillow,bandForm:spec.bandForm});
    }
    if (spec.rig && p.keepRatio) B.bindRig(m,sheet);
    return m;
  };
})(globalThis.Box31);
