// Recover material boundaries from the cut graph, not from the artwork or the crease color.
(function (B) {
  'use strict';
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function outline(m) {
    let paths = m.list.filter((it) => it.type === 'cut');
    // Some imported reference sheets repeat an internal score as a straight
    // cut. Keep both records for export. Their shared boundary is not a hole.
    if (m.plate && / (603672|603653|615311|615305)$/.test(m.title)) {
      const scores=m.list.filter(p=>p.type==='crease');
      paths=paths.filter(p=>!scores.some(q=>[0,1].some(j=>
        q.ps.every((v,k)=>distance(v[0],p.ps[k^j][0])<.001))));
    }
    const knots = paths.flatMap((it) => [it.ps[0][0], it.ps[it.ps.length - 1][0]]);
    const mesh = new Map(),
      key = (a) => a.map((n) => Math.round(n * 1000)).join(':');
    function node(a) {
      const k = key(a);
      if (!mesh.has(k)) mesh.set(k, { a, edges: [] });
      return mesh.get(k);
    }
    function edge(a, b) {
      const x = node(a),
        y = node(b);
      if (x === y || x.edges.some((e) => e.to === y)) return;
      const f = { to: y },
        r = { to: x };
      f.rev = r;
      r.rev = f;
      x.edges.push(f);
      y.edges.push(r);
    }
    for (const it of paths) {
      const ps = it.ps;
      for (let i = 1; i < ps.length + Number(it.closed); i++) {
        const a = ps[i - 1][0],
          b = ps[i - 1][2],
          c = ps[i % ps.length][1],
          d = ps[i % ps.length][0];
        if (distance(a, d) < 0.0001) continue;
        if (distance(a, b) + distance(c, d) < 0.0001) {
          const len = distance(a, d),
            middle = knots
              .filter((k) => Math.abs(distance(a, k) + distance(d, k) - len) < 1e-7)
              .sort((p, q) => distance(a, p) - distance(a, q));
          let last = a;
          for (const q of middle) {
            edge(last, q);
            last = q;
          }
          edge(last, d);
        } else {
          let last = a;
          const count = Math.max(
            5,
            Math.min(32, Math.ceil(Math.sqrt(distance(a, b) + distance(b, c) + distance(c, d)) * 3)),
          );
          for (let j = 1; j <= count; j++) {
            const t = j / count,
              u = 1 - t,
              q = a.map(
                (v, k) => v * u * u * u + 3 * b[k] * t * u * u + 3 * c[k] * u * t * t + d[k] * t * t * t,
              );
            // A perforation can end on the rounded edge rather than at a Bezier node.
            if (m.p.slian === 4 && m.p.zdhxin === 2) {
              const n = distance(last, q);
              for (const k of knots) {
                if (distance(k, last) < 0.0001 || distance(k, q) < 0.0001) continue;
                if (distance(k, last) + distance(k, q) - n < 0.02) {
                  edge(last, k);
                  last = k;
                  break;
                }
              }
            }
            edge(last, q);
            last = q;
          }
        }
      }
    }
    // Close only tiny manufacturing gaps. Slits traversed in both directions have zero area.
    const tips = [...mesh.values()].filter((v) => v.edges.length === 1);
    for (const v of tips) {
      if (v.edges.length !== 1) continue;
      let best = null,
        dist = 0.8;
      for (const u of tips)
        if (u !== v && u.edges.length === 1 && distance(u.a, v.a) < dist) {
          dist = distance(u.a, v.a);
          best = u;
        }
      if (best) edge(v.a, best.a);
    }
    for (const v of mesh.values()) {
      const angle = (e) => Math.atan2(e.to.a[1] - v.a[1], e.to.a[0] - v.a[0]);
      v.edges.sort((a, b) => angle(a) - angle(b));
    }
    const rings = [];
    for (const v of mesh.values())
      for (const start of v.edges) {
        if (start.done) continue;
        let e = start,
          area = 0,
          ring = [];
        do {
          e.done = true;
          const a = e.rev.to.a,
            b = e.to.a,
            es = e.to.edges;
          ring.push(a);
          area += a[0] * b[1] - a[1] * b[0];
          e = es[(es.indexOf(e.rev) + 1) % es.length];
        } while (!e.done);
        if (area > 0.08) rings.push({ area: area / 2, ring });
      }
    rings.sort((a, b) => b.area - a.area);
    const ratio = rings.length ? rings[0].area / (m.w * m.h) : 0;
    if (m.plate) {
      // Multiple blanks share one artboard. Only exterior rings receive bleed.
      const outer=[],holes=[];
      for (const {ring} of rings) {
        if (outer.some(poly=>inside(ring[0],edges(poly)))) holes.push(ring);
        else outer.push(ring);
      }
      // The handle cut on this flap straddles the curved edge. Splice its
      // inside arc into the outline so even-odd clipping cannot add waste.
      if(m.title==='封口翻盖手提袋' && outer.length===1){
        for(let i=holes.length-1;i>=0;i--){
          const outline=outer[0],hole=holes[i],hits=[];
          for(const [a,[p,q]] of edges(outline).entries())
            for(const [b,[u,v]] of edges(hole).entries()){
              const t=intersection(p,q,u,v);
              if(t!==null)hits.push({a,b,at:p.map((x,k)=>x+(q[k]-x)*t)});
            }
          if(hits.length!==2)continue;
          const [first,last]=hits, arc=[];
          for(let j=first.b;j!==last.b;j=(j+hole.length-1)%hole.length)arc.push(hole[j]);
          if(!arc.length||!inside(arc[0],edges(outline)))continue;
          outer[0]=[...outline.slice(0,first.a+1),first.at,...arc,last.at,...outline.slice(last.a+1)];
          holes.splice(i,1);
        }
      }
      return {ratio, rings:outer.concat(holes), blanks:outer.length};
    }
    return { ratio, rings: rings.map((r) => r.ring) };
  }
  // The imported cubics stay untouched in the print and texture paths.
  // Flatten only for containment, shadow silhouettes and score intersections.
  function flattenWindow(ps) {
    const out = [];
    const mid = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
    function visit(a,b,c,d,depth) {
      const dx=d[0]-a[0], dy=d[1]-a[1], span=Math.hypot(dx,dy);
      const deviation = p => Math.abs(dx*(p[1]-a[1])-dy*(p[0]-a[0]));
      const extra = distance(a,b)+distance(b,c)+distance(c,d)-span;
      if (depth>=13 || (extra<0.015 && Math.max(deviation(b),deviation(c))<=0.01*span)) {
        if (!out.length || distance(out[out.length-1],a)>1e-6) out.push(a);
        if (out.length>12000) throw Error('开窗过于复杂，请在 AI 中简化路径。');
        return;
      }
      const ab=mid(a,b), bc=mid(b,c), cd=mid(c,d), l=mid(ab,bc), r=mid(bc,cd), q=mid(l,r);
      visit(a,ab,l,q,depth+1);
      visit(q,r,cd,d,depth+1);
    }
    for (let i=0;i<ps.length;i++) {
      const [a,,b]=ps[i], [d,c]=ps[(i+1)%ps.length];
      visit(a,b,c,d,0);
    }
    if (out.length>1 && distance(out[0],out[out.length-1])<1e-6) out.pop();
    if (out.length<3) throw Error('开窗缺少有效面积。');
    return out;
  }
  const edges = ring => ring.map((a,i)=>[a,ring[(i+1)%ring.length]]);
  function inside([x,y],segments) {
    let odd=false;
    for (const [[a,b],[c,d]] of segments)
      if ((b>y)!==(d>y) && x<a+(y-b)*(c-a)/(d-b)) odd=!odd;
    return odd;
  }
  function intersection([x,y],[u,v],[a,b],[c,d]) {
    const dx=u-x, dy=v-y, ex=c-a, ey=d-b, det=dx*ey-dy*ex;
    if (Math.abs(det)<1e-10) return null;
    const t=((a-x)*ey-(b-y)*ex)/det, s=((a-x)*dy-(b-y)*dx)/det;
    return t>=-1e-8 && t<=1+1e-8 && s>=-1e-8 && s<=1+1e-8 ? Math.max(0,Math.min(1,t)) : null;
  }
  function scoreOutside(it,segments) {
    if (it.type!=='crease') return [it];
    const pieces=[];
    let changed=false;
    for (let i=1;i<it.ps.length;i++) {
      const [a,,ctrl]=it.ps[i-1], [b,into]=it.ps[i];
      const cuts=[0,1], at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      for (const [c,d] of segments) {
        const t=intersection(a,b,c,d);
        if (t!==null) cuts.push(t);
      }
      cuts.sort((a,b)=>a-b);
      const point=q=>[q,q,q];
      const curved=distance(ctrl,a)+distance(into,b)>1e-6;
      if (curved && (cuts.length>2 || inside(at(.5),segments)))
        throw Error('当前开窗跨过弧形压痕，请调整轮廓。');
      if (curved) {
        pieces.push({...it,ps:[it.ps[i-1],it.ps[i]]});
        continue;
      }
      for (let j=1;j<cuts.length;j++) {
        const lo=cuts[j-1], hi=cuts[j];
        if (hi-lo<1e-8) continue;
        if (inside(at((lo+hi)/2),segments)) changed=true;
        else pieces.push({...it,ps:[point(at(lo)),point(at(hi))]});
      }
    }
    return changed ? pieces : [it];
  }
  B.applyWindow = (m, paths) => {
    if (!Array.isArray(paths) || !paths.length || paths.length>128)
      throw Error('请在开窗图层放入 1–128 条闭合轮廓。');
    const paper=outline(m), boundary=paper.rings.flatMap(edges);
    if (paper.ratio<=.1) throw Error('请先闭合刀模。');
    let points=0;
    const cuts=paths.map(ps=>{
      if (!Array.isArray(ps) || ps.length<2 || (points+=ps.length)>4096 ||
          !ps.every(q=>Array.isArray(q) && q.length===3 && q.every(v=>Array.isArray(v) &&
            v.length===2 && v.every(n=>Number.isFinite(n) && Math.abs(n)<20000))))
        throw Error('开窗路径无效或超过 4096 个锚点，请简化路径。');
      return {type:'cut',closed:true,tag:'window',ps};
    });
    const rings=paths.map(flattenWindow), segments=rings.flatMap(edges);
    if (segments.length>16000) throw Error('开窗轮廓过密，请简化路径。');
    for (const ring of rings) {
      if (!inside(ring[0],boundary)) throw Error('开窗需要完全位于刀模材料内。');
      for (const [a,b] of edges(ring))
        for (const [c,d] of boundary) if (intersection(a,b,c,d)!==null)
          throw Error('开窗与外轮廓或原有孔位相交，请调整后重试。');
    }
    if (paper.rings.some(ring=>inside(ring[0],segments)))
      throw Error('开窗覆盖了原有孔位或整张刀模。');
    m.list=m.list.flatMap(it=>scoreOutside(it,segments)).concat(cuts);
    m.windowCuts=cuts;
    m.windowCut=cuts[0];
    m.outline={...paper,paperRings:paper.rings,rings:paper.rings.concat(rings)};
    return m;
  };
  B.outline = m => m.windowCuts ? m.outline : outline(m);
})(globalThis.Box31);
