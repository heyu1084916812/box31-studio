// Curved sheets keep explicit sheet UVs in mm. The vessel and rolled rim are
// preview-only surfaces, with no entries in the cutting/printing lists.
(function (B) {
  'use strict';
  const pi = Math.PI,
    { sin, cos } = Math;
  const unit = (a) => a.map((x) => x / Math.hypot(...a));
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  function tile(m, poly, uv, name, solid) {
    const o = poly[0],
      delta = (p) => p.map((x, i) => x - o[i]);
    const u = unit(delta(poly[1])),
      n = unit(cross(u, delta(poly[3])));
    return { o, u, v: cross(n, u), n, poly, uv, name, solid, rect: [-1, -1, m.w + 2, m.h + 2] };
  }
  function grid(size, a, b, count) {
    const xs = [0, size];
    for (let i = 0; i <= count; i++) xs.push(a + ((b - a) * (1 - cos((pi * i) / count))) / 2);
    return xs.sort((x, y) => x - y).filter((x, i, arr) => !i || x - arr[i - 1] > 1e-6);
  }
  // The gusset halves stay 25 mm long. As the package fills, their
  // horizontal inset decreases and the distance between the webs increases.
  B.formFilm=(m,t,ease)=>{
    const faces=[],model=m.flex,flat=model==='flat',doy=model==='doy';
    const separate=flat||doy,quad=model==='quad';
    const scale=m.h/200,wrap=ease(t,0,.54),join=ease(t,.54,.72);
    const fill=ease(t,.72,1)*m.p.fillLevel/100;
    const start=separate?0:quad?50:model==='edge'?70:135;
    const cx=start+75, fin=quad?0:10, half=pi/2;
    function sheet(name,l,a,r,b,nx,ny,place){
      const rows=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
        const x=l+(r-l)*i/nx,y=a+(b-a)*j/ny;
        const pt=place(x,y);
        return {uv:[x*scale,y*scale],pt:pt.map(q=>q*scale)};
      }));
      const diff=(a,b)=>a.pt.map((v,k)=>v-b.pt[k]);
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const u=diff(rows[j][Math.min(i+1,nx)],rows[j][Math.max(0,i-1)]);
        const v=diff(rows[Math.min(j+1,ny)][i],rows[Math.max(0,j-1)][i]);
        rows[j][i].n=unit(cross(u,v));
      }
      for(let j=1;j<=ny;j++)for(let i=1;i<=nx;i++){
        const q=[rows[j-1][i-1],rows[j-1][i],rows[j][i],rows[j][i-1]];
        const face=tile(m,q.map(p=>p.pt),q.map(p=>p.uv),name);
        face.normals=q.map(p=>p.n);
        faces.push(face);
      }
    }
    function depth(y){
      const neck=ease(y,10,60)*(separate?1:1-ease(y,144,187));
      return 1.2+(flat?23.7*ease(y,110,200):0)+
        (flat?1-ease(y,110,200):1)*neck*fill*22;
    }
    function crown(x,y){
      const u=(x-start)/150,s=sin(pi*u);
      const z=sin(pi*y/200);
      return fill*s*z*(6+1.1*cos(27*u+9*z)*sin(31*z-5*u)*(1-s*z));
    }
    const halfD=y=>25+(depth(y)-25)*join;
    const webDepth=(x,y)=>{
      if(!doy)return halfD(y);
      const side=ease(Math.min(x,150-x),5,42),foot=ease(y,139,200);
      const dist=depth(y)*(1-foot)+(1.2+21*fill)*foot;
      return 25+join*(.15+side*dist-25);
    };
    const front=(x,y)=>[x,y,webDepth(x,y)*wrap+crown(x,y)];
    sheet('正膜',start,0,start+150,200,20,24,front);
    if(separate){
      const back=flat?160:320,base=flat?320:160;
      const slide=ease(t,.29,.59),rot=pi*ease(t,0,.29);
      const lift=100*ease(t,0,.17)*(1-ease(t,.58,.72));
      sheet('背膜',back,0,back+150,200,20,24,(x,y)=>{
        const u=x-back-75;
        return [back*(1-slide)+75+u*cos(rot),y,-u*sin(rot)-lift-webDepth(75-u,y)*wrap-crown(75-u,y)];
      });
      const seat=ease(t,.45,.72),turn=half*ease(t,.12,.42);
      const drop=80*ease(t,0,.12)*(1-seat);
      sheet('底膜',base,150,base+150,200,20,8,(x,y)=>{
        const z=webDepth(x-base,200),v=(y-175)/25;
        const tuck=Math.sqrt(Math.max(0,625-z*z))*(1-Math.abs(v))*join;
        return [x-base*seat,175+drop+25*seat+25*v*cos(turn)-tuck,-z*v*sin(turn)];
      });
      if(flat)for(const dir of [-1,1]){
        const l=dir<0?480:540;
        const swing=half*ease(t,.1,.34);
        const parked=dir<0?-36:186;
        const move=ease(t,.34,.6),close=ease(t,.67,.72);
        sheet('侧褶',l,0,l+50,200,6,24,(x,y)=>{
          const u=x-l-25,z=halfD(y);
          const pinch=Math.sqrt(Math.max(0,625-z*z))*(1-Math.abs(u)/25);
          const transit=dir<0?62*ease(t,0,.22)*(1-ease(t,.6,.67)):0;
          return [l+25+(parked-l-25)*move+u*cos(swing)-dir*(36*close+pinch),
            y,transit-dir*u*z*sin(swing)/25];
        });
      }
    }else for(const dir of [-1,1]){
      const edge=cx+dir*75, slope=half*wrap;
      const width=dir<0?edge-50-fin:m.w/scale-edge-50-fin;
      function map(x,y){
        const d=dir*(x-edge),z=halfD(y);
        const inset=Math.sqrt(Math.max(0,625-z*z));
        const leg=Math.min(50,d);
        const rear=Math.min(width,Math.max(0,d-50)),flange=Math.max(0,d-50-width);
        const tail=2*slope-(half+.012)*ease(t,.21,.48);
        const u=leg*cos(slope)-inset*(1-Math.abs(leg-25)/25)+rear*cos(2*slope)+flange*cos(tail);
        const mark=edge-dir*rear;
        return [edge+dir*u,y,z*wrap-leg*z/25*sin(slope)-rear*sin(2*slope)-flange*sin(tail)-crown(mark,y)];
      }
      const sections=[0,25,50,50+width,50+width+fin];
      for(let i=0;i<4;i++){
        const a=edge+dir*sections[i],b=edge+dir*sections[i+1];
        if(Math.abs(a-b)<.01)continue;
        sheet(['侧褶','侧褶','背膜','背封边'][i],Math.min(a,b),0,Math.max(a,b),200,
          Math.max(1,Math.ceil(Math.abs(a-b)/8)),24,map);
      }
    }
    return faces;
  };
  // Revolve independent print strips by arc length. Use the supplied cap
  // outline, including the notch of the heart, without inventing a base.
  B.rollBands=(m,t,ease)=>{
    const faces=[],rings=(m.outline||B.outline(m)).rings;
    const [cap,collar,body]=rings.slice().sort((a,b)=>Math.min(...a.map(q=>q[1]))-Math.min(...b.map(q=>q[1])));
    const bbox=r=>[0,1].map(k=>r.map(q=>q[k])).flatMap(v=>[Math.min(...v),Math.max(...v)]);
    const [l,r,y,b]=bbox(cap),[,,a,z]=bbox(body),[,,c,d]=bbox(collar);
    const mid=(l+r)/2,cy=(y+b)/2,R=m.w/(2*pi);
    const roll=ease(t,.05,.68),seat=ease(t,.69,1),turn=ease(t,0,.42)*pi/2;
    const heart=m.bandForm==='heart',loose=m.bandForm==='loose',gap=loose?R*.32:0;
    const top=a+seat*(d-c-(a-c)),lidY=cy+(c-cy-gap)*ease(t,.42,.96);
    const angleTrack=[];
    if(heart){
      // Start at the tip, going towards the right-hand lobe. Map the
      // perimeter to original strip UVs with a continuous tangent angle.
      const start=cap.findIndex(p=>p[1]===b);
      let dist=0;
      for(let i=0;i<=cap.length;i++){
        const [x,h]=cap[(start-i+cap.length)%cap.length];
        const prev=angleTrack.at(-1);
        if(prev)dist+=Math.hypot(x-prev[0],h-prev[1]);
        angleTrack.push([x,h,dist]);
      }
      for(const q of angleTrack)q[2]/=dist;
    }
    for(const ring of [body,collar]){
      const [x0,x1,y0,y1]=bbox(ring),lid=ring===collar;
      const count=heart?angleTrack.length-1:96;
      const path=[];
      for(let j=0;j<=count;j++){
        const u=heart?angleTrack[j][2]:j/count;
        const x=x0+(x1-x0)*u,alpha=(u-.5)*2*pi*roll;
        const radius=R+(lid?.32:0)*roll;
        let X=roll?mid+radius*sin(alpha)/roll:x,Z=roll?radius*((cos(alpha)-1)/roll+roll):0;
        if(heart){
          const shape=ease(t,.52,.68);
          X+=(angleTrack[j][0]-X)*shape;
          Z+=(angleTrack[j][1]-cy-Z)*shape;
        }
        path.push([X,Z,x]);
      }
      for(let j=1;j<=count;j++){
        const row=[[j-1,y0],[j,y0],[j,y1],[j-1,y1]];
        faces.push(tile(m,row.map(([k,h])=>[path[k][0],h+(lid?0:top-a),path[k][1]]),
          row.map(([k,h])=>[path[k][2],h]),lid?'盖围条':'盒身围条'));
      }
    }
    const v=[0,cos(turn),sin(turn)];
    const origin=[0,lidY-cy*v[1],-cy*v[2]];
    const point=([x,h])=>[x,origin[1]+h*v[1],origin[2]+h*v[2]];
    // A fan from the inside of the heart avoids filling its concave notch.
    for(let i=0;i<cap.length;i++){
      const uv=[[mid,cy],cap[i],cap[(i+1)%cap.length]];
      faces.push({u:[1,0,0],v,o:origin,n:[0,-v[2],v[1]],uv,poly:uv.map(point),rect:[l,y,r-l,b-y],name:'盖面'});
    }
    return faces;
  };
  B.formPillow=(m,t,ease)=>{
    // Use the actual cubic scores. Bend each wing about its curved inner
    // boundary, sharing both the bow and the hinge along the centre seam.
    const out=[],spine=m.w/2,cy=m.h/2;
    const scores=m.list.filter(it=>it.type==='crease').slice(0,8);
    const angle=ease(t,.05,.64)*.94,close=-ease(t,.5,1)*2.1;
    const point=(ps,u)=>{
      const [[a,,b],[d,c]]=ps,v=1-u;
      return a.map((x,i)=>v*v*v*x+3*v*v*u*b[i]+3*v*u*u*c[i]+u*u*u*d[i]);
    };
    for(const [i,score] of scores.entries()){
      const j=i%4,right=i>=4;
      const cut=m.list.find(it=>it.type==='cut'&&it.ps.every((p,k)=>
        Math.hypot(...p[0].map((v,d)=>v-score.ps[k][0][d]))<.01));
      const center=[spine+(right?1:-1)*Math.abs(cy-scores[0].ps[0][0][1]),cy];
      const rotate=([x,y,z])=>right?[spine+(x-spine)*cos(close)-z*sin(close),y,
        (x-spine)*sin(close)+z*cos(close)]:[x,y,z];
      const midEdge=(!right&&j===1)||(right&&j===3);
      function pair(u){
        const a=point(score.ps,u),b=cut?point(cut.ps,u):[spine,a[1]];
        const dist=Math.hypot(a[0]-b[0],a[1]-b[1]);
        const bend=midEdge?close/2:angle;
        const inner=midEdge?[spine+(right?1:-1)*dist*cos(bend),a[1],(right?1:-1)*dist*sin(bend)]:rotate([...a,0]);
        const outer=midEdge?[...b,0]:rotate([a[0]+(b[0]-a[0])*cos(bend),a[1]+(b[1]-a[1])*cos(bend),-dist*sin(bend)]);
        return [{uv:a,pt:inner},{uv:b,pt:outer}];
      }
      let [a,b]=pair(0);
      for(let k=1;k<=32;k++){
        const [c,d]=pair(k/32);
        const triangle=q=>{
          const poly=q.map(p=>p.pt),uv=q.map(p=>p.uv);
          const delta=p=>p.map((v,i)=>v-poly[0][i]);
          const h=delta(poly[1]),n=cross(h,delta(poly[2]));
          if(Math.hypot(...n)<1e-6)return;
          const u=unit(h);
          out.push({u,v:unit(cross(n,h)),n:unit(n),poly,uv,o:poly[0],rect:[0,0,m.w,m.h],name:'弧压折片'});
        };
        triangle([{uv:center,pt:rotate([...center,0])},a,c]);
        triangle([a,b,d]);triangle([a,d,c]);
        a=c;b=d;
      }
    }
    return out;
  };
  B.puffed = (m, fill) => {
    const { bagW: W, bagH: H, seal, zipper, zipY, zipW, hang, holeY, filmGauge } = m.p;
    const {fin,side} = m.pouch;
    const top = Math.max(seal, zipper ? zipY + zipW : 0, hang ? holeY + (hang === 2 ? 9 : 6) : 0);
    const bottom = H - (m.pouch.joined ? 0 : seal);
    const left = fin ? 0 : seal, right = fin || side ? W : W-seal;
    const width = right-left,
      height = bottom - top;
    const g = m.pouch.gusset;
    const depth = Math.min(width, height) * 0.136 * fill;
    const edges = [];
    const xs = grid(W, left, right, 32),
      ys = grid(H, top, bottom, 34);
    if (fin) xs[xs.length>>1] = W/2;
    const faces = [];
    for (const back of [false, true]) {
      const rows = ys.map((y) =>
        xs.map((x) => {
          const a = Math.min(1, Math.max(0, (x - left) / width));
          const b = Math.min(1, Math.max(0, (y - top) / height));
          const sx = sin(pi * a),
            sy = sin(pi * b);
          // Reserve the header, zipper and welded flanges. The film draws in
          // towards the belly as its area moves out of the plane.
          const tension = Math.pow(sx, 0.46) * Math.pow(sy, 0.49);
          const ripple = 0.042 * (1 - sx * sy) * sin(37 * a + 10 * b) * cos(30 * b - 6 * a);
          const foot = g * fill * 0.76 * Math.pow(sx, 0.55);
          const weight = g ? Math.pow(b, 4) : 0;
          const z = depth * tension * (0.83 + 0.29 * b + ripple) * (1 - weight) + weight * foot;
          const X = x - (((a - 0.5) * depth * depth) / width) * (1.1 + 0.8 * sy);
          const Y = y - (((b - 0.5) * depth * depth) / height) * (1.1 + 0.9 * sx);
          return {
            point: [X+m.xs[0], Y, back ? -z - filmGauge * ((side ? 1-x/W : fin ? 2*Math.min(x,W-x)/W : m.pouch.joined ? 1 - y / H : 1) + (g ? 1 : 0)) : z],
            uv: !back ? [x+m.xs[0], y] : m.pouch.joined ? [x, m.h - y] : [m.w - x, y],
          };
        }),
      );
      edges.push(rows[rows.length - 1]);
      // Estimate continuous vertex normals inside the fill area. Preserve the
      // hard change of slope at the welded perimeter.
      for (let i = 1; i < rows.length - 1; i++)
        for (let j = 1; j < xs.length - 1; j++) {
          const diff = (a, b) => a.point.map((v, k) => v - b.point[k]);
          const dx = diff(rows[i][j + 1], rows[i][j - 1]),
            dy = diff(rows[i + 1][j], rows[i - 1][j]);
          rows[i][j].normal = unit(back ? cross(dy, dx) : cross(dx, dy));
        }
      for (let i = 1; i < rows.length; i++)
        for (let j = 1; j < xs.length; j++) {
          const corners = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]];
          if (back) corners.reverse();
          const face = tile(
            m,
            corners.map((q) => q.point),
            corners.map((q) => fin && back ?
              [(xs[j]<=W/2 ? m.xs[0] : m.xs[1]+W) - (m.w-q.uv[0]), q.uv[1]] : q.uv),
            back ? '背膜' : '正膜',
          );
          if (corners.every((q) => q.normal)) face.normals = corners.map((q) => q.normal);
          faces.push(face);
        }
      // Carry both UV strips out along the curved rear centre line.
      if (fin && back) for (let i=1;i<rows.length;i++) {
        const mid=xs.length>>1;
        for (const dir of [-1,1]) {
          const edge=dir<0 ? fin : m.w-fin;
          const strip=[ [i-1,0],[i-1,fin],[i,fin],[i,0] ];
          if (dir<0) strip.reverse();
          faces.push(tile(m,strip.map(([row,d])=>{
            const [x,y,z]=rows[row][mid].point;
            return [x+dir*filmGauge*d/(2*fin), y,z-d];
          }),strip.map(([row,d])=>[edge+dir*d,ys[row]]),'中封边'));
        }
      }
    }
    if (g) {
      const inner = edges[0].map(({ point: [x, y, z] }, i) => ({
        point: [x, y - Math.sqrt(Math.max(0, g * g - (z + filmGauge / 2) ** 2)), -filmGauge / 2],
        uv: [xs[i], H + g],
      }));
      for (const [a, b] of [
        [edges[0], inner],
        [inner, edges[1]],
      ])
        for (let j = 1; j < xs.length; j++) {
          const q = [a[j - 1], a[j], b[j], b[j - 1]];
          faces.push(
            tile(
              m,
              q.map((v) => v.point),
              q.map((v) => v.uv),
              '展开底褶',
            ),
          );
        }
    }
    return faces;
  };
  B.productPieces = (m, t, ease) => {
    const { w, h, cup, p } = m,
      cx = w / 2,
      cy = h / 2,
      faces = [];
    const [D, , H] = m.dims,
      R = D / 2,
      roll = ease(t, 0, 1),
      count = 96;
    const mid = cup && (cup.outer + cup.inner) / 2;
    const k = cup && 1 - (1 - cup.k) * roll,
      tilt = ((1 - roll) * pi) / 2;
    function at(i, bottom) {
      const x = (i * w) / count,
        y = bottom * h;
      if (!cup) {
        const a = ((x - cx) * roll) / R,
          radius = R / (roll || 1);
        return {
          uv: [x, y],
          point: [
            roll ? cx + radius * sin(a) : x,
            y + roll * (H / 2 - p.fromBase - h / 2),
            radius * (cos(a) - 1) + R * roll,
          ],
        };
      }
      const r = bottom ? cup.inner : cup.outer,
        theta = ((2 * i) / count - 1) * cup.half;
      const a = theta / k,
        radius = r * k + Math.min(0.8, p.zzhd2) * roll * ease(i / count, 0.94, 1);
      const Y = -(r - mid) * Math.sqrt(1 - k * k),
        Z = radius * cos(a) - mid * k;
      return {
        uv: [cx + r * sin(theta), cup.outer - r * cos(theta)],
        point: [
          cx + radius * sin(a),
          cy + Y * cos(tilt) - Z * sin(tilt) + ((cup.outer - cup.inner - h) / 2) * (1 - roll),
          Y * sin(tilt) + Z * cos(tilt) + mid * cup.k * roll,
        ],
      };
    }
    for (let i = 0; i < count; i++) {
      const q = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
      faces.push(
        tile(
          m,
          q.map((v) => v.point),
          q.map((v) => v.uv),
          cup ? '杯身' : '环标',
        ),
      );
    }
    // The label stays tangent to the straight wall as it wraps. Bring the
    // support up inside the curl only after the front has turned.
    const growth = cup ? ease(t, 0.985, 1) : roll * ease(t, 0.48, 0.94);
    if (growth < 0.001) return faces;
    const paper = [0.96, 0.94, 0.88],
      glass = [0.27, 0.46, 0.42],
      edge = [0.16, 0.29, 0.26],
      cap = [0.16, 0.2, 0.19];
    function lathe(profile) {
      for (let j = 1; j < profile.length; j++) {
        const [y1, r1] = profile[j - 1],
          [y2, r2, color] = profile[j];
        const point = (i, y, r) => [
          cx + growth * r * sin((i * pi * 2) / count),
          cy + y,
          growth * r * cos((i * pi * 2) / count),
        ];
        for (let i = 0; i < count; i++) {
          const poly = [point(i, y1, r1), point(i + 1, y1, r1), point(i + 1, y2, r2), point(i, y2, r2)];
          faces.push(tile(m, poly, Array(4).fill([cx, cy]), '容器', color));
        }
      }
    }
    if (cup) {
      lathe([
        [-H / 2 + 1, R - 1],
        [-H / 2 - 0.6, R - 1, paper],
        [-H / 2 - 1, R, paper],
        [-H / 2 - 0.6, R + 1, paper],
        [-H / 2 + 0.7, R + 1, paper],
        [-H / 2 + 1, R, paper],
      ]);
      lathe([
        [H / 2 - 2, p.cupBase / 2],
        [H / 2 - 2, 0, paper],
      ]);
    } else {
      const r = R - Math.min(p.filmGauge + 0.12, R * 0.02),
        shoulder = p.labelStyle ? 0.28 : 0.15;
      const neck = p.labelStyle ? 0.88 : 0.49;
      lathe(
        [
          [-0.5, 0.001],
          [-0.5, neck, cap],
          [-0.48, neck + 0.04, cap],
          [-0.4, neck + 0.04, cap],
          [-0.395, neck + 0.04, edge],
          [-0.385, neck + 0.04, cap],
          [-0.38, neck - 0.04, edge],
          [-(shoulder + 0.084), neck - 0.04, glass],
          [-(shoulder + 0.067), neck, glass],
          [-(shoulder + 0.028), 0.9, glass],
          [-(shoulder + 0.012), 0.98, glass],
          [-shoulder, 1, glass],
          [0.46, 1, glass],
          [0.49, 0.96, edge],
          [0.5, 0.9, glass],
          [0.5, 0, edge],
        ].map(([y, radius, c]) => [y * H, radius * r, c]),
      );
    }
    return faces;
  };
})(globalThis.Box31);
