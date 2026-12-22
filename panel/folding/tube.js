(function (B) {
  'use strict';
  const { Q, mul, add, ease, flat, hinge, spanFrame } = B.folding;
  function foldTube(m, t, parts, put) {
    const { p, w, h } = m;
    // Work in original sheet coordinates, even on dies with a left-hand seam.
    const {xs:axis,flip,ends}=m.tube, dir=flip?-1:1;
    const x=axis.map(v=>flip?w-v:v), D=axis[3]-axis[2];
    const gauge=Math.min(2,p[m.stock?.key || B.stockOf(p).key],D*.05);
    const roll=ease(t,.12,.5);
    const right=hinge(flat,'u',x[2],-dir*Q*roll);
    const back=hinge(right,'u',x[3],-dir*Q*ease(t,.08,.43));
    const width=axis[4]-axis[3];
    const relief=Math.max(0,width-(axis[2]-axis[1])+Math.min(.22,.35*gauge))*roll;
    const seam=axis[2]-axis[1]-width+relief;
    const rear=spanFrame(back,x[3],mul(back.u,1-relief/width));
    const tab=hinge({...back,o:add(back.o,back.u,-dir*relief)},'u',x[4],-dir*Q*ease(t,0,.24));
    const walls=[hinge(flat,'u',x[1],dir*Q*ease(t,.27,.5)),flat,right,rear,tab];
    for (const [i,wall] of walls.entries()) {
      const l=Math.min(x[i],x[i+1]), r=Math.max(x[i],x[i+1]);
      const strip=(f,a,b,name)=>put(f,l,Math.min(a,b),r,Math.max(a,b),name);
      strip(wall,ends[0].roots[i]??0,ends[1].roots[i]??h,['侧壁','正面','侧壁','背面','粘口'][i]);
      for (const {sign,roots,lid,tongue} of ends) {
        const root=roots[i], limit=sign<0?0:h;
        if (root===undefined) continue;
        const bend=(f,y,angle)=>hinge(f,'v',y,-sign*angle);
        if (i!==lid) {
          const first=i===0;
          const turn=ease(t,first ? .5 : .582,first ? .582 : .665);
          const wing=bend(wall,root,(Q+(first ? .055 : .012))*turn);
          const pivot=lid===1?x[first?1:2]:first?x[0]+dir*D*.27:x[3];
          // Seat the dust flap clear of the channel for the lid tongue.
          const channel=Math.max(0,D-Math.abs(tongue-roots[lid]))+.5*gauge+.7;
          const takeUp=channel/(lid===3 && first ? .73 : 1);
          strip(spanFrame(wing,pivot,mul(wing.u,1-turn*Math.min(.13,takeUp/D))),root,limit,'侧翼');
          continue;
        }
        const close=ease(t,.665,1), angle=Q*close, remain=Q-angle;
        const cap=bend(wall,root,angle);
        strip(cap,root,tongue,sign<0?'顶盖':'底盖');
        const lead=ease(t,.49,.745);
        const raw=bend(cap,tongue,(Q+remain/2)*lead);
        const tongueFrame=spanFrame(raw,(l+r)/2,mul(raw.u,1-(seam+.12)*2*lead/(r-l)));
        const travel=2*Math.abs(tongue-root)*Math.sin(remain/2);
        const at=tongue+sign*Math.min(Math.abs(limit-tongue),travel);
        if (lead<1 || Math.abs(at-limit)<1e-5) strip(tongueFrame,tongue,limit,'盖舌');
        else {
          const boundary=[l,Math.min(tongue,limit),r-l,Math.abs(tongue-limit)];
          const upper=strip(tongueFrame,tongue,at,'盖舌');
          const lower=strip(bend(tongueFrame,at,remain/2),at,limit,'盖舌');
          if (upper) upper.boundary=boundary;
          if (lower) lower.boundary=boundary;
        }
      }
    }
    return parts;
  }
  Object.assign(B.folding, { foldTube });
})(globalThis.Box31);
