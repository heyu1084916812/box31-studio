// Local constructions for sheets with no animation track. Only use the
// identified crease layouts, and intersect every panel with actual stock.
module.exports=function construct(B,id,sheet){
  let stageOnly=false;
  const Q=Math.PI/2,groups=[],panels=[];
  const {rings,blanks}=B.outline({...sheet,plate:true,p:{slian:-1}});
  const cuts=sheet.list.filter(i=>i.type==='crease'||i.type==='halfcut').map(i=>i.ps.map(q=>q[0]));
  const parts=rings.slice(0,blanks).map(ring=>{
    const xs=ring.map(q=>q[0]),ys=ring.map(q=>q[1]);
    const x=Math.min(...xs),y=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
    const creases=cuts.filter(p=>p.every(([u,v])=>u>x-1&&u<r+1&&v>y-1&&v<b+1));
    const lines=k=>[...new Set(creases.filter(([a,b])=>Math.abs(a[k]-b[k])<(id==='615313'?1:.5)&&
      Math.abs(a[1-k]-b[1-k])>1).map(([a,b])=>(a[k]+b[k])/2))].sort((u,v)=>u-v);
    const X=lines(0),Y=lines(1);
    return {x,y,r,b,X,Y,w:r-x,h:b-y,ring};
  });
  const rect=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]];
  const add=(points,parent=-1,axis=[],angle=0,start=0,end=1,moves=[])=>{
    const keys=axis.length?[[start,0],[end,angle]]:[];
    return panels.push([Math.max(0,groups.length-1),parent,axis,keys,points,moves])-1;
  };
  function tray(part,rectX,rectY,options={}){
    const {x,y,r,b}=part,[l,u]=rectX,[t,v]=rectY;
    if(!(x<l&&l<u&&u<r&&y<t&&t<v&&v<b))throw Error('Missing tray scores');
    const {lid=false,height=0,travel=0,fold=.68,returnAngle=Q}=options;
    const sign=lid?1:-1;
    groups.push([(l+u)/2,0,height+travel,-sign*(t+v)/2,sign*Q,0,0]);
    const root=add(rect(l,t,u,v),-1,[],0,0,1,travel?[[.71,1,travel,0,0,1,0]]:[]);
    // Use the outer score for each return. Side walls lead end walls.
    for(const k of [0,1])for(const dir of [-1,1]){
      const a=k?(dir<0?t:v):(dir<0?l:u);
      const edge=k?(dir<0?y:b):(dir<0?x:r);
      const out=(k?part.Y:part.X).filter(q=>dir*(q-a)>.1).sort((p,q)=>dir*(p-q));
      const hinge=z=>k?[l,z,1,0]:[z,t,0,1];
      const strip=(p,q)=>{
        const [i,j]=dir<0?[q,p]:[p,q];
        return k?rect(l,i,u,j):rect(i,t,j,v);
      };
      const z=out[0]??edge,d=k?-dir:dir;
      const wall=add(strip(a,z),root,hinge(a),d*Q,.12+k*.2,fold-.19*(1-k));
      if(out.length)add(strip(z,edge),wall,hinge(z),d*returnAngle,fold,1);
      if(!k){
        // Surplus paper belongs to the wing with the longer common edge.
        // Turn the corner stock in on the extension of the end score. This
        // is a preview bend only. Never write it to the original die.
        for(const [v0,v1,at,angle] of [[y,t,t,Q],[v,b,v,-Q]]){
          const near=part.ring.some(([px,py])=>dir*(px-a)>.0001&&
            (at===t?py<t-.0001:py>v+.0001));
          if(near)add(rect(Math.min(a,edge),v0,Math.max(a,edge),v1),wall,[a,at,1,0],angle,0,.28);
        }
      }
    }
  }
  const pairs='615300 603654 615301 615302 615304 615310 603672 603657 603661 603662 603669 603655 603664 603653 603665 603676 603671'.split(' ');
  if(pairs.includes(id)){
    if(parts.length!==2)throw Error('Lid and tray required');
    const [base,lid]=parts.sort((a,b)=>(a.X.at(-1)-a.X[0])-(b.X.at(-1)-b.X[0]));
    const depth=p=>Math.max(p.X[0]-p.x,p.r-p.X.at(-1),p.Y[0]-p.y,p.b-p.Y.at(-1));
    const h=Math.max(depth(base),depth(lid))+.25;
    const travel=Math.max(depth(base),depth(lid))*1.35;
    for(const p of [base,lid]){
      const X=[p.X[0],p.X.at(-1)],Y=[p.Y[0],p.Y.at(-1)];
      tray(p,X,Y,p===lid?{lid:true,height:h/2,travel}:{height:-h/2});
    }
  }else if(['603630','603660','615309','603673','603668','603666','603667','615311','603652'].includes(id)){
    const p=parts[0],X=p.X.length===4?p.X.slice(1,3):p.X;
    const Y=p.Y.length===4?p.Y.slice(1,3):p.Y.slice(0,2);
    const petals=['603666','603667'].includes(id);
    tray(p,X,Y,{fold:.62});
    // Bring the shorter walls inside first and overlap the tapered ends
    // in increasing rim-height order. Leave no flap at a diagonal.
    const order=petals?(id==='603666'?[12,10,6,2]:[2,6,10,12]):id==='603652'?[10,8]:[];
    order.forEach((j,i)=>{
      const track=panels[j][3];
      track[0][0]=.62+.38*i/order.length;
      track[1][0]=.62+.38*(i+1)/order.length;
    });
    if(id==='615311'){
      panels.at(-3)[3][1][0]=.80;
      panels.at(-1)[3][0][0]=.81;
    }
  }else if(['603675','603674','603650','615314'].includes(id)){
    stageOnly=id==='615314';
    const {x,y,r,b,X,Y}=parts[0];
    if(id==='603674'){
      const l=X[0],[a,t,v]=Y;
      const root=add(rect(l,t,r,v));
      add(rect(x,t,l,v),root,[l,t,0,1],-Q,0,.38);
      const wall=add(rect(x,a,r,t),root,[l,t,1,0],Q,.22,.65);
      add(rect(x,y,r,a),wall,[l,a,1,0],Q,.65,1);
      add(rect(x,v,r,b),root,[l,v,1,0],-Q,.38,.74);
      return [4,groups,panels,.51,1];
    }
    const l=X[0]??x;
    const root=add(rect(l,Y[0],r,Y[1]));
    add(rect(l,y,r,Y[0]),root,[l,Y[0],1,0],Q,.35,.95);
    const wall=add(rect(l,Y[1],r,Y[2]??b),root,[l,Y[1],1,0],-Q,0,.53);
    if(Y.length>2)add(rect(l,Y[2],r,b),wall,[l,Y[2],1,0],-Q,.48,1);
    if(X.length)add(rect(x,Y[0],l,Y[1]),root,[l,Y[0],0,1],-Q,.1,.5);
  }else if(['603663','603950'].includes(id)){
    if(id==='603950'){
      const p=parts[1];
      tray(p,p.X,p.Y,{height:-24});
    }
    const {x,y,r,b,X,Y}=parts[0], [l,u]=X,[a,t,v]=Y;
    if(id==='603950'){
      // The separate magnetic wrap closes around the tray from below.
      groups.push([(x+r)/2,0,-25,(v+b)/2,-Q,0,0]);
      const root=add(rect(x,v,r,b));
      const spine=add(rect(x,t,r,v),root,[x,v,1,0],Q,.47,.7);
      const lid=add(rect(x,a,r,t),spine,[x,t,1,0],Q,.7,.91);
      add(rect(x,y,r,a),lid,[x,a,1,0],Q*.93,.91,1);
    }else{
      const root=add(rect(l,y,u,a));
      add(rect(x,y,l,a),root,[l,y,0,1],-Q,0,.36);
      add(rect(u,y,r,a),root,[u,y,0,1],Q,0,.36);
      const spine=add(rect(x,a,r,t),root,[l,a,1,0],-Q,.3,.6);
      const lid=add(rect(x,t,r,v),spine,[l,t,1,0],-Q,.55,.86);
      add(rect(x,v,r,b),lid,[l,v,1,0],-Q,.85,1);
    }
  }else if(['603500','605360'].includes(id)){
    const [outer,insert,print]=parts;
    const [a,c,d]=outer.X,[t]=outer.Y;
    const root=add(rect(a,t,c,outer.b));
    add(rect(outer.x,t,a,outer.b),root,[a,t,0,1],-Q,.15,.48);
    const wall=add(rect(c,t,d,outer.b),root,[c,t,0,1],Q,.15,.48);
    add(rect(d,t,outer.r,outer.b),wall,[d,t,0,1],Q,.46,.76);
    add(rect(a,outer.y,c,t),root,[a,t,1,0],Q,.76,1);
    const [l,u]=insert.X;
    const liner=add(rect(l,insert.y,u,insert.b));
    add(rect(insert.x,insert.y,l,insert.b),liner,[l,insert.y,0,1],-Q,0,.37);
    add(rect(u,insert.y,insert.r,insert.b),liner,[u,insert.y,0,1],Q,0,.37);
    const clearance=3;
    const slide=insert.b-outer.b+clearance;
    panels[liner][5]=[[0,.25,clearance,0,0,1,0],[.52,.97,slide,0,-1,0,0]];
    if(print){
      // The third piece is a separate bottle label. Coil it below the
      // insert before sliding them in together through the open end.
      const n=49,step=print.w/n,mid=(n-1)/2;
      const center=(print.x+print.r)/2;
      const strip=j=>rect(print.x+step*j,print.y,print.x+step*(j+1),print.b);
      const label=add(strip(mid));
      const radius=step/(2*Math.tan(Math.PI/n));
      panels[label][5]=[[0,.3,71.5-radius,0,0,1,0],[.3,.51,center-(a+c)/2,-1,0,0,0],
        [.52,.97,slide-(insert.h-print.h)/2,0,-1,0,0]];
      for(const sign of [-1,1]){
        let parent=label;
        for(let j=mid+sign;j>=0&&j<n;j+=sign)
          parent=add(strip(j),parent,[print.x+step*(sign===1?j:j+1),print.y,0,1],sign*Math.PI*2/n,0,.29);
      }
    }
  }else if(id==='615313'){
    for(const part of parts){
      if(part.X.length!==5){add(part.ring);continue;}
      const {x,y,r,b,X}=part,joints=[x,...X,r];
      let parent=add(rect(X[1],y,X[2],b));
      const mid=parent;
      for(const j of [1,0,3,4,5]){
        const side=j<2?-1:1,axis=joints[j<2?j+1:j];
        if(j===3)parent=mid;
        parent=add(rect(joints[j],y,joints[j+1],b),parent,[axis,y,0,1],side*Math.PI/3,
          (Math.abs(j-2)-1)*.25,.5+(Math.abs(j-2)-1)*.25);
      }
    }
    stageOnly=true;
  }else if(id==='603651'){
    const [inner,outer]=parts;
    tray(outer,outer.X,outer.Y);
    // The sleeve is open along -Z. Its end face remains vertical.
    groups[0]=[(outer.X[0]+outer.X[1])/2,0,(outer.Y[0]+outer.Y[1])/2,0,Math.PI,0,0];
    const [l,r]=inner.X.slice(1,3),[a,b]=inner.Y.slice(1,3);
    const first=panels.length;
    tray(inner,[l,r],[a,b],{height:-10,fold:.48,returnAngle:Math.PI*.98});
    groups[1][3]-=150;
    panels[first][5]=[[.76,1,122,0,-1,0,0]];
    const returns=panels.slice(first).filter(p=>p[3].length&&Math.abs(p[3][1][1])>Q);
    returns.forEach((p,i)=>{
      p[3][0][0]=.48+i*.067;
      p[3][1][0]=.48+(i+1)*.067;
    });
  }else if(id==='603658'||sheet.group==='精装盒'){
    // Fold separate boards on their own scores before nesting. Retain
    // liners, collars, unscored pads and print pieces in the original layout.
    stageOnly=true;
    for(const p of parts){
      let {x,y,r,b,X,Y}=p;
      if(id==='603658'){
        // The sheet is a set of contiguous closed rectangles. Derive the
        // shared edges from their actual vertices, without exporting scores.
        X=[...new Set(p.ring.map(q=>q[0]))].sort((a,b)=>a-b).slice(1,-1);
        Y=[...new Set(p.ring.map(q=>q[1]))].sort((a,b)=>a-b).slice(1,-1);
      }
      if(X.length<2){add(p.ring);continue;}
      if(!Y.length||(/书型/.test(sheet.title)&&X.length>6)||X.length%2||Y.length%2){
        const xs=[x,...X,r],j=Math.floor((X.length+1)/2);
        const main=add(rect(xs[j],y,xs[j+1],b));
        for(const dir of [-1,1]){
          let parent=main;
          for(let k=j+dir;k>=0&&k<=X.length;k+=dir){
            const z=xs[dir<0?k+1:k],step=Math.abs(k-j);
            parent=add(rect(xs[k],y,xs[k+1],b),parent,[z,y,0,1],dir*Q/Math.ceil(X.length/3),
              (step-1)/(X.length+1),.55+step/(X.length+1)*.75);
          }
        }
        continue;
      }
      const [l,u]=X.slice(X.length/2-1,X.length/2+1);
      const [a,v]=Y.slice(Y.length/2-1,Y.length/2+1);
      const root=add(rect(l,a,u,v));
      const angle=Q*(X.length===2&&Y.length===2?.99:.91);
      add(rect(x,a,l,v),root,[l,a,0,1],-angle,0,.72);
      add(rect(u,a,r,v),root,[u,a,0,1],angle,0,.72);
      add(rect(x,y,r,a),root,[l,a,1,0],angle,.25,1);
      add(rect(x,v,r,b),root,[l,v,1,0],-angle,.25,1);
    }
  }else if(sheet.title==='封口翻盖手提袋'){
    // The supplied motion refers to a taller bag. Derive the body from the
    // six actual vertical scores. Keep the diagonal bottom folds open.
    const {x,y,r,b,X}=parts[0],xs=[x,...X,r];
    const root=add(rect(X[0],y,X[1],b));
    add(rect(x,y,X[0],b),root,[X[0],y,0,1],-Q,.18,.42);
    let parent=root;
    for(let i=2;i<xs.length-1;i++){
      const angle=[2,4,5].includes(i)?Q*.98:0;
      parent=add(rect(xs[i],y,xs[i+1],b),parent,[xs[i],y,0,1],angle,i*.1,.5+i*.08);
    }
    stageOnly=true;
  }else if(['615306','615307','615305','615308','603656','603659','188270','615315'].includes(id)){
    // Connected gussets need elastic corner forming. Preview only the tube
    // at its long scores, with all end stock still attached to the panels.
    const {x,y,r,b}=parts[0];
    const vertical=id!=='603656';
    const scores=cuts.filter(([a,c])=>Math.abs(a[0]-c[0])<1&&Math.abs(a[1]-c[1])>sheet.h*.3);
    const dividers=vertical?scores.map(([a,c])=>(a[0]+c[0])/2):[];
    if(['603656','603659'].includes(id)){
      // Independent printed leaves have straight cut boundaries.
      for(const p of sheet.list){
        const [[a],[c]]=p.ps;
        if(p.type!=='cut')continue;
        const k=vertical?0:1;
        if(Math.abs(a[k]-c[k])<.01&&a[k]>.1&&a[k]<(k?b:r)-.1)dividers.push(a[k]);
      }
    }
    const edges=[0,...[...new Set(dividers)].sort((a,b)=>a-b),vertical?r:b];
    if(edges.length<4) return;
    const main=edges.length===6?2:1;
    const strip=i=>vertical?rect(edges[i],y,edges[i+1],b):rect(x,edges[i],r,edges[i+1]);
    const root=add(strip(main));
    for(const sign of [-1,1]){
      let parent=root;
      for(let j=main+sign;j>=0&&j<edges.length-1;j+=sign){
        const z=edges[sign<0?j+1:j],a=Math.abs(j-main)===1;
        const angle=id==='615315'?Q*.55:Q*.96;
        parent=add(strip(j),parent,vertical?[z,y,0,1]:[x,z,1,0],
          sign*(vertical?1:-1)*angle,a?0:.5,a?.62:1);
      }
    }
    stageOnly=true;
  }else return;
  return [4,groups,panels,.51,stageOnly?2:1];
};
