// Rigid panel graph for optional local preview tracks. The graph contains only
// numbers. World poses are rebuilt from the original UVs at every playhead time.
(function(B) {
  'use strict';
  const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]), sub=(a,b)=>add(a,b,-1);
  const mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],zero=[0,0,0];
  const at=(f,[x,y,z=0])=>add(add(add(f.o,f.u,x),f.v,y),f.n,z);
  const axis=(f,x,y)=>unit(add(mul(f.u,x),f.v,y));
  function rotate(a,n,k) {
    const c=Math.cos(k);
    return add(add(mul(a,c),cross(n,a),Math.sin(k)),n,(1-c)*dot(n,a));
  }
  function turn(f,pivot,n,k) {
    if(!k || Math.hypot(...n)<.5) return f;
    const r=v=>rotate(v,n,k);
    return {o:add(pivot,r(sub(f.o,pivot))),u:r(f.u),v:r(f.v),n:r(f.n)};
  }
  const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a||1)));
  function sample(keys,t,j=1) {
    if(!keys.length) return 0;
    let a=keys[0];
    if(t<=a[0])return a[j];
    for(let i=1;i<keys.length;i++){
      const b=keys[i];
      if(t<=b[0]) return a[j]+ramp(t,a[0],b[0])*(b[j]-a[j]);
      a=b;
    }
    return a[j];
  }
  // Reject corrupt local data per die. A cycle would otherwise overflow
  // the pose recursion and a missing parent could strand an entire flap.
  B.validRig=rig=>{
    if (!Array.isArray(rig)) return false;
    const [steps,groups,panels,spacing=.28]=rig;
    if (!Number.isFinite(spacing)||spacing<=0||spacing>1) return false;
    const row=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
    const rows=(a,n)=>Array.isArray(a)&&a.every(q=>row(q,n));
    if (!Number.isInteger(steps)||steps<1||!Array.isArray(groups)||
        !groups.every(g=>row(g,7)||row(g,10))||!Array.isArray(panels)||!panels.length) return false;
    const done=new Set();
    for(let i=0;i<panels.length;i++) {
      const chain=new Set();
      let j=i;
      while(j!==-1&&!done.has(j)){
        if (chain.has(j)||!Number.isInteger(j)||!Array.isArray(panels[j])) return false;
        chain.add(j);
        const [g,parent,h,angles,uv,moves,track=[],slot,shoulders]=panels[j];
        if(shoulders && (!row(shoulders,4)||!row(h,4)))return false;
        if(slot && (!row(slot,5)||!Number.isInteger(slot[0])||!panels[slot[0]]||!row(h,4)))return false;
        if(!Number.isInteger(g)||g<0||g>=Math.max(1,groups.length)||!(row(h,0)||row(h,4))||
          !rows(angles,2)||!Array.isArray(uv)||!uv.length||!uv.every(poly=>rows(poly,2)&&poly.length>=3)||!rows(moves,7)||!rows(track,11)) return false;
        j=parent;
      }
      chain.forEach(k=>done.add(k));
    }
    return panels.some(p=>p[4].length) && groups.every((_,i)=>panels.some(p=>p[0]===i&&p[4].length));
  };
  B.bindRig=(m,sheet)=>{
    const [steps,groups,panels,spacing=.28]=m.plate.rig;
    const sx=m.w/sheet.w,sy=m.h/sheet.h,s=Math.min(sx,sy);
    const xy=([x,y])=>[x*sx,y*sy];
    m.rig={steps,groups,s,sx,sy,panels:panels.map(([g,parent,hinge,track,uv,moves,rigid,slot,shoulders])=>{
      const fragments=uv.map(poly=>poly.map(xy));
      const poly=fragments.flat(), xs=poly.map(v=>v[0]), ys=poly.map(v=>v[1]);
      const l=Math.min(...xs),r=Math.max(...xs),a=Math.min(...ys),b=Math.max(...ys);
      return {g,parent,hinge:hinge.length?[...xy(hinge),...xy(hinge.slice(2))]:[],track,
        rect:[l,a,r-l,b-a],fragments,moves,rigid,slot,shoulders};
    })};
    // Orient each blank about its own centre before moving the blanks
    // together. Keep their assembly-space heights ordered while crossing.
    const rank=groups.map((_,i)=>i).sort((a,b)=>groups[b][2]-groups[a][2]);
    m.rig.starts=groups.map((g,i)=>{
      const rects=m.rig.panels.filter(p=>p.g===i&&p.fragments.length).map(p=>p.rect);
      const mid=[0,1].map(j=>(Math.min(...rects.map(r=>r[j]))+Math.max(...rects.map(r=>r[j]+r[j+2])))/2);
      return {mid,lift:(rank.indexOf(i)-(groups.length-1)/2)*m.h*spacing};
    });
    m.rig.setup=groups.length ? Math.min(.25,1/(steps+1)) : 0;
    m.flatPlate=false;
  };
  B.rigPieces=(m,t)=>{
    const {groups,s,sx,sy,panels,starts,steps}=m.rig, out=[], rest={o:zero,u:X,v:Y,n:Z};
    const frames=[];
    // Use the original flat layout as the start. Move each component about
    // its own datum into the common assembly coordinate system.
    const setup=m.rig.setup;
    const smooth=(a,b)=>{const q=ramp(t,a*setup,b*setup);return q*q*(3-2*q);};
    const bases=groups.map(([ox,px,py,pz,rx,ry,rz,...anchor],i)=>{
      const {mid,lift}=starts[i], k=smooth(0,.46);
      const angles=[rx,ry,rz];
      const basis=v=>{
        let w=v;
        for(let i=2;i>=0;i--) w=rotate(w,[X,Y,Z][i],angles[i]);
        return [w[0],-w[1],w[2]];
      };
      const u=basis(X),v=basis(Y),n=cross(u,v);
      const cos=Math.min(1,Math.max(-1,(u[0]+v[1]+n[2]-1)/2));
      let ax=unit([v[2]-n[1],n[0]-u[2],u[1]-v[0]]);
      if(cos<-.999999) ax=unit([add(X,u),add(Y,v),add(Z,n)].sort((a,b)=>dot(b,b)-dot(a,a))[0]);
      const base={...turn(rest,zero,ax,k*Math.acos(cos))};
      const pivot=[ox*sx,0,0],target=[m.w/2+px*sx,m.h/2-py*sy,pz*s];
      const dest=add(add(target,u,mid[0]-pivot[0]),v,mid[1]);
      const origin=[mid[0],mid[1],0], center=add(origin,sub(dest,origin),smooth(.46,.82));
      center[1]+=lift*(smooth(0,.46)-smooth(.82,1));
      base.o=sub(center,at(base,mid));
      if (anchor.length) {
        const delta=[(anchor[0]-px)*sx,(py-anchor[1])*sy,(anchor[2]-pz)*s];
        base.anchor=at(base,[pivot[0]+dot(delta,u),dot(delta,v),dot(delta,n)]);
      }
      return base;
    });
    t=ramp(t,setup,1);
    function pose(i) {
      if(frames[i])return frames[i];
      const {g,parent,hinge:h,track,moves,rigid}=panels[i];
      let f=parent<0?(bases[g]||rest):pose(parent);
      if(h.length) f=turn(f,at(f,h.slice(0,2)),axis(f,h[2],h[3]),sample(track,t));
      if(rigid?.length) {
        const [x,y,z,a,b,c,k,dx,dy,dz]=Array.from({length:10},(_,j)=>sample(rigid,t,j+1));
        f=turn(f,[x*sx,y*sy,z*s],unit([a,b,c]),k);
        f={...f,o:add(f.o,[dx*sx,dy*sy,dz*s])};
      }
      for(const [a,b,amount,x,y,z,spin] of moves) {
        const value=amount*ramp(t,a,b);
        const ray=add(add(mul(f.u,x),f.v,y),f.n,-z);
        if(spin) {
          const [l,top,w,h]=panels[i].rect;
          f=turn(f,bases[g]?.anchor || at(f,[l+w/2,top+h/2]),unit(ray),-value);
        } else f={...f,o:add(f.o,ray,value*s)};
      }
      frames[i]=f;
      return f;
    }
    panels.forEach((panel,i)=>{
      const f=pose(i);
      let vertex=pt=>at(f,pt);
      if(panel.shoulders){
        const [x,width,enter,exit]=panel.shoulders;
        const pressure=ramp(t,enter,enter+.004)*(1-ramp(t,exit,1));
        if(pressure>0)vertex=pt=>{
          const dx=pt[0]-x*sx,extent=(width/2-.2)*sx;
          const delta=Math.sign(dx)*Math.max(0,Math.abs(dx)-extent);
          return at(f,[pt[0]-delta*pressure,pt[1]]);
        };
      }
      if (panel.slot && t>5/6) {
        const [receiver,x,y,width,opening]=panel.slot,wall=pose(receiver);
        const lip=at(wall,[x*sx,y*sy]);
        // The tip slides on the inside of the receiver. Flex the shoulders
        // only near the slit, keeping the full root fixed to its score.
        vertex=pt=>{
          let q=at(f,pt);
          const delta=sub(q,lip),across=dot(delta,wall.u),along=dot(delta,wall.v);
          const reach=ramp(pt[1]-panel.hinge[1],0,.25*s);
          const depth=dot(delta,wall.n);
          const excess=Math.max(0,depth+opening*.25*s);
          if (excess>0) q=add(q,wall.n,-excess*reach);
          const squeeze=Math.max(0,Math.abs(across)-(width/2-.65)*sx);
          const near=1-ramp(Math.abs(along),.65*s,4*s);
          return add(q,wall.u,-Math.sign(across)*squeeze*near*reach);
        };
      }
      for(const uv of panel.fragments) out.push({...f,uv,poly:uv.map(vertex),
        rect:panel.rect,boundary:[0,0,m.w,m.h],rigFace:i,name:'折片 '+(i+1)});
    });
    return out;
  };
})(globalThis.Box31);
