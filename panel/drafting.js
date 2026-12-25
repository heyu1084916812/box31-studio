// Engineering overlay. Coordinates stay in sheet mm, stroke and type sizes in pt.
(function (B) {
  'use strict';
  const pt = 25.4 / 72;
  const pens = {
    cut: { color: '#e14b43', width: 1.2, dash: [] },
    crease: { color: '#277bdb', width: 1.2, dash: [5, 3] },
    seal: { color: '#8338aa', width: 1.2, dash: [2, 2] },
    halfcut: { color: '#b25b16', width: 1.2, dash: [6, 2, 1, 2] },
    perf: { color: '#008076', width: 1.2, dash: [3, 2] },
    bleed: { color: '#008566', width: 1, dash: [7, 3, 1, 3] },
    dimension: { color: '#23569d', width: 0.85, dash: [] },
  };
  const point = (a) => [a, a, a];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const length = (a) => Math.hypot(...a);
  const eps = 1e-7;

  // Parallel offsets can form loops at notches and slits. Split at crossings,
  // then walk the outer face from the leftmost point, keeping paper on the right.
  function exterior(points) {
    const edges = points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      return { a, b, v: sub(b, a), cuts: [0, 1] };
    }).filter((e) => length(e.v) > eps);
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      for (let j = 0; j < i; j++) {
        const f = edges[j], den = cross(e.v, f.v);
        if (Math.abs(den) < 1e-12) continue;
        const d = sub(f.a, e.a), s = cross(d, f.v) / den, t = cross(d, e.v) / den;
        if (Math.min(s, t) < -1e-10 || Math.max(s, t) > 1 + 1e-10) continue;
        if (s > 0 && s < 1) e.cuts.push(s);
        if (t > 0 && t < 1) f.cuts.push(t);
      }
    }
    const nodes = new Map();
    function node(p) {
      const key = p.map((v) => Math.round(v / eps)).join(',');
      if (!nodes.has(key)) nodes.set(key, { p, links: new Set() });
      return nodes.get(key);
    }
    let start;
    for (const { a, v, cuts } of edges) {
      let prev;
      for (const t of cuts.sort((a, b) => a - b)) {
        const n = node(a.map((x, i) => x + t * v[i]));
        if (!start || n.p[0] < start.p[0]) start = n;
        if (prev && prev !== n) {
          n.links.add(prev);
          prev.links.add(n);
        }
        prev = n;
      }
    }
    const ring = [];
    let n = start, from = Math.PI;
    do {
      ring.push(n.p);
      let next, best = Infinity;
      for (const candidate of n.links) {
        const [dx, dy] = sub(candidate.p, n.p);
        const angle = Math.atan2(dy, dx);
        const turn = (angle - from + 2 * Math.PI) % (2 * Math.PI);
        if (turn > 1e-8 && turn < best) {
          best = turn;
          next = candidate;
        }
      }
      if (!next || ring.length > 2 * nodes.size) throw Error('出血轮廓无法闭合，请调整出血位。');
      from = Math.atan2(n.p[1] - next.p[1], n.p[0] - next.p[0]);
      n = next;
    } while (n !== start);
    return ring;
  }
  function offset(ring, d) {
    const points = [], count = ring.length;
    const normals = ring.map((p, i) => {
      const [x, y] = sub(ring[(i + 1) % count], p);
      return Math.atan2(-x, y);
    });
    for (let i = 0; i < count; i++) {
      const p = ring[i], a = normals[(i + count - 1) % count];
      let turn = normals[i] - a;
      if (turn <= -Math.PI + 1e-9) turn += 2 * Math.PI;
      if (turn > Math.PI + 1e-9) turn -= 2 * Math.PI;
      const steps = Math.max(1, Math.ceil(turn / Math.min(0.25, Math.sqrt(0.08 / d))));
      for (let j = 0; j <= steps; j++) {
        if (j && turn < 0) points.push(p);
        const t = a + turn * j / steps;
        points.push([p[0] + d * Math.cos(t), p[1] + d * Math.sin(t)]);
      }
    }
    return { type: 'bleed', closed: true, ps: exterior(points).map(point) };
  }
  // Distances between the same exterior polylines used by offset(). Neither
  // the bounding boxes nor a nominal sheetGap describe nested/rotated blanks.
  function pointGap(p, a, b) {
    const x=b[0]-a[0], y=b[1]-a[1], u=p[0]-a[0], v=p[1]-a[1];
    const t=Math.max(0,Math.min(1,(x*u+y*v)/(x*x+y*y || 1)));
    return Math.hypot(u-t*x,v-t*y);
  }
  function blankGap(rings) {
    let gap=Infinity;
    for(let i=1;i<rings.length;i++) for(let j=0;j<i;j++){
      const first=rings[i], second=rings[j];
      for(let k=0;k<first.length;k++){
        const a=first[k], b=first[(k+1)%first.length], ab=sub(b,a);
        for(let l=0;l<second.length;l++){
          const c=second[l], d=second[(l+1)%second.length];
          if(Math.max(a[0],b[0])+gap<=Math.min(c[0],d[0]) || Math.max(c[0],d[0])+gap<=Math.min(a[0],b[0]) ||
             Math.max(a[1],b[1])+gap<=Math.min(c[1],d[1]) || Math.max(c[1],d[1])+gap<=Math.min(a[1],b[1]))continue;
          const cd=sub(d,c);
          if(cross(ab,sub(c,a))*cross(ab,sub(d,a))<0 && cross(cd,sub(a,c))*cross(cd,sub(b,c))<0)return 0;
          gap=Math.min(gap,pointGap(a,c,d),pointGap(b,c,d),pointGap(c,a,b),pointGap(d,a,b));
          if(gap<eps)return 0;
        }
      }
    }
    return gap;
  }
  const cache = new WeakMap();
  function checkOutput(m, bleed=0) {
    const saved=cache.get(m);
    if(saved?.bleed===bleed)return saved;
    const result={bleed,paths:[],error:'',warning:''};
    try {
      if(bleed!==0 && (!Number.isFinite(bleed) || bleed<0.1 || bleed>20 || Math.abs(bleed*10-Math.round(bleed*10))>eps))
        throw Error('出血位须为 0.1 至 20 mm，步长 0.1 mm。');
      // Raw reference sheets also need plate-style separation of holes and blanks.
      const outline=m.outline || B.outline(m.product==='reference' ? {...m,p:{},plate:true} : m);
      const count=outline.blanks || m.kit?.sheets.length || m.pouch?.sheets.length || 1;
      if(!(outline.ratio>0.1) || outline.rings.length<count){
        result.error='刀模外轮廓未闭合，请调整尺寸或更换款式。';
      }
      else if(bleed){
        result.field='bleedMM';
        const rings=outline.rings.slice(0,count);
        result.paths=rings.map(ring=>offset(ring,bleed));
        const gap=blankGap(rings);
        if(gap+eps<2*bleed){
          const limit=Math.floor((gap+eps)*5)/10;
          const overlap=2*bleed-gap;
          result.summary='出血重叠'+(overlap<0.001 ? '不足 0.001' : ' '+B.fmt(overlap))+' mm';
          result.detail='最小间距 '+B.fmt(gap)+' mm。'+
            (limit ? '单侧请设为 '+B.fmt(limit)+' mm 或更小。' : '请增大间距或关闭出血。');
          result.warning=result.summary+'，'+result.detail;
        }
      }
    } catch(e) { result.error=e.message; }
    cache.set(m,result);
    return result;
  }
  function bleeds(m, distance) {
    const check=checkOutput(m,distance);
    if(check.error)throw Error(check.error);
    return check.paths;
  }

  // Sheet coordinates are millimetres. Shared measurements feed the canvas,
  // Illustrator point text and SVG, including the actual trimmed last panel.
  function sheetHeading(m){
    const p=m.p, t=p?.slian, style=p && B.currentStyle(p);
    const lock=t===1 && [2,5,6].includes(p.hegk) || t===2 && p.hegk3===2;
    const name=(style ? B.families[t].name+' · '+style.label : m.title) +
      (lock?' · '+B.options.csk[p.csk]:'');
    // Motion can be enabled or disabled without changing what the two inputs
    // measure. Use the actual sheet extents, just like the total dimension lines.
    const sheet=m.product==='reference' || style?.fields?.includes('sheetWidth');
    const dims=sheet ? [m.w,m.h] : m.printDims || m.dims;
    const caption=sheet ? '展开尺寸' : m.pouch?'袋宽 × 袋高':
      t===9?'口径 × 底径 × 高':t===10?'瓶径 × 瓶高 × 标高':'成盒尺寸';
    const sizes=caption+'  '+dims.map(B.fmt).join(' × ')+' mm';
    return {name,sizes,dims,lock};
  }
  function exportName(m,kind,{productName=''}={}){
    const {name,dims}=sheetHeading(m), p=m.p, t=p?.slian;
    const direction=t===6 && !m.wrap ? 'seamSide' : [null,'schxin','kdhxin','sthxin'][t];
    const orientation=direction && B.options[direction][p[direction]];
    const windowKey=t===0?'hzkc2':t===7?'bagWindow':'hzkc';
    const opening=p?.customWindow ? '自定义开窗' : m.windowCut && !m.plate ?
      (t===8?'':B.options[windowKey][p[windowKey]]+'-')+B.options.windowShape[p.windowShape]+'窗' : '';
    // Keep plate numbers and foil dimensions at the end of long labels.
    function shorten(text,half){
      const chars=Array.from(text.trim());
      return chars.length<=2*half ? chars.join('') : chars.slice(0,half).join('')+'…'+chars.slice(-half).join('');
    }
    // The CEP destination is a File path, so also avoid URI escape sequences.
    return [shorten(productName,14),shorten(name.replaceAll(' · ','_'),22),orientation,opening,
      dims.map(B.fmt).join('x'),shorten(kind,26)].filter(Boolean).join('_')
      .replace(/[<>:"/\\|?*%\x00-\x1f]+/g,'-').replace(/^[. ]+|[. ]+$/g,'')
      .replace(/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *\./i,'_$&');
  }
  function sheetInfo(m,{productName='',bleed=0}={}){
    const {name,sizes,lock}=sheetHeading(m);
    const p=m.p, t=p?.slian;
    const info=[];
    const note=(key,title,n=p[key])=>info.push({key,text:title+' '+B.fmt(n)});
    if(p){
      const stock=B.stockOf(p);
      note(stock.key,stock.key==='filmGauge'?'膜厚':'纸厚');
      if(t===0)note('bjhd','背脊');
      if(t>=1 && t<=4)note('zkkd2','粘口');
      if(t===5)note('zkkd','粘口');
      if(t===1 || (t===2 && p.hegk3<5) || (t===4 && !p.zdhxin)){
        note('gsgd','盖舌高');
        note('gsbg','舌角 R',Math.min(p.gsbg,p.gsgd/2));
      }
      if([1,2,4].includes(t))note('zsjg','防尘翼高',p.hzkd2/2+p.zsjg);
      const tab=t===0 && p.fjhxin>=8 && p.fjhxin<=15 || t===2 && p.hegk3>=5 ||
        t===3 && p.stkxin>=2 && p.stkxin<=6;
      if(lock || tab){
        note('cskd','插舌宽');note('csgd','插舌高');
        note('ckkdd','插孔宽',p.cskd+p.ckkdd);
        if(lock)note('ckgd','插孔高');
      }
      if(t===3 && p.stkxin<7){note('stkd','提孔宽');note('stgd','提孔高');}
      if(t===5)note('kckd','开槽');
      if(t===6 && m.wrap){
        const [wing,end]=m.wrap.ends.map(f=>Math.abs(f.tip-f.root));
        note('endDepth','端墙',end);note('wingDepth','副摇盖',wing);
      }else if(t>=6 && t<=8){
        const names={glue:'糊口',slot:'槽宽',overlap:'搭接',seal:'封边',gusset:'折底',
          tear:'撕口距顶',finWidth:'中封宽',doubleCut:'双刀位',holeY:'孔顶距边',zipY:'拉链距顶',
          zipW:'拉链宽',bagRadius:'袋角 R',clearance:'单边间隙',sheetGap:'刀模间距',
          sleeveTab:'外套粘口',doorGap:'门缝',tieWidth:'丝带孔宽',thumbRadius:'指扣 R',
          cordD:'绳孔直径',flapDrop:'前襟高',beltWidth:'腰封宽',collarRise:'围条露高'};
        for(const key of B.catalogFields(p).flat()){
          if(key==='lidDrop')note(key,'盖深',p[key]||m.kit.sheets[1].depth);
          if(names[key] && p[key]>0)note(key,names[key]);
        }
      }
      if(t===9)note('lap','搭接');
      if(t===10){note('fromBase','离底');note('labelGap','标间距');}
      if(t===11)note('bandTab','粘口');
      if(m.windowCut && !p.customWindow){
        const [l,a,r,b]=B.bounds([m.windowCut]);
        const keys=t===7?['bagWinW','bagWinH']:t===8?['kitWinW','kitWinH']:['kccd4','kcgd4'];
        note(keys[0],'窗宽',r-l);note(keys[1],'窗高',b-a);
      }
    }
    if(bleed)note('bleedMM','出血',bleed);
    return {name,sizes,info,product:productName.replace(/[\u0000-\u001f]/g,' ').trim()};
  }
  function dimensions(m,bleed=0,unit,options={}){
    const screen=!!unit;
    unit=unit||pt;
    const em=screen ? 11*unit : Math.max(4,m.w/75,m.h/48);
    const size=em/unit, gap=bleed+1.18*em;
    const list=[],labels=[];
    const line=(a,b,key)=>list.push({type:'dimension',key,closed:false,ps:[point(a),point(b)]});
    const textWidth=text=>Array.from(text).reduce((n,c)=>n+(c.charCodeAt(0)>255?1.02:.59),0);
    const p=m.p,t=p?.slian, keys=p?B.dimensionKeys(t,p):[];
    const [L,W,H]=keys;
    function arrows(xy,a,b,key){
      const tick=Math.min(.25*em,(b-a)*.19);
      line(xy(a,gap),xy(b,gap),key);
      for(const d of [1,-1]){
        const u=d>0?a:b;
        for(const s of [-1,1])line(xy(u,gap),xy(u+tick*d,gap+s*tick*.55),key);
      }
    }
    function chain(vertical,side,segments,total=false){
      const extent=vertical?m.h:m.w;
      const xy=(u,v)=>vertical?[side>0?m.w+v:-v,u]:[u,side>0?m.h+v:-v];
      const items=[];
      for(const [a,b,key] of segments){
        const len=b-a;
        if(!(len>.001) || a<-.001 || b>extent+.001)continue;
        const mid=(a+b)/2;
        const text=B.fmt(len)+(total?' mm':'');
        const half=(textWidth(text)/2+.22)*em;
        items.push({a,b,key,mid,text,half});
      }
      // Reserve room at full type size. Move a short span's label outward
      // instead of making its type smaller than the other dimensions.
      let end=-em;
      for(const item of items){
        item.pos=Math.max(item.mid,end+item.half);
        end=item.pos+item.half;
      }
      end=extent+em;
      for(const item of items.slice().reverse()){
        item.pos=Math.min(item.pos,end-item.half);
        end=item.pos-item.half;
      }
      const compact=end < -em*1.2;
      const ticks=new Set();
      for(const {a,b,key,mid,text,half,pos} of items){
        for(const u of [a,b]){
          if(!ticks.has(u)){
            line(xy(u,bleed+.18*em),xy(u,gap+.34*em),key);
            ticks.add(u);
          }
        }
        arrows(xy,a,b,key);
        if(compact && !total && b-a<2*half)continue;
        const center=compact?mid:pos;
        if(Math.abs(center-mid)>.01)line(xy(mid,gap),xy(center,gap+.45*em),key);
        labels.push({at:xy(center,gap+em),text,vertical,size,key,role:total?'total':'part'});
      }
    }
    chain(false,-1,[[0,m.w]],true);
    chain(true,-1,[[0,m.h]],true);
    const xs=m.xs||[],ys=m.ys||[];
    const spans=(v,k)=>v.slice(1).map((b,i)=>[v[i],b,k[i]]);
    if(!m.flatPlate && !m.rig && p){
      if(t>=1 && t<=6 && !m.wrap || t===11){
        const edges=[...new Set([0,...xs.filter(x=>x>0 && x<m.w-.001),m.w])];
        const glue=t===5?'zkkd':t===6?'glue':'zkkd2';
        const names=t===11?[W,H,W,H,'bandTab']:
          t===6 && !xs[0]?[L,W,L,W,glue]:[glue,L,W,L,W];
        chain(false,1,spans(edges,names));
        const [a,b]=ys, top=m.lids?.find(q=>q.sign<0),bottom=m.lids?.find(q=>q.sign>0);
        const body=t===11?L:H;
        const vertical=[[a,b,body]];
        if(top && top.end>0 && top.end<a && !top.header && !top.catches)
          vertical.unshift([0,top.end,'gsgd'],[top.end,a,W]);
        else vertical.unshift([0,a]);
        if(bottom && bottom.end>b && bottom.end<m.h && !bottom.catches)
          vertical.push([b,bottom.end,W],[bottom.end,m.h,'gsgd']);
        else vertical.push([b,m.h]);
        chain(true,1,vertical);
      }else if(t===0){
        chain(false,1,[[xs[0],xs[1],L]]);
        const hasTab=p.fjhxin>=8 && p.fjhxin<=15 && ys[0]>p.csgd;
        chain(true,1,hasTab ? spans([0,p.csgd,...ys],['csgd',H,W,H,W,H]) :
          spans([0,...ys],[H,W,H,W,H]));
      }else if(t===7 || t===8 || m.wrap){
        chain(false,1,[[xs[0],xs[1],L]]);
        chain(true,1,[[ys[0],ys[1],W]]);
      }
    }
    // Use the open space opposite the lid for one set of local dimensions.
    // Leave printed faces clear, including on mirrored and reverse-tuck layouts.
    if(t===1 || t===2){
      const measured=new Set();
      for(const lid of m.lids||[]){
        if(lid.header || lid.catches)continue;
        const {sign,mate,lock,dust}=lid;
        const left=xs[mate],right=xs[mate+1],toward=mate===2?1:-1;
        const depth=sign<0?lid.root:m.h-lid.root;
        const clearance=gap+1.85*em;
        const away=mate===2?left:right;
        function detail(key,vertical,edge,side,a,b){
          const lo=Math.min(a,b),hi=Math.max(a,b),text=B.fmt(hi-lo);
          const half=(textWidth(text)/2+.2)*em;
          if(measured.has(key) || hi-lo<.1 || depth<2*half+em)return;
          const xy=(u,v)=>vertical?[edge+side*v,u]:[u,edge+side*v];
          const center=vertical ? b+sign*Math.max((hi-lo)/2,half) : (lo+hi)/2;
          for(const u of [lo,hi])line(xy(u,bleed+.18*em),xy(u,gap+.3*em),key);
          arrows(xy,lo,hi,key);
          labels.push({at:xy(center,gap+em),text,vertical,size,key,role:'detail'});
          measured.add(key);
        }
        const root=dust[1];
        if(Number.isFinite(root) && (lock?Math.min(lock.l-left,right-lock.r):right-left)>clearance){
          // Measure the actual flap from its score, including the caliper offset.
          const flap=m.list.find(it=>{
            if(it.type!=='cut' || it.ps.length<4)return false;
            const [l,a,r,b]=B.bounds([it]);
            return l>=xs[1]-.01 && r<=xs[2]+.01 && r-l>(xs[2]-xs[1])*.5 &&
              Math.abs((sign<0?b:a)-root)<.01;
          });
          if(flap){
            const [,top,,bottom]=B.bounds([flap]),tip=sign<0?top:bottom;
            if(Math.abs(tip-root)<depth-.3*em)detail('zsjg',true,away,toward,tip,root);
          }
        }
        if(lock){
          const {l,r,rim,anchor}=lock,tip=2*rim-anchor;
          const room=Math.min(l-left,right-r);
          if(room>clearance && Math.abs(anchor-rim)+clearance<depth){
            detail('cskd',false,tip,sign,l,r);
            detail('csgd',true,toward>0?r:l,toward,tip,rim);
          }
        }
      }
    }
    if(screen)return {list,labels};
    const {name,sizes,product}=sheetInfo(m,options);
    const bottom=16+bleed+3.15*em;
    const margin=Math.max(bottom,(44*em-m.w)/2+16);
    // Align the title and finished size to the drawing. Long names may use
    // a second baseline instead of compressing the whole title block.
    const left=Math.min(0,(m.w-44*em)/2), available=m.w-2*left;
    const main=product||name;
    const primary=1.12*em, secondary=.94*em;
    const mainWidth=textWidth(main)*primary;
    const styleWidth=product?textWidth(name)*secondary+1.25*em:0;
    const sizeWidth=textWidth(sizes)*em;
    const wrap=mainWidth+styleWidth+sizeWidth+2*em>available;
    const topMargin=bottom+(wrap?4.2:2.55)*em;
    const y=-topMargin+16+primary;
    function title(x,y,text,height,maxWidth,align='left',role='header'){
      labels.push({at:[x,y],text,role,align,size:height/pt,maxWidth,
        color:role==='header'?'#152a44':'#52657c'});
    }
    title(left,y,main,primary,wrap?available:available-styleWidth-sizeWidth-2*em);
    if(product){
      const offset=wrap?0:mainWidth+1.25*em;
      title(left+offset,wrap?y+1.65*em:y,name,secondary,available-offset-sizeWidth-2*em,'left','style');
    }
    title(m.w-left,wrap?y+1.65*em:y,sizes,em,available,'right');
    return {list,labels,margin,topMargin,bottom};
  }
  // Local, fixed-size reference plates contain numeric geometry only.
  // Never interpret imported data as SVG markup, scripts or fold instructions.
  function referenceSheet([group,title,segments]) {
    if (![group,title].every(s=>typeof s==='string' && s.length<=60 && !/[<>&"'/\\]/.test(s)) ||
        !Array.isArray(segments) || !segments.length || segments.length>5000) throw Error('参考刀线格式有误');
    const list = segments.map(([type,...v])=>{
      if (!['cut','crease','halfcut','perf','seal'].includes(type) || ![4,8].includes(v.length) ||
          !v.every(n=>Number.isFinite(n) && Math.abs(n)<10000)) throw Error('参考线段格式有误');
      const a=v.slice(0,2), b=v.slice(2,4);
      return {type,closed:false,ps:[[a,a,v.length===8?v.slice(4,6):a],[b,v.length===8?v.slice(6):b,b]]};
    });
    const [l,t,r,b] = B.bounds(list), w=r-l, h=b-t;
    if (!(w>0 && h>0 && w<5400 && h<5400)) throw Error('参考图尺寸超出范围');
    for (const it of list) it.ps=it.ps.map(pt=>pt.map(([x,y])=>[x-l,y-t]));
    return {group,title,list,w,h,product:'reference',xs:[],dims:[+B.fmt(w),+B.fmt(h)]};
  }
  B.referenceSheet = referenceSheet;
  function drawing(m, options = {}) {
    const { dims=true,bleed=0 }=options;
    const check=checkOutput(m,bleed);
    if(check.error)throw Error(check.error);
    if(check.warning && options.confirmedOverlap!==check)throw Error(check.warning);
    const {list,labels,margin=15+bleed+pt,topMargin=margin,bottom=margin}=
      dims ? dimensions(m,bleed,null,options) : {list:[],labels:[]};
    const windows = B.windowPaths(m);
    for (const it of m.list) {
      const { type, ps, closed } = it;
      const opening = windows.includes(it) || !!m.windowSegments?.has(it);
      for (let i = 1; i < ps.length + Number(closed); i++) {
        const [a, , out] = ps[i - 1], [b, into] = ps[i % ps.length];
        if (length(sub(a, b)) + length(sub(a, out)) + length(sub(b, into)) < eps) continue;
        list.push({ type, opening, closed: false, ps: [[a, a, out], [b, into, b]] });
      }
    }
    list.push(...check.paths);
    return { w:m.w,h:m.h,margin,topMargin,bottom,list,labels,pens,windows,
      registration: m.product==='reference' ? null : B.registration(m) };
  }
  function drawingSVG(m, options) {
    const { w,h,margin,topMargin,bottom,list,labels } = drawing(m, options);
    const {name,sizes}=sheetHeading(m);
    const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const fmt = B.fmt, width = fmt(w + 2 * margin), height = fmt(h + topMargin + bottom);
    const groups = Object.entries({...pens,window:pens.cut}).map(([type, pen]) => {
      const paths = list.filter((it) => (it.opening?'window':it.type) === type);
      if (!paths.length) return '';
      const dash = pen.dash.length ? ' stroke-dasharray="' + pen.dash.map((v) => v * pt).join(' ') + '"' : '';
      const lines = paths.map((it, i) => `<path id="${type}_${i+1}" d="${B.path(it)}"/>`);
      if (type==='dimension') for (const {at,text,size,vertical,align,color,maxWidth,role} of labels) {
        const estimated=Array.from(text).reduce((n,c)=>n+(c.charCodeAt(0)>255?1.02:.59),0)*size*pt;
        const fit=maxWidth && estimated>maxWidth ? ' textLength="'+fmt(maxWidth)+'" lengthAdjust="spacingAndGlyphs"' : '';
        lines.push(`<text xml:space="preserve" transform="translate(${at.map(fmt).join(' ')}) rotate(${vertical?-90:0})" text-anchor="${align==='right'?'end':align?'start':'middle'}" dy="0.35em" font-family="Microsoft YaHei,Arial,sans-serif" font-weight="${role==='header'?700:500}" font-size="${size*pt}" stroke="none" fill="${color||pen.color}"${fit}>${escape(text)}</text>`);
      }
      return `<g id="LAYER_${type.toUpperCase()}" stroke="${pen.color}" stroke-width="${pen.width * pt}"${dash}>\n${lines.join('\n')}\n</g>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="${fmt(-margin)} ${fmt(-topMargin)} ${width} ${height}" fill="none" overflow="visible">
<title>${escape(name)} ${sizes}</title>
<metadata>DESIGN_TEMPLATE · REQUIRES_MANUFACTURER_REVIEW</metadata>
${groups.join('\n')}
<g id="LAYER_ARTWORK"/>
</svg>`;
  }
  Object.assign(B, { pens, bleeds, checkOutput, dimensions, sheetInfo, drawing, drawingSVG, exportName });
})(globalThis.Box31);
