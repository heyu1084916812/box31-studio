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
    fitAssembly(m.rig,m.plate.rigKey,m.list);
    const tuck=m.rig.panels.find(q=>q.tuck)?.tuck;
    if(tuck){
      m.rig.tuckMotion=[Math.round(100*tuck.begin),Math.round(100*tuck.stop)-1];
      m.rig.tuckYaw=tuck.yaw;
    }
    // Retain the review hint when using an unrecognised local partition.
    if(steps===6 && panels.length===16 && panels[5][1]===3 && panels[12][1]===1){
      if(m.rig.panels[5].curl)m.rig.bottomMotion=[42,58];
      else if(m.plate.rigKey==='Box31-849e0f36')m.rig.bottomReview=[44,49];
      else if(m.plate.rigKey==='Box31-bee84db8')m.rig.bottomReview=[44.5,49];
    }
    m.flatPlate=false;
  };

  // A cut registration survives resizing and relabelling. Check the relevant
  // hinges too: a different local partition can number the same blank differently.
  // Replace tracks on the bound panels only. The optional pack is shared.
  function fitAssembly(rig,key,lines) {
    const {panels:p,steps,sx,sy}=rig;
    const matches=(n,parents)=>p.length===n && Object.entries(parents).every(([i,parent])=>
      p[i].parent===parent && p[i].hinge.length===4 && p[i].track.length>=2);
    const last=i=>p[i].track[p[i].track.length-1][1];
    const turn=(i,from,to,angle=last(i))=>{p[i].track=[[from,0],[to,angle]];};
    const w=i=>p[i].rect[2], h=i=>p[i].rect[3], Q=Math.PI/2;
    // Only break coplanar depth ties once the folds meet. Layers are
    // listed from the outside in. Keep the actual geometry and UV intact.
    function stack(seated,...inside){
      const start=p[seated].track.slice(-1)[0][0];
      inside.forEach((group,k)=>{
        for(const i of group)p[i].stack={start,depth:k+1};
      });
    }
    switch(key) {
      case 'Box31-7fc84933': // 微坑飞机盒（外插）
      case 'Box31-cd21af0b': // 微坑立牌展示盒
        fitSlottedTray(rig,lines,key==='Box31-cd21af0b');
        break;
      case 'Box31-f2934ab3': // 160031
        fitShoeBox(rig);
        break;
      case 'Box31-a35e74aa': // 128130
        fitCoffeeSleeve(rig);
        break;
      case 'Box31-9bad5d39': // 156410
        fitPostBox(rig,lines);
        break;
      case 'Box31-ef849a78': // 微坑吊口挂盒
        fitHanger(rig);
        break;
      case 'Box31-c093a2b3': // 微坑手提礼箱
        fitHandleSlots(rig);
        break;
      case 'Box31-696c7e0d': // 微坑安全扣盒
        fitSafetyCatch(rig,lines);
        break;
      case 'Box31-ec079dba': // 110090
        fitHeartTop(rig);
        break;
      case 'Box31-7ac9cd79': // 10201102
      case 'Box31-4e577e8e': // 102010
        fitEndTucks(rig,false);
        break;
      case 'Box31-fcbd9c92': // 10263002
        fitEndTucks(rig,true);
        break;
      case 'Box31-ddc3e369': // 16101202
      case 'Box31-8e20f42f': // 16101203
      case 'Box31-94609f8d': // 16101204
      case 'Box31-310ffccf': // 161012
        fitPastry(rig);
        break;
      case 'Box31-7aea332': // 卡纸抽屉盒
        fitCardDrawer(rig);
        break;
      case 'Box31-eb2f6a7': // 603950
        fitHandleCover(rig);
        break;
      case 'Box31-5c5d03f1': // 362080
      case 'Box31-adb0f361': // 362081
      case 'Box31-5105ff93': // 36208001
        fitDoors(rig,key==='Box31-adb0f361');
        break;
      case 'Box31-22094b8e': // 360110
      case 'Box31-e2cbfcc0': // 36011001
        fitPeaked(rig,key==='Box31-e2cbfcc0');
        break;
      case 'Box31-55085d29': // 361011
      case 'Box31-d8fe211f': // 36101105
      case 'Box31-1b255579': // 36101102
      case 'Box31-fd59db71': // 361010
        fitBookCover(rig,key==='Box31-fd59db71');
        break;
      case 'Box31-d254a643': // 366012
      case 'Box31-9c2d47e7': // 36601204
      case 'Box31-d52e8d0f': // 36601205
        fitLiddedPair(rig);
        break;
      case 'Box31-7509a263': // 362010
        fitJewelDrawer(rig);
        break;
      case 'Box31-7fc8de6f': // 603651
        fitHardDrawer(rig,lines);
        break;
      case 'Box31-bfb438f7': // 36021001
        fitSlidePair(rig);
        break;
      case 'Box31-40ade041': // 362011
      case 'Box31-17e5cdb1': // 36201103
      case 'Box31-9621b231': // 36201104
        fitDrawer(rig,key==='Box31-40ade041'?26:0);
        break;
      case 'Box31-a2b2ad69': // 360180
      case 'Box31-5b618d81': // 36018003
      case 'Box31-1e72d6ab': // 36018004
      case 'Box31-34cc29d5': // 36018005
      case 'Box31-d0048777': // 36018006
        fitCollar(rig);
        break;
      case 'Box31-cee43260': // 卡纸一体成型盒
        if(matches(19,{7:0,8:7,9:8,10:0,11:10,12:11}))fitTurnIns(p,lines,sx);
        break;
      case 'Box31-38745d': // 胶片自动锁底盒
      case 'Box31-8415effc': { // 胶片扣底盒
        const auto=key==='Box31-38745d',wing=auto?7:6;
        if(steps===5 && matches(13,{1:0,2:1,3:2,4:3,5:3,6:2,7:2,8:1,9:1,10:9,11:0,12:0}) &&
          fitSlitTuck(p,lines,sx,sy,9)){
          stack(3,[4]);
          stack(9,[wing,12]);
          if(auto)stack(8,[5],[6,11]);
          else stack(7,[7,11],[8]);
        }
        break;
      }
      case 'Box31-f816ac5d': // 卡纸扣底盒
        if(steps===7 && matches(14,{1:0,2:1,3:2,5:3,6:2,7:2,9:1,10:9,11:1,12:0,13:0}) &&
          fitSlitTuck(p,lines,sx,sy,9,.46))stack(5,[5],[6,12]);
        break;
      case 'Box31-69f38e06': // 胶片管式组合盒
        if(steps===1 && matches(13,{1:0,2:0,3:2,4:3,5:0,6:5,7:3,8:7,9:1,10:2,11:2,12:1}) &&
          fitSlitTuck(p,lines,sx,sy,5)){
          fitTubeCorners(p);
          stack(2,[4]);
          stack(5,[10,12]);
          stack(7,[9,11]);
        }
        break;
      case 'Box31-e2e24de0': // 微坑扣底盒
      case 'Box31-bee84db8': // 卡纸自动锁底盒
      case 'Box31-849e0f36': { // 微坑自动锁底盒
        const card=key==='Box31-bee84db8';
        const manual=key==='Box31-e2e24de0', lid=manual?9:10, tab=lid+1;
        if(steps!==(manual?7:6)||!matches(manual?14:16,{[lid]:1,[tab]:lid}))return;
        if(!manual && matches(16,{1:0,2:1,3:2,4:3,5:3,6:5,7:2,12:1,13:12,14:0})){
          fitGluedBottom(p,sx,sy,card);
        }
        if(card){
          if(p[5].curl && matches(16,{8:2,15:0}))fitSlitTuck(p,lines,sx,sy,10,.35);
          return;
        }
        // Aim at the mouth before the tip descends. For a remaining lid angle
        // beta, the chord from the moving score to its seat tilts by beta/2.
        const start=p[lid].track[0][0], remaining=40*Math.PI/180;
        const aim=start+(1-start)*(1-remaining/Q);
        turn(lid,start,1,Q);
        p[tab].track=[[start,0],[aim,Q+remaining/2],[1,Q]];
        break;
      }
      case 'Box31-1e918823': { // 112090
        if(!matches(13,{3:1,5:4,6:4,9:7,12:10}))return;
        // Keep the original pressing angles. Release the tongue first while
        // the two ears and the notched flap still hold the opening apart.
        for(const i of [3,6,9,12]){
          const track=p[i].track, peak=track[track.length-2][1];
          const tail=i===9?[[4.6/7,Q]]:[[4.4/7,peak],[5/7,Q]];
          p[i].track=track.slice(0,-1).concat(tail);
        }
        turn(5,5/7,5.5/7,Q);
        break;
      }
      case 'Box31-bea22bd7': // 12802001
        if(!matches(34,{18:19,20:19}))return;
        // Let the diagonal corners start folding before lifting both sides.
        for(const i of [18,20])turn(i,1/24,1/6);
        break;
      case 'Box31-75616e01': // 15001103
      case 'Box31-c9778bad': { // 15001104
        if(!matches(19,{13:12,14:12,15:13,16:14,17:15,18:16}))return;
        // Both returns are longer than the outer walls. Pitch the narrow
        // rims up by the difference, keeping the liners upright on the floor.
        const rises=[15,16].map(i=>(h(i+2)-h(i-2))/h(i));
        if(!rises.every(r=>r>0 && r<1))return;
        for(const [j,rise] of rises.entries()){
          const tilt=Math.asin(rise);
          turn(15+j,3/12,4/12,Q-tilt);
          turn(17+j,4/12,5/12,Q+tilt);
        }
        break;
      }
      case 'Box31-f6c519f1': // 615311
        if(!matches(13,{2:1,6:5,10:9,12:11}))return;
        turn(10,.62,.76);
        turn(12,.76,.90);
        for(const i of [2,6])turn(i,.90,1);
        break;
      case 'Box31-2a3c480b': { // 605360
        const moves=p[8]?.moves;
        if(!matches(57,{7:5}) || p[8].parent!==-1 || moves.length!==3 || !p[5].moves.length)return;
        // Lift the rolled bottle above the erected tray, move across, then
        // lower it before the tray slides. Move distances use unscaled mm.
        const lift=w(7)/sx+p[5].moves[0][2]+2-moves[0][2];
        p[8].moves=moves.map(row=>row.slice());
        p[8].moves[0][2]+=lift;
        p[8].moves[1][1]=.45;
        p[8].moves.push([.45,.52,lift,0,0,-1,0]);
        break;
      }
      case 'Box31-6f50f1ab': { // 16016001
        if(!matches(42,{1:0,2:1,7:6,13:11,14:12,15:13,16:14,21:0,22:21,23:22,28:27,
          34:32,35:33,36:34,37:35}) || p[21].moves.length!==1)return;
        // The ear starts half a millimetre back from the rim. Allow the
        // return to wrap that margin, leaving the ear on the inside.
        const allowance=.5;
        for(const i of [2,7,23,28]){
          const panel=p[i], dir=Math.sign(panel.hinge[2]);
          const y=panel.hinge[1]-dir*allowance*sy;
          const halves=splitAt(panel.fragments,1,y);
          panel.margin={y,polys:halves[dir>0?1:0]};
          panel.fragments=halves[dir>0?0:1];
        }
        // Turn the side linings in before the back and front wrap the ears.
        for(const i of [13,14,15,16,34,35,36,37])turn(i,.375,.5);
        // This lid is a separate blank. Finish the half-turn above the rim,
        // then descend parallel to the tray without swinging a corner into it.
        const lift=h(1)/sy+3, seat=p[21].moves[0].slice();
        seat[2]-=allowance;
        turn(21,.875,.96);
        p[21].moves=[seat,[.92,.96,lift,0,0,-1,0],[.96,1,lift,0,0,1,0]];
        break;
      }
      // These are plain covers, without insert locks. Where the opposing
      // rim is taller, stop at contact instead of forcing a right angle.
      case 'Box31-c464ce24': { // 603663
        if(!matches(6,{1:0,2:0,3:0,4:3,5:4}))return;
        // The cover is wider and slightly shorter than the floor. Split
        // the clearance between the sides and the front at the same slope.
        const offset=p[0].rect[0]-p[4].rect[0];
        const overhang=Math.max(offset,w(4)-w(0)-offset);
        const tilt=Math.atan2(overhang+h(0)-h(4),h(3));
        turn(1,0,.36,-Q+tilt);
        turn(2,0,.36,Q-tilt);
        turn(4,.60,.86,-Q);
        turn(5,.86,1,-Q+tilt);
        break;
      }
      case 'Box31-2ad4f0a3': // 603668
      case 'Box31-1c240421': { // 603652
        const single=key==='Box31-2ad4f0a3';
        if(!matches(single?10:11,{1:0,2:1,3:1,4:0,5:4,6:4,7:0,8:single?0:7,9:single?8:0}))return;
        if(!single && p[10].parent!==9)return;
        const cuts=fitCoverCorners(p,lines,single);
        if(!cuts)return;
        const {overhang,lip}=cuts;
        let pitch;
        if(single){
          // Turn the four short ears before the long walls rise.
          for(const i of [2,3,5,6])turn(i,0,.23,i===2||i===5?Q:-Q);
          pitch=Math.atan2(overhang,h(8));
          const height=Math.max(w(1),w(4))*Math.cos(pitch);
          turn(9,.62,1,-Q+Math.atan2(height-h(8),h(0)));
        }else{
          // Wrap the unscored lip in the preview, using the same two-part
          // bend as the game lid. The diagonal cuts give its projected run.
          const run=lip*Math.SQRT2;
          for(const i of [7,9]){
            const y=p[i].hinge[1]+(i===7?-run:run);
            const halves=splitAt(p[i].fragments,1,y);
            p[i].margin={y,polys:halves[i===7?1:0]};
            p[i].fragments=halves[i===7?0:1];
          }
          pitch=Math.atan2(overhang,h(7)-run+lip);
          turn(10,.62,.81,-Q);
          turn(8,.81,1,Q-Math.atan2(h(9)-h(7),h(0)+2*lip-h(10)));
        }
        turn(1,0,.43,-Q+pitch);
        turn(4,0,.43,Q-pitch);
        turn(7,.43,.62,Q);
        turn(single?8:9,.43,.62,-Q);
        break;
      }
      case 'Box31-2931ee87': // 603675
        if(matches(4,{1:0,2:0,3:2}))turn(3,.48,1,-Q+Math.atan2(h(1)-h(2),h(0)));
        break;
      case 'Box31-82a81fce': // 603674
        if(!matches(5,{1:0,2:0,3:2,4:0}))return;
        turn(1,0,.38,-Q+Math.atan2(p[0].rect[0]-p[3].rect[0],h(2)));
        turn(3,.65,1,Q-Math.atan2(h(4)-h(2),h(0)));
        break;
      case 'Box31-a8dcd73a': // 615309
      case 'Box31-86ebbc9b': // 603673
        if(matches(10,{1:0,3:1,4:0,8:0,9:8})){
          if(key==='Box31-86ebbc9b')turn(3,0,.235);
          turn(9,.62,1,-Q+Math.atan2(Math.max(w(1),w(4))-h(8),h(0)));
        }
        break;
      case 'Box31-1625bcdb': { // 615313
        if(!matches(13,{1:0,2:1,3:0,4:3,5:4}))return;
        // The six sides are unequal. Rest the seam flap on the opposite
        // free edge. The adjacent four facets each turn by 60 degrees.
        const rise=(w(1)+w(2)-w(3)-w(4))*Math.sin(Math.PI/3);
        const run=w(0)+(w(1)-w(2)+w(3)-w(4))/2;
        turn(5,.5,1,Math.PI/3-Math.atan2(rise,run));
        break;
      }
    }
  }

  function rankBlanks({groups,starts}){
    const lifts=starts.map(q=>q.lift).sort((a,b)=>a-b);
    groups.map((_,i)=>i).sort((a,b)=>groups[b][2]-groups[a][2]).forEach((i,n)=>starts[i].lift=lifts[n]);
  }

  // The two flat corrugated blanks have rounded reliefs and interrupted
  // scores. Register the moving material with the score on the drawing,
  // including the tapered returns. Only repartition the bound UV polygons.
  function fitSlottedTray(rig,lines,display){
    const {panels,sx,sy,s}=rig,Q=Math.PI/2;
    const parents=display?[-1,0,1,0,2,3,5,6,7,0,9,0,11,10,12,3,3,9,11]
      :[-1,0,0,1,3,3,3,0,7,8,0,10,11,4,4,1,1,2,2];
    const scores=lines.filter(q=>q.type==='crease' && q.ps.length===2);
    if(rig.groups.length || panels.length!==parents.length || Math.abs(sx-sy)>1e-5 ||
       scores.length!==(display?24:22) || panels.some((q,i)=>q.parent!==parents[i] ||
         q.moves.length || q.rigid?.length || (i && (q.hinge.length!==4 || q.track.length!==2))))return;
    const ids=display?[21,1,0,2,3,4,5,6,15,7,18,11,8,12,10,14,9,13]
      :[1,0,12,17,15,16,2,18,19,5,20,21,13,14,10,11,8,9];
    const p=panels.map(q=>({...q}));
    for(const [j,k] of ids.entries()){
      const q=p[j+1],[[a],[b]]=scores[k].ps,d=sub(b,a),[x,y,dx,dy]=q.hinge;
      const len=Math.hypot(...d);
      if(!len || Math.abs(dot(d,[dx,dy]))<.999*len*Math.hypot(dx,dy) ||
         Math.abs((a[0]-x)*d[1]-(a[1]-y)*d[0])>4*s*len)return;
      q.hinge=dot(d,[dx,dy])<0?[...b,...mul(d,-1)]:[...a,...d];
      q.track=q.track.map(([t,r])=>[t,Math.round(r/Q)*Q]);
    }
    const fold=(i,a,b,r=p[i].track[1][1])=>{p[i].track=[[a,0],[b,r]];};
    const collect=(...ids)=>ids.flatMap(i=>p[i].fragments);
    function between(polys,i,j){
      const [left,rest]=splitAt(polys,0,p[i].hinge[0]);
      const [middle,right]=splitAt(rest,0,p[j].hinge[0]);
      p[i].fragments=left;p[j].fragments=right;
      return middle;
    }
    if(display){
      const [sign,back]=splitAt(collect(3,5,15,16),1,p[5].hinge[1]);
      p[5].fragments=sign;
      p[3].fragments=between(back,15,16);
      [p[8].fragments,p[7].fragments]=splitAt(collect(7,8),1,p[8].hinge[1]);
      for(const j of [0,1]){
        const wall=9+2*j,lip=wall+1,liner=13+j,ear=17+j,side=j?-1:1;
        const [pre,post]=splitAt(collect(wall,lip,liner,ear),1,p[ear].hinge[1]);
        function outside(polys,i){
          const [x,y,dx,dy]=p[i].hinge,n=unit([-dy*side,dx*side]);
          return splitAlong(polys,n,dot(n,[x,y]));
        }
        const [outer,rest]=splitAlong(post,[side,0],side*p[lip].hinge[0]);
        const [flap,corner]=splitAlong(rest,[side,0],side*p[wall].hinge[0]-1.5*s);
        p[ear].fragments=flap;
        const [returns,body]=outside(pre.concat(outer),lip);
        p[wall].fragments=body.concat(corner);
        [p[liner].fragments,p[lip].fragments]=outside(returns,liner);
        // Tuck the inclined liner before closing the ear across its path.
        // A slight inward turn of the rim clears the front liner at
        // the rounded corner. Cancel it on the second score.
        fold(wall,.14,.22);
        fold(liner,.22,.29,side*(Q-.03));fold(lip,.29,.39,side*(Q+.03));
        fold(ear,.45,.53);
        const [,,dx,dy]=p[lip].hinge,a=2*Math.atan(dx/dy);
        flexFeet(p[liner],[-side*Math.cos(a),side*Math.sin(a)],3.5*s,s,.29,.39,.45);
      }
      fold(3,0,.07);fold(15,.07,.14);fold(16,.07,.14);
      fold(7,.53,.6);fold(6,.6,.71);
      fold(1,.71,.78);
      // The front rim rests on the ends of both sloping returns. Keep
      // the full liner vertical, compensating the pitch at its own score.
      const pitch=.11;
      fold(4,.78,.85,-Q-pitch);fold(2,.85,.94,-Q+pitch);
      flexFeet(p[4],[0,1],3.5*s,s,.85,.94,1);
    }else{
      const [apron,top]=splitAt(collect(1,3,4,5,6,13,14,15,16),1,p[4].hinge[1]);
      const [lid,back]=splitAt(top,1,p[3].hinge[1]);
      p[4].fragments=between(apron,13,14);
      p[3].fragments=between(lid,5,6);
      p[1].fragments=between(back,15,16);
      const [base,lower]=splitAt(collect(0,2,7,10,17,18),1,p[2].hinge[1]);
      const [end,front]=splitAt(lower,1,p[2].hinge[1]+2*s);
      const [l,rest]=splitAt(end,0,p[15].hinge[0]);
      const [center,r]=splitAt(rest,0,p[16].hinge[0]);
      p[0].fragments=between(base.concat(l,r),7,10);
      p[2].fragments=center.concat(between(front,17,18));
      // Allow for the cut shoulders under the front of the lid. Feed the
      // two outer ears from the open front, never through the top rim.
      fold(1,0,.1);fold(2,0,.1,-Q);
      for(const j of [0,1]){
        fold(15+j,.1,.18);fold(17+j,.1,.18);
        fold(7+j*3,.18,.28);fold(9+j*3,.28,.37);fold(8+j*3,.37,.49);
        flexFeet(p[9+j*3],[j?1:-1,0],2.5*s,s,.37,.49,.55);
        p[17+j].stack={start:.49,depth:-1};
        fold(5+j,.55,.65);fold(13+j,.65,.79);
      }
      const rise=p[1].hinge[1]-p[3].hinge[1]-p[2].rect[3];
      fold(3,.65,.83,Q-Math.asin(rise/(p[3].hinge[1]-p[4].hinge[1])));
      fold(4,.83,1);
    }
    for(const q of p){
      if(!q.fragments.length)return;
      const poly=q.fragments.flat(),xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);
      const l=Math.min(...xs),a=Math.min(...ys);
      q.rect=[l,a,Math.max(...xs)-l,Math.max(...ys)-a];
    }
    rig.panels=p;
    rig.trayCenter=p[0].rect[1]+p[0].rect[3]/2;
    rig.phases=display?[[.14,'立起背板'],[.22,'立起侧壁'],[.45,'卡入侧衬'],[.53,'收拢前耳'],
      [.71,'折回立牌'],[.85,'折入前衬'],[1,'卡入前衬']]
      :[[.18,'收拢前后耳'],[.28,'立起侧壁'],[.55,'卡入侧衬'],[.65,'折入盖翼'],[.83,'合上盒盖'],[1,'插入外耳']];
  }

  // Bow the lower part of a liner to lift both toes above the floor.
  // Opposite bends cancel the lateral travel. A short S bend within the
  // free tips moves them off the rounded slot edge, then they spring upright.
  function flexFeet(panel,n,length,s,begin,align,end){
    const base=Math.max(...panel.fragments.flat().map(v=>dot(v,n)))-length;
    const bands=[];
    let rest=panel.fragments;
    for(const d of [-31.25,-26.25,-21.25,-16.25,-11.25,-6.25,-1.25,.18,.93]){
      const pos=base+d*s,[polys,tail]=splitAlong(rest,n,pos);
      bands.push({polys,pos});
      rest=tail;
    }
    bands.push({polys:rest});
    panel.feet={n,bands,begin,align,end};
    panel.fragments=bands.flatMap(b=>b.polys);
  }

  function feedFeet({n,bands,begin,align,end},f,t,emit){
    const press=ramp(t,begin,(begin+align)/2),release=ramp(t,align,end);
    const bow=press*(1-release)*.69;
    // The mailer's short feet pass the front ears during release.
    const short=n[1]===0,pressure=short?bow*(1-release):0;
    const angles=[bow/2,bow,bow/2,-bow/2,-bow,-bow/2+.28*pressure,0,-.48*press,-bow*(short ? .56 : .26)];
    const dir=axis(f,n[1],-n[0]);
    let frame=f,previous=0;
    for(const [j,{polys,pos}] of bands.entries()){
      emit(frame,polys,j);
      if(pos===undefined)break;
      frame=turn(frame,at(frame,mul(n,pos)),dir,angles[j]-previous);
      previous=angles[j];
    }
  }

  function fitShoeBox(rig){
    const {panels:p,groups,sx,sy}=rig,Q=Math.PI/2;
    const parents=[36,37,24,27,6,-1,5,5,4,4,5,6,7,9,10,11,12,4,6,7,5,31,21,22,23,21,25,26,21,28,28,5,31,31,28,31,34,35,36,36,37,37];
    if(p.length!==parents.length || groups.length!==1 || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.rigid?.length || q.moves.length!==(i===31?2:0) ||
         (i!==5 && (q.hinge.length!==4 || !q.track.length))))return;
    const drop=p[5].rect[1]-p[31].rect[1]-(p[22].rect[2]-p[24].rect[2]);
    if(drop<=0 || p[31].moves[1][4]!==1 || !fitSnapBase(rig,'shoe'))return;
    const base=groups[0].slice();
    base[4]=Math.PI;
    rig.groups=[base];
    for(const q of p)q.track=q.track.map(([t,a])=>[t,Math.abs(Math.abs(a)-Q)<.03?Math.sign(a)*Q:a]);
    const fold=(ids,a,b)=>{for(const i of ids)p[i].track=[[a,0],[b,-Q]];};
    // The two pairs of stepped returns interlock at different heights.
    // Flex only the material extending past the ends of each score.
    function ends(i,k,l,r,scale,begin,ready,stop,end,tip){
      const q=p[i],s=(k?sy:sx)*scale;
      const [left,rest]=splitAt(q.fragments,k,l),[middle,right]=splitAt(rest,k,r);
      const ears=[shoulderBands(left,k,l,-1,s),shoulderBands(right,k,r,1,s)];
      q.fragments=middle.concat(...ears.map(e=>e.bands.flat()));
      q.endTuck={ears,middle,vertical:!!k,scale,begin,ready,stop,end,tip,reverse:k===1 && !tip};
    }
    fold([11,12,15,16],.45,.63);
    fold([9,10],.63,.735);
    fold([13,14],.735,.866);
    for(const i of [13,14]){
      const [x,,dx]=p[i].hinge;
      ends(i,0,x+dx,x,.25,.5,.6,.866,.9,false);
    }
    fold([34,35],.575,.625);
    fold([36,37],.625,.675);
    fold([22,25],.675,.735);
    fold([23,26],.735,.79);
    fold([24,27],.79,.84);
    // Fold each foot back onto its liner. Their shared edge must flex
    // as one sheet until both projections are behind the side lining.
    for(const [i,j] of [[24,2],[27,3]]){
      const [,y,,dy]=p[i].hinge;
      p[j].track=[[.3,0],[.45,Math.PI],[.865,Math.PI],[.894,Q]];
      for(const k of [i,j])ends(k,1,Math.min(y,y+dy),Math.max(y,y+dy),.5,.46,.54,.84,.865,k===i);
    }
    p[8].stack={start:p[7].track[1][0],depth:1};
    for(const i of [2,3])p[i].stack={start:.894,depth:-1};
    p[31].moves=p[31].moves.map(move=>move.slice());
    p[31].moves[1][2]=drop/rig.s;
    rig.phases.push([.63,'收拢短衬'],[.79,'立起盖侧壁'],[.909091,'折入长衬'],[1,'套入上盖']);
  }

  function fitCoffeeSleeve(rig){
    const {panels:p,groups,s,sx,sy}=rig,Q=Math.PI/2;
    const parents=[1,2,7,2,8,2,11,-1,7,8,9,7,11,12,12,12,15,15,7,18,19,18,8,18,11,27,25,28,7,28];
    if(p.length!==parents.length || groups.length!==1 || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.moves.length!==(i===28?4:0) ||
         q.rigid?.length || (i!==7 && (q.hinge.length!==4 || !q.track.length))))return;
    const h=i=>p[i].rect[3],clear=(h(27)-h(15))/2;
    if(clear<=0 || h(15)<h(11) || !p[28].moves[0][6] || p[28].moves[1][5]!==1)return;
    const base=groups[0].slice();
    base[4]=-Q;
    rig.groups=[base];
    for(const q of p)q.track=q.track.map(([t,a])=>[t,Math.abs(a/Q-Math.round(a/Q))<.03?Math.round(a/Q)*Q:a]);
    for(const i of [2,8,11,18])p[i].track=[[0,0],[.1,Q]];
    for(const i of [3,4,5,6,21,22,23,24]){
      // Both triangles meet on the 45-degree score while the walls
      // rise. Once vertical the pair swings together against the wall.
      p[i].gusset=true;
      p[i].track=[[.1,1.5*Q],[1/7,i%2?Q:Math.PI]];
      p[i].stack={start:.1,depth:i%2?2:-1};
    }
    for(const i of [1,19])p[i].stack={start:.285714,depth:-1};
    p[9].stack={start:.428571,depth:-3};
    p[10].stack={start:.428571,depth:-1};
    for(const i of [13,14,16,17])p[i].stack={start:.571429,depth:-1};
    p[26].stack={start:.285714,depth:1};
    // Panel 28 starts on the floor plane. Lift the sleeve while it
    // is still beside the tray, before either of the two sliding moves.
    p[28].moves=p[28].moves.map(move=>move.slice());
    p[28].moves[0][2]=-Math.PI;
    p[28].moves[1][2]=-(h(11)+clear)/s;
    rig.phases=[[1/7,'立起盒壁'],[2/7,'围合外套'],[3/7,'折入内衬'],[4/7,'折入包边'],[6/7,'合上翻盖'],[1,'推入外套']];
  }

  function fitPostBox(rig,lines){
    const {panels:p,groups,sx,sy,s}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,0,4,5,0,7,7,7,10,10,10,0,14,14,14,17];
    if(p.length!==parents.length || groups.length!==1 || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.moves.length || q.rigid?.length ||
         (i && (q.hinge.length!==4 || q.track.length<2))))return;
    const [x,y,dx]=p[17].hinge,edge=x+dx,other=x-p[17].rect[2]-dx;
    const matches=(v,w)=>Math.abs(v-w)<.001*s;
    const scores=lines.filter(q=>q.type==='crease' && q.ps.length===2 && q.ps.every(a=>matches(a[0][1],y)));
    if(!scores.some(q=>q.ps.some(a=>matches(a[0][0],edge))) ||
       !scores.some(q=>q.ps.some(a=>matches(a[0][0],other))))return;
    // The source has a gap between the two scores but continuous paper
    // across it. Never manufacture a slit in the preview or the output.
    const center=(edge+other)/2;
    if(lines.some(q=>q.type==='cut' && q.ps.some((a,i)=>{
      if(!i)return false;
      const [u,v]=q.ps[i-1][0],[r,w]=a[0];
      return (u-center)*(r-center)<=0 && Math.min(v,w)<=y+s && Math.max(v,w)>=y-s;
    })))return;
    const depth=p[14].hinge[1]-p[7].hinge[1],height=p[7].hinge[1]-p[10].hinge[1]-y+p[14].hinge[1];
    const reach=p[10].hinge[1]-p[13].hinge[1],length=p[13].hinge[1]-p[13].rect[1];
    if(reach<=0 || length<=0 || Math.hypot(depth-reach,height)>=length)return;
    // Solve for the pose where the tip meets the intact front edge.
    let lo=0,hi=Q;
    for(let n=0;n<40;n++){
      const a=(lo+hi)/2;
      if(Math.hypot(depth-reach*Math.cos(a),height+reach*Math.sin(a))>length)hi=a;
      else lo=a;
    }
    const pitch=Math.atan2(depth-reach*Math.cos(hi),height+reach*Math.sin(hi));
    const base=groups[0].slice();
    base[4]=-Q;base[6]=Math.PI;
    rig.groups=[base];
    const fold=(ids,a,b,angle=Q)=>{for(const i of ids)p[i].track=[[a,0],[b,angle]];};
    fold([7,14],0,.14);
    fold([8,9],.14,.22);
    fold([15,16],.22,.29);
    fold([1,4],.29,.36);
    fold([3],.36,.41);fold([2],.41,.46);
    fold([6],.46,.51);fold([5],.51,.56);
    fold([18],.56,.61);fold([17],.61,.73);
    // The two short projections at the foot of the front lining spring
    // into the cut-outs only after the side returns have seated.
    const tab=p[18],l=p[17].rect[0],r=l+p[17].rect[2];
    const [left,rest]=splitAt(tab.fragments,0,l),[middle,right]=splitAt(rest,0,r);
    const ears=[shoulderBands(left,0,l,-1,sx/5),shoulderBands(right,0,r,1,sx/5)];
    tab.fragments=middle.concat(...ears.map(e=>e.bands.flat()));
    tab.endTuck={ears,middle,begin:.56,ready:.6,stop:.73,end:.78,scale:.2};
    fold([11,12],.78,.86);
    fold([13],.78,.86,Q+hi-pitch);
    fold([10],.86,1,Q-hi);
    rig.phases=[[.14,'立起盒壁'],[.29,'折入侧耳'],[.56,'收拢侧衬'],[.78,'卡入前衬'],[.86,'预折上盖'],[1,'盖舌对位']];
    rig.stopReason='待核插口 · 未穿扣';
  }

  function fitHanger(rig){
    const {panels:p,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,3,3,5,6,7,3,9,2,2,1,1,14,1,16,0,0];
    const ids=[0,1,2,3,4,9,10,11,12,13,14,15,16,17,18,19];
    if(p.length!==parents.length || rig.groups.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.moves.length || q.rigid?.length ||
         (i && i!==13 && (q.hinge.length!==4 || q.track.length<2))))return;
    // This blank adds four hanger panels to the same glued bottom.
    // Use the shared linkage on a local view, retaining real face numbers.
    const lower=ids.map(i=>({...p[i]}));
    for(const i of [1,2,3,4,5,6,7,12,13,14]){
      if(lower[i].track.length!==49)return;
      lower[i].track=lower[i].track.map(([,a],j)=>[j/96,a]);
    }
    fitGluedBottom(lower,sx,sy,false);
    if(!lower[5].curl)return;
    const depth=p[6].hinge[1]-p[7].hinge[1],height=p[7].hinge[1]-p[8].hinge[1];
    const rise=p[14].hinge[1]-p[6].hinge[1],run=Math.hypot(depth,rise);
    if(run>=height || depth<=0 || rise<=0)return;
    const beta=Math.atan2(depth,rise),lean=.07;
    const [extra,outer]=splitAt(p[5].fragments,1,p[6].hinge[1]);
    const [liner,rim]=splitAt(extra,1,p[7].hinge[1]);
    const [foot,side]=splitAt(liner,1,p[8].hinge[1]);
    const [left,rest]=splitAt(p[15].fragments,0,p[15].hinge[0]+10*sx);
    const [middle,right]=splitAt(rest,0,p[15].hinge[0]+110*sx);
    const [shoulders,returns]=splitAt(left.concat(right),1,p[15].hinge[1]-sy);
    if([outer,rim,side,foot,shoulders,returns,middle].some(a=>!a.length))return;
    for(const [i,j] of ids.entries())p[j]=lower[i];
    rig.automatic=ids;
    rig.bottomMotion=[42,58];
    p[5].fragments=outer;
    p[6].fragments.push(...rim);
    p[7].fragments.push(...side);
    p[8].fragments.push(...foot);
    // Let the liner touch the back wall at the lid, then follow the
    // wall down. The printed hanger and its liner share the same hole.
    const top=p[7].hinge[1]-run;
    const [tail,upper]=splitAt(p[7].fragments,1,top);
    p[5].track=[[.6,0],[.76,-lean],[.98,-lean],[1,0]];
    p[6].track=[[.58,0],[.72,Q]];
    p[7].track=[[.58,0],[.72,Q+beta]];
    p[7].roll=[{polys:upper,y:top,angle:-beta},{polys:tail}];
    p[8].wrap={top,track:[[.58,0],[.72,-beta]]};
    p[8].track=[[.58,0],[.72,lean],[.98,lean],[1,0]];
    p[8].stack={start:1,depth:-1};
    for(const i of [12,19])p[i].track=[[.72,0],[.8,Q]];
    // The narrow returns above the cut are part of the lid, outside
    // the two slits. Curl only the free shoulders during insertion.
    p[14].fragments.push(...returns);
    p[14].track=[[.8,0],[.98,Q]];
    const tab=p[15],x=tab.hinge[0];
    const [l,r]=splitAt(shoulders,0,x+60*sx);
    const ears=[shoulderBands(l,0,x+10*sx,-1,sx),shoulderBands(r,0,x+110*sx,1,sx)];
    tab.fragments=middle.concat(...ears.map(e=>e.bands.flat()));
    tab.track=[[.72,0],[.872,Q],[.9296,Q*1.126],[.98,Q]];
    tab.endTuck={ears,middle,begin:.817,ready:.91,stop:.98,end:1};
    rig.phases=[[1/3,'围合盒身'],[7/12,'展开锁底'],[.72,'折回吊口'],[.8,'折入侧翼'],[1,'插入盖舌']];
  }

  function fitHandleSlots(rig){
    const {panels:p,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,3,3,5,3,7,2,2,1,11,1,13,0,0];
    if(p.length!==parents.length || rig.groups.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.moves.length || q.rigid?.length ||
         (i && (q.hinge.length!==4 || q.track.length!==2))))return;
    // The three small rounded ends stay on their side of the vertical
    // wall scores. Preserve both halves and their original UVs.
    const [front,rest]=splitAt(p[11].fragments,0,p[1].hinge[0]);
    const [right,back]=splitAt(rest,0,p[2].hinge[0]);
    const [corner,left]=splitAt(p[5].fragments,0,p[3].hinge[0]);
    if([front,back,corner,left,right].some(group=>!group.length))return;
    p[11].fragments=right;
    p[5].fragments=left;
    p[16].fragments.push(...front);
    p[10].fragments.push(...back,...corner);
    for(const i of [1,2,3,4,7,9,13,15])p[i].track=p[i].track.map(([t,a])=>[t,Math.sign(a)*Q]);
    // Depress the lid by 8 degrees while keeping the handles upright.
    // The two bridges can then pass over the ears and seat in the cutouts.
    const press=Q*8/90;
    for(const i of [5,11]){
      p[i].track=[[.57,0],[.72,Q+press],[.85,Q+press],[1,Q]];
      p[i+1].track=[[.43,0],[.57,-Q],[.72,-Q-press],[.85,-Q-press],[1,-Q]];
    }
    for(const i of [10,16])p[i].track=[[.72,0],[.85,p[i].track[1][1]]];
    p[4].stack={start:.168,depth:1};
    for(const i of [7,8])p[i].stack={start:.336,depth:1};
    for(const i of [9,15])p[i].stack={start:.336,depth:2};
    rig.phases=[[.168,'围合盒身'],[.43,'收拢盒底'],[.57,'预折提手'],[.72,'压低盒盖'],[.85,'套入提手'],[1,'提手复位']];
  }

  function fitSafetyCatch(rig,lines){
    const {panels:p,s,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,3,3,3,2,2,1,1,10,1,1,13,0,0];
    if(p.length!==parents.length || rig.groups.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.moves.length || q.rigid?.length ||
         (i && i!==9 && i!==12 && (q.hinge.length!==4 || q.track.length!==2))))return;
    const [x,top,w]=p[5].hinge,bottom=p[6].hinge[1];
    const near=(a,b)=>Math.abs(a-b)<.0001*s;
    const scoreAt=y=>lines.find(({type,ps})=>type==='crease' && ps.length===2 &&
      near(ps[0][0][0],x) && near(ps[1][0][0],x+w) && ps.every(q=>near(q[0][1],y)))?.ps[0][0][1];
    const upper=scoreAt(top+15*sy),lower=scoreAt(bottom-15*sy);
    if(!upper || !lower || !near(p[6].hinge[0],x) || !near(p[6].hinge[2],w))return;
    const [left,rest]=splitAt(p[3].fragments,0,x),[strip,right]=splitAt(rest,0,x+w);
    const [head,tail]=splitAt(strip,1,upper),[middle,foot]=splitAt(tail,1,lower);
    if([head,middle,foot,left,right].some(a=>!a.length))return;
    p[3].fragments=left.concat(middle,right);
    p[3].roots=[];
    for(const i of [1,2,3,4,7,8,15,16])p[i].track=p[i].track.map(([t,a])=>[t,Math.sign(a)*Q]);
    p[4].stack={start:1/9,depth:1};
    for(const [i,j,start,dir,y,polys] of [[10,6,2,-1,lower,foot],[13,5,6,1,upper,head]]){
      const time=u=>(start+u)/9;
      p[i].track=[[time(0),0],[time(1),dir*Q]];
      // Angle the main tuck between the wall and both dust flaps.
      p[i+1].track=[[time(-.6),0],[time(.4),dir*Q],[time(.72),dir*Q*1.126],[time(1),dir*Q]];
      const length=Math.abs(p[j].hinge[1]-y);
      const gap=p[2].rect[2]-p[i].rect[3];
      const root={y,polys,dir,length,gap,open:time(-.85),hold:time(-.1),aim:time(1.7),stop:time(3)};
      p[3].roots.push(root);
      p[j].catchRoot=root;
      p[j].track=[[time(1),0],[root.aim,dir*Q]];
    }
    rig.phases=[[1/9,'围合盒身'],[2/9,'折入底翼'],[3/9,'插入底盖'],[5/9,'扣合底锁'],
      [6/9,'折入上翼'],[7/9,'插入上盖'],[1,'扣合顶锁']];
  }

  function catchPose(f,root,t){
    const {y,dir,length,gap,open,hold,aim,stop}=root;
    const angle=Math.PI/3*ramp(t,open,hold)*(1-ramp(t,aim,stop));
    const frame=turn(f,at(f,[0,y]),f.u,-dir*angle);
    // Aim through the round-ended slot. Let the tongue stay level once
    // its hinge enters the slot height, then seat both original scores.
    const rise=Math.max(0,length*(1-Math.cos(angle))-.05*length);
    const pitch=Math.atan2(rise,gap+length*Math.sin(angle));
    return {frame,extra:dir*(angle-pitch)};
  }

  function fitHeartTop(rig){
    const {panels:p,groups,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,0,1,3,3,0,1,2,3,0,9,10,1,13,13,2,16,16];
    if(p.length!==parents.length || groups.length!==1 || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.moves.length || q.rigid?.length ||
         (i && (q.hinge.length!==4 || q.track.length!==2))))return;
    if(!fitSnapBase(rig,'heart'))return;
    const base=groups[0].slice();
    base[4]=Math.PI;
    rig.groups=[base];
    for(const i of [1,2,3,4,9,10,11,12])p[i].track=p[i].track.map(([t,a])=>[t,Math.sign(a)*Q]);
    // Keep both pairs of short tabs parallel during the last 22.5°.
    // Their tips stay on their own side of the seam until the lids meet.
    for(const i of [13,16])p[i].track=[[.78,0],[.89,-Q]];
    for(const i of [14,15,17,18])p[i].track=[[.72,0],[.78,-Q],[.8625,-1.25*Q],[.89,-Q]];
    p[4].stack={start:p[2].track[1][0],depth:1};
    for(const i of [13,16])p[i].stack={start:1,depth:1};
    for(const i of [17,18])p[i].stack={start:.89,depth:1};
    // The two hearts meet back to back. Keep both printed sides outside.
    p[12].stack={start:1,depth:-1};
    rig.phases.push([.89,'合拢内盖'],[1,'合拢心形盖']);
  }

  // The bottom has a relieved receiver opposite the tongue. The free
  // ends bow around its edge while loaded and relax flat after passing
  // through the notch. Use the actual cut corners for the two short lips.
  function fitSnapBase(rig,kind){
    const {panels:p,s}=rig,Q=Math.PI/2;
    const shoe=kind==='shoe',heart=kind==='heart',tube=kind==='tube';
    const [receiver,tongue,leftWing,rightWing]=shoe?[17,20,18,19]:heart?[5,6,7,8]:[11,12,9,10];
    const a=p[shoe?4:3].track.slice(-1)[0][0],b=shoe ? .4 : p[tongue].track.slice(-1)[0][0],t=u=>a+u*(b-a);
    const half=(p[shoe?6:1].hinge[0]-p[shoe?4:heart?3:0].hinge[0])/2,hold=Q+40*Math.PI/180,dir=tube?1:-1;
    const lips=[];
    if(half<=0 || a>=b || half>=p[tongue].rect[3])return false;
    if(tube && p[9].rect[3]>half){
      for(const i of [9,10]){
        const left=i===9,x=left?p[1].hinge[0]-half:p[3].hinge[0]+half;
        const corner=p[i].fragments.flat().find(q=>Math.abs(q[0]-x)<.0001*s);
        if(!corner)return false;
        const [heel,free]=splitAt(p[i].fragments,1,corner[1]);
        const [low,high]=splitAt(free,0,x);
        lips.push([i,0,x,left?-1:1,heel.concat(left?high:low),left?low:high]);
      }
    }
    p[receiver].track=[[a,0],[t(.2),dir*hold],[t(.73),dir*hold],[t(.84),dir*Q]];
    p[receiver].stack={start:t(.84),depth:2};
    for(const i of [leftWing,rightWing]){
      p[i].track=[[t(.2),0],[t(.37),dir*Q]];
      p[i].stack={start:t(.73),depth:1};
    }
    p[tongue].track=[[t(.43),0],[t(.73),dir*Q]];
    const y=p[tongue].hinge[1]+half;
    lips.push([tongue,1,y,-1,...splitAt(p[tongue].fragments,1,y)]);
    for(const [i,k,pivot,sign,root,lip] of lips){
      const bands=[],width=(k?2:.65)*s;
      let tail=lip;
      for(let n=1;n<=6;n++){
        const pos=pivot+(i===9?-1:1)*width*n/6;
        const halves=splitAt(tail,k,pos);
        if(i===9)halves.reverse();
        bands.push({polys:halves[0],pos});
        tail=halves[1];
      }
      bands.push({polys:tail});
      const track=k?[[t(.32),0],[t(.55),Q],[t(.84),Q],[t(.95),0]]
        :[[t(.37),0],[t(.46),Q],[t(.95),Q],[b,0]];
      p[i].spring={k,pivot,sign,root,bands,track,press:t(.7),seat:t(.8)};
    }
    rig.phases=[[a,'围合盒身'],[t(.37),'折入底翼'],[t(.73),'插入底舌'],[b,'底舌复位']];
    if(tube)rig.phases.push([p[4].track.slice(-2)[0][0],'预折上盖'],[1,'插入盖舌']);
    return true;
  }

  function springLip(panel,f,t,emit){
    const {k,pivot,sign,root,bands,track,press,seat}=panel.spring;
    const angle=sign*sample(track,t);
    const depth=panel.stack && t>=panel.stack.start?panel.stack.depth:0;
    emit({...f,innerLayer:depth},root);
    const release=track[3][0],entered=t>=release;
    if(!angle){
      const face=entered?{...f,innerLayer:k?3:4}:f;
      for(const band of bands)emit(face,band.polys);
      return;
    }
    const spread=1-ramp(t,press,seat)+ramp(t,track[2][0],release);
    const arc=angle*spread/(bands.length-1);
    const bend=(frame,pos,a)=>turn(frame,at(frame,k?[0,pos]:[pos,0]),k?f.u:f.v,a);
    let tip=bend(f,pivot,angle*(1-spread)+arc/2);
    for(const [i,{polys,pos}] of bands.entries()){
      emit(tip,polys,i+1);
      if(pos!==undefined)tip=bend(tip,pos,i===bands.length-2?arc/2:arc);
    }
  }

  function fitEndTucks(rig,windowed){
    const {panels:p,groups,sx,sy}=rig,Q=Math.PI/2;
    const parents=windowed?[1,2,3,-1,3,2,2,4,4,3,9,3,11]:[1,2,-1,2,0,4,1,3,0,1,3,0,2];
    if(p.length!==parents.length || groups.length!==1 || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.moves.length || q.rigid?.length ||
         (q.parent>=0 && (q.hinge.length!==4 || q.track.length<2))))return;
    const ends=windowed?[9,11]:[4],k=windowed?1:0,scale=k?sy:sx;
    if(ends.some(i=>Math.abs(p[i+1].rect[k+2]-Math.abs(p[i+1].hinge[k+2])-15*scale)>.001*scale))return;
    if(!windowed && !fitSnapBase(rig,'tube'))return;
    const base=groups[0].slice();
    base[4]=windowed?Q:Math.PI;
    rig.groups=[base];
    for(const q of p)q.track=q.track.map(([t,a])=>[t,Math.abs(Math.abs(a)-Q)<.02?Math.sign(a)*Q:a]);
    if(windowed){
      p[0].stack={start:.2,depth:1};
      rig.phases=[[.2,'围合盒身'],[.3,'折入左翼'],[.4,'插入左舌'],[.7,'预折右盖'],[.9,'折入右翼'],[1,'插入右舌']];
    }else{
      p[8].stack={start:p[3].track.slice(-1)[0][0],depth:1};
    }
    for(const i of ends){
      const lid=p[i],tab=p[i+1],h=tab.hinge;
      const l=Math.min(h[k],h[k]+h[k+2]),r=Math.max(h[k],h[k]+h[k+2]);
      const [left,rest]=splitAt(tab.fragments,k,l),[middle,right]=splitAt(rest,k,r);
      const ears=[shoulderBands(left,k,l,-1,scale),shoulderBands(right,k,r,1,scale)];
      const tr=lid.track,a=tr[tr.length-2][0],b=tr[tr.length-1][0],phase=v=>a+v*(b-a);
      const sign=k?-1:1,lead=sign*(Q+.15);
      lid.track=tr.slice(0,-1).concat([[phase(.85),sign*Q]]);
      tab.track=[[phase(-.7),0],[a,sign*Q],[phase(.42),sign*Q],[phase(.65),lead],[phase(.85),lead],[phase(.925),sign*Q]];
      tab.fragments=middle.concat(...ears.map(e=>e.bands.flat()));
      tab.endTuck={ears,middle,begin:phase(.1),ready:phase(.54),stop:phase(.925),end:b,vertical:windowed};
    }
  }

  // The base and cap are separate blanks. Panel 28 is the cap's assembly
  // pivot, not an extra score in the base. Fold the feet before the returns.
  function fitPastry(rig){
    const {panels:p,groups,sx,sy,s}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,1,1,0,6,7,6,6,0,11,12,0,14,15,28,17,18,19,18,18,25,25,17,25,26,0,28,29,17,31,32];
    if(groups.length!==1 || p.length!==parents.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==0 || q.rigid?.length ||
         (i && (q.hinge.length!==4 || !q.track.length)) || q.moves.length!==(i===28?2:0)))return;
    const lip=p[18].rect[3]-p[19].rect[3];
    if(lip<=0 || p[28].moves[1][3]!==-1)return;
    const base=groups[0].slice();
    base[4]=Q;base[5]=Math.PI;
    rig.groups=[base];
    for(const q of p)q.track=q.track.map(([t,a])=>[t,Math.round(a/Q)*Q]);
    for(const i of [3,8,20,27])p[i].track=[[.17,0],[.28,Q]];
    // On the 80 mm tray, opposite returns sweep overlapping arcs.
    p[2].track=[[4/7,0],[4.5/7,Math.PI]];
    p[7].track=[[4.5/7,0],[5/7,Math.PI]];
    p[28].moves=p[28].moves.map(move=>move.slice());
    p[28].moves[1][2]-=lip/s;
    for(const i of [4,5,9,10,21,22,23,24])p[i].stack={start:.428571,depth:1};
    for(const i of [2,7,12,15,19,26,29,32])p[i].stack={start:p[i].track.slice(-1)[0][0],depth:-2};
    for(const i of [3,8,20,27])p[i].stack={start:p[i-1].track.slice(-1)[0][0],depth:-1};
    rig.phases=[[1/7,'折入侧耳'],[3/7,'立起盒壁'],[4/7,'折入短衬'],[5/7,'折入长衬'],[6/7,'翻转上盖'],[1,'套入上盖']];
  }

  function fitCardDrawer(rig){
    const {panels:p,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,0,3,2,4,6,5,0,9,0,11,12,10,14,13,9,17,11,19,11,21,9,23,14,13,14,13,-1,29,29,31,32];
    if(rig.groups.length || p.length!==parents.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.moves.length || (q.parent>=0 && !q.track.length)) ||
       p[0].rigid?.length!==4 || ![9,11].every(i=>p[i].track.length===24))return;
    // Split the spare sleeve width between the return's rounded shoulder
    // and the sliding clearance. Keep the rim level and the liner vertical.
    const [x,,width]=p[0].rect,left=p[30].hinge[0],right=p[31].hinge[0];
    const shoulder=p[10].rect[2]-(p[5].rect[0]-x),room=(right-left-width)/2;
    if(shoulder<=0 || shoulder>=room || room>=p[9].rect[2])return;
    const tilt=Math.asin((shoulder+room)/2/p[9].rect[2]);
    for(const q of p)q.track=q.track.map(([t,a])=>{
      const exact=Math.round(a/Q)*Q;
      return [t,Math.abs(a-exact)<1e-6?exact:a];
    });
    for(const i of [9,11]){
      const sign=i===9?-1:1;
      p[i].track=p[i].track.map(([t,a])=>[t,a*(Q-tilt)/Q]);
      p[i+1].track=p[i+1].track.map(([t,a])=>[t,a?sign*(Q+tilt):0]);
    }
    p[0].rigid=p[0].rigid.map(row=>{
      const move=row.slice();
      if(move[8])move[8]=((left+right-width)/2-x)/sx;
      return move;
    });
    for(const i of [17,19,21,23])p[i].stack={start:.285714,depth:1};
    for(const i of [18,20,22,24])p[i].stack={start:.285714,depth:-2};
    for(const i of [26,28])p[i].stack={start:.446429,depth:-1};
    p[30].stack={start:.142857,depth:1};
    rig.phases=[[1/7,'围合外套'],[2/7,'立起抽屉'],[.446429,'折入短衬'],[5/7,'折入长衬'],[6/7,'对齐套口'],[1,'推入抽屉']];
  }

  // The cover is shorter than the inner tray. Roll the flexible front
  // flap over the front wall, retaining its full developed length.
  function fitHandleCover(rig){
    const {panels:p,groups,sx,sy,s}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,1,0,0,0,-1,7,8,9];
    if(groups.length!==2 || p.length!==parents.length || Math.abs(sx-sy)>1e-5 ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==(i<7?0:1) || q.rigid?.length || q.moves.length ||
         (q.parent>=0 && (q.hinge.length!==4 || q.track.length!==2))))return;
    const h=i=>p[i].rect[3],clear=.25*s,radius=3.5*s;
    const rise=h(10)-h(8)-(Q-1)*radius+clear;
    if(rise<=0 || rise>=h(9) || h(0)-h(9)+clear>=radius)return;
    const slope=Math.asin(rise/h(9));
    const g=rig.groups=groups.map(row=>{const copy=row.slice();copy[4]=-Q;return copy;});
    g[0][2]=g[1][2]+clear/sy;
    g[0][3]=g[1][3]+(p[0].rect[1]-p[7].rect[1]-clear)/s;
    for(const q of p)q.track=q.track.map(([t,a])=>[t,Math.sign(a)*Q]);
    p[9].track[1][1]=Q-slope;
    const count=12,step=(Q+slope)/count;
    p[10].track[1][1]=step/2;
    const roll=p[10].roll=[];
    let rest=p[10].fragments;
    for(let i=1;i<=count;i++){
      const y=p[10].hinge[1]-i*radius*step;
      const [low,high]=splitAt(rest,1,y);
      roll.push({polys:high,y,angle:i===count?step/2:step});
      rest=low;
    }
    roll.push({polys:rest});
    rig.phases=[[.49,'立起侧壁'],[.7,'围合内托'],[.91,'合上翻盖'],[1,'包合前盖']];
  }

  // Flatten the first return before turning the adjacent margin. The
  // corner beyond the next score must follow both folds at the seam.
  function fitDoors(rig,board){
    const {panels:all,groups,sx,sy}=rig,Q=Math.PI/2;
    if(all.length!==(board?69:68) || groups.length!==4 || Math.abs(sx-sy)>1e-5)return;
    const p=board?all.slice(0,25).concat(all.slice(26)):all;
    const parents=[-1,0,0,1,1,4,5,1,7,8,2,2,11,12,2,14,15,0,17,0,19,10,3,20,18,
      -1,25,26,25,28,25,30,31,32,33,32,31,36,37,36,25,40,41,42,43,42,41,46,47,46,
      41,50,42,52,46,54,31,56,32,58,36,60,63,64,-1,66,67,-1];
    if(p.some((q,i)=>q.parent!==parents[i]+(board && parents[i]>=25?1:0) ||
       q.g!==(i<25?0:i<62?1:i<65?2:3) || q.rigid?.length || (q.parent>=0 && q.hinge.length!==4)) ||
       (board && (all[25].parent!==0 || all[25].moves.length!==4)))return;
    const inset=p[23].rect[1]-p[0].rect[1],rim=p[3].rect[3];
    if(inset<=0 || inset>rim)return;
    const g=rig.groups=groups.map((row,i)=>{const copy=row.slice();copy[4]=i<2?-Q:Q;return copy;});
    const fold=(ids,x,y,a=Q)=>{for(const i of ids)p[i].track=[[x,0],[y,a]];};
    const tuck=(ids,x,y,depth)=>{
      fold(ids,x,y,Math.PI);
      for(const i of ids){
        p[i+1].track=[];
        for(const j of [i,i+1])p[j].stack={start:y,depth};
      }
    };
    fold([4,7,11,14],0,.06);
    fold([1,2],.06,.12);
    fold([17,19],.12,.18);
    for(const i of [4,7,11,14])p[i].stack={start:.18,depth:1};
    tuck([5,8,12,15],.18,.25,-2);
    const tilt=Math.acos(inset/rim);
    fold([21,22],.25,.31,Q-tilt);
    fold([3,10],.31,.37,Q+tilt);
    fold([23,24],.37,.43);
    fold([18,20],.43,.5);

    tuck([26,28,33,37,43,47],0,.08,-1);
    tuck([50,52,54,56,58,60],.08,.17,-3);
    fold([35,39,45,49],.17,.25,Math.PI);
    for(const i of [35,39,45,49])p[i].stack={start:.25,depth:-4};
    fold([32,36,42,46],.25,.42);
    // Form the L-shaped doors first. With the outer hinges still open,
    // the bottom corners stay on their own side of the centre plane.
    fold([31,41],.48,.72);
    fold([30,40],.72,1);
    // Only 362081 seats the hinge lining flush against the side wall.
    if(board)for(const i of [62,65])p[i].stack={start:1,depth:-1};
    fold([62,65],.35,.5,-Q);
    // Keep the two hinge strips clear of the end returns, then bring
    // them back to their original positions before raising the doors.
    const lift=p[27].rect[3]/sy+8;
    for(const i of [64,67]){
      g[p[i].g][2]+=lift;
      p[i].moves=[[.17,.29,lift,0,0,1,0]];
    }
    for(const [i,j] of [[34,58],[38,60],[44,52],[48,54]]){
      const owner=i+(board?1:0),h=p[j].hinge;
      const halves=splitAt(p[i].fragments,0,h[0]);
      const [main,corner]=i>40?halves.reverse():halves;
      const edge={h,track:[[.08,0],[.17,-Math.PI]]};
      p[i].sections=[{owner,polys:main,seat:.08,depth:-1},{owner,polys:corner,edge,seat:.17,depth:2}];
    }
    rig.phases=[[.18,'立起内托'],[.5,'折入包边'],[.72,'放入内托'],[1,'合拢双门']];
  }

  // Two versions of the peaked magnetic cover share the outer sheet
  // and the three-sided tray. Only one has a full inner floor.
  function fitPeaked(rig,partial){
    const {panels:all,groups,s,sx,sy}=rig,Q=Math.PI/2;
    const offset=partial?4:0;
    if(all.length!==53+offset || groups.length!==4 || Math.abs(sx-sy)>1e-5)return;
    const p=all.slice(0,27).concat(all.slice(27+offset));
    const parents=[1,2,-1,4,5,9,5,8,9,13,9,12,13,-1,13,16,17,13,17,20,21,17,21,
      24,25,26,-1,29,30,33,33,33,31,38,33,34,37,38,43,38,39,42,43,48,43,44,47,48,-1,48,49,48,51];
    if(all.some((q,i)=>q.rigid?.length || (q.parent>=0 && q.hinge.length!==4) ||
       q.g!==(i<3?0:i<23?1:i<27+offset?2:3)) ||
       p.some((q,i)=>q.parent!==(partial && i===26?27:parents[i]+(parents[i]>=27?offset:0))) ||
       (partial && (all[27].parent!==28 || all[28].parent!==29 || all[29].parent!==-1 || all[30].parent!==29)))return;
    // Sheet height can round independently. Identify scores in the
    // original millimetres of each axis before computing the assembly.
    const close=(value,mm)=>Math.abs(value/sy-mm)<1e-4;
    if(!close(p[48].rect[3],109) || !close(p[13].rect[3],42.7) || Math.abs(p[9].rect[2]/sx-104.7)>1e-4 ||
       !close(p[43].rect[3],47) || !close(p[24].hinge[1]-p[23].hinge[1],partial?Math.SQRT2:105))return;
    const g=rig.groups=groups.map(row=>{const copy=row.slice();copy[4]=Math.round(copy[4]/Q)*Q;return copy;});
    const fold=(ids,x,y,a=Q)=>{for(const i of ids)p[i].track=[[x,0],[y,a]];};
    const layer=(ids,start,depth)=>{for(const i of ids)p[i].stack={start,depth};};
    g[3][6]=Math.PI;
    const lift=72,level=-21.2,origin=p[13].rect[1]/s+p[13].rect[3]/s+level;
    const spine=p[43].rect[3]/s,back=-p[48].rect[3]/(2*s);
    g[1][2]=g[0][2]=origin+lift;
    g[0][3]=-p[9].rect[2]/(2*s)-24;
    const lower=[.46,.62,lift,0,1,0,0];
    p[13].moves=[lower];
    p[2].moves=[[.34,.45,24,0,0,-1,0],lower];
    fold([1,4,8,12,16,20],0,.1,Math.PI);
    for(const i of [0,3,7,11,15,19,29,30,52])p[i].track=[];
    fold([5],.1,.18,-Q);
    fold([21],.1,.18);
    fold([9],.18,.32,-Q);
    fold([17],.18,.32);
    fold([6,14,22],.32,.38,-Q);
    fold([10,18],.38,.44,-Q);
    layer([3,4,7,8,11,12,15,16,19,20],.1,-1);
    layer([0,1],.1,-1);
    layer([2],.45,-3);
    layer([6,14,22],.38,1);

    // The two diagonal flaps fold on the outside scores and meet at
    // the apex. Their narrow supporting strips share the centre edge.
    fold([51],0,.09,-Math.PI);
    fold([27,28],0,.09,Math.PI);
    layer([27,28,51],.09,-1);
    for(const [i,j,sign] of [[31,32,-1],[34,35,1],[37,36,-1],[39,40,1],
                             [42,41,-1],[44,45,1],[47,46,-1],[49,50,1]]){
      fold([i],.09,.24,sign*Math.PI);
      p[j].track=[];
      layer([i,j],.24,-3);
    }
    const [x,,w]=p[48].rect,owner=52+offset;
    const [left,rest]=splitAt(p[52].fragments,0,x),[middle,right]=splitAt(rest,0,x+w);
    const end=(i,polys,sign)=>({owner,polys,seat:.24,depth:2,
      edge:{h:p[i].hinge,track:[[.09,0],[.24,sign*Math.PI]]}});
    p[52].sections=[{owner,polys:middle,seat:.09,depth:-1},end(47,left,1),end(49,right,-1)];
    fold([43],.64,.76);
    fold([38],.76,.91);
    fold([33],.91,1);

    const [u,,width]=p[23].rect;
    if(!partial){
      g[2]=[u/s,-width/(2*s),level+20,back+2-p[25].hinge[1]/s,Q,0,0];
      p[26].moves=[[.25,.42,20,0,0,1,0]];
      fold([25],.64,.76,-Q);
      fold([24],.76,.91,-Q);
      fold([23],.91,1,-Q);
      layer([26],.62,-2);
    }else{
      g[2]=[u/s,-width/(2*s),g[3][2]+28,back-spine-all[27].hinge[1]/s,Q,0,0,0,g[3][2],back];
      all[26].moves=[];
      all[29].moves=[[.25,.42,28,0,0,1,0],[.64,.76,Q,1,0,0,1]];
      for(const i of [23,25,26,28])all[i].track=[];
      all[30].track=[[0,0],[.18,Math.PI]];
      all[27].track=[[.76,0],[.91,-Q]];
      all[24].track=[[.91,0],[1,-Q]];
      for(let i=23;i<=30;i++)all[i].stack={start:.42,depth:i===30?4:-5};
    }
    rankBlanks(rig);
    rig.phases=[[.24,'折入包边'],[.46,'围合内框'],[.64,'放入内框'],[.76,'立起书脊'],[.91,'合上翻盖'],[1,'扣合尖盖']];
  }

  // The jacket and inner paper have the same distance between spine
  // and flap scores. Laminate while open, then turn about common axes.
  function fitBookCover(rig,short){
    const {panels:p,groups,s,sx,sy}=rig,Q=Math.PI/2;
    const parents=[1,2,3,4,5,6,-1,8,11,10,11,16,11,12,15,16,21,16,17,20,21,26,21,22,25,26,-1,26,27,26,29]
      .concat(short?[33,35,36,37,36,41,36,39,40,41,-1,41,42,43,46,41,46,45,46,47,49]:
        [-1,35,32,37,38,39,38,44,38,42,40,43,44,-1,44,45,46,47,50,44,50,49,50,51,53,55]);
    const root=short?41:44,trayGroup=short?2:3;
    if(groups.length!==trayGroup+1 || Math.abs(sx-sy)>1e-5 || p.length!==parents.length ||
       p.some((q,i)=>q.parent!==parents[i] || q.g!==(i<7?0:i<31?1:i===31?2:trayGroup) ||
         q.rigid?.length || (q.parent>=0 && (!q.track.length || q.moves.length || q.hinge.length!==4))) ||
       (!short && p[31].moves.length!==1) || p[root].moves.length!==1 || Math.abs(p[4].hinge[1]-p[1].hinge[1]-p[16].rect[3])>1e-4)return;
    const order=short?[35,37,45,47,36,46,40,42,32,34,48,50,31,51,33,49,38,43,39,44]:
      [37,39,49,51,38,50,43,45,34,36,52,54,32,55,35,53,40,47,42,46];
    const rim=p[order[14]].rect[3],setback=p[order[16]].rect[1]-p[root].rect[1];
    if(setback<=0 || setback>rim+1e-5)return;
    const turn=(i,x,y,a)=>{p[i].track=[[x,0],[y,a]];};
    const g=rig.groups=groups.slice();
    const [x,y,w,d]=p[26].rect,level=g[1][2],back=-d/(2*s),spine=p[21].rect[3]/s;
    const raise=spine*2.7+25,drop=spine+10;
    g[1]=[0,(x+w/2)/s,level,back-y/s,-Q,0,Math.PI];
    p[26].moves=[];
    g[0]=[0,-p[3].rect[2]/(2*s),level+raise,back-spine-p[4].hinge[1]/s,Q,0,0,0,level,back];
    p[6].moves=[[.43,.62,raise,0,0,1,0],[.64,.76,Q,1,0,0,1]];
    for(const i of [0,2,3,5])p[i].track=[];
    for(let i=0;i<7;i++)p[i].stack={start:.62,depth:-3};
    turn(4,.76,.91,-Q);
    turn(1,.91,1,-Q);
    turn(21,.64,.76,Q);
    turn(16,.76,.91,Q);
    turn(11,.91,1,Q);

    // Roll both scores through 90 degrees, then flatten the continuous
    // return onto the printed sheet so its transverse folds stay joined.
    function edge(i,j,start,end,depth){
      const a=Math.sign(p[i].track[p[i].track.length-1][1])*Q;
      turn(i,start,end,2*a);
      p[j].track=[[start,0],[(start+end)/2,a],[end,0]];
      for(const k of [i,j])p[k].stack={start:end,depth};
    }
    edge(8,7,0,.09,-1);
    edge(29,30,0,.09,-1);
    for(const i of [10,15,20,25]){
      edge(i,i-1,.09,.24,-2);
      edge(i+2,i+3,.09,.24,-2);
    }

    // Form the tray clear of the jacket. Its board must descend after
    // the liners have turned in, and before the spine starts rising.
    const tr=p[root].rect,dir=g[trayGroup][6]?-1:1;
    const seat=g[trayGroup][2]-p[root].moves[0][2];
    g[trayGroup]=[0,-dir*(tr[0]+tr[2]/2)/s,seat+drop,dir*(tr[1]+tr[3]/2)/s,-Q,0,dir<0?Math.PI:0];
    p[root].moves=[[.44,.62,drop,0,0,-1,0]];
    if(!short){
      const board=p[31],[x,,w,d]=board.rect;
      const gap=g[2][2]-board.moves[0][2]-seat;
      g[2]=[x/s,-w/(2*s),seat+drop+raise,-d/(2*s),Q,0,0];
      board.moves=[[.44,.64,drop+raise-gap,0,0,1,0]];
      for(const i of [33,41,48,56])turn(i,.165,.22,-Q);
    }
    const tilt=Math.acos(Math.min(1,setback/rim));
    function batch(ids,n,angle=Q){
      for(const j of ids){
        const i=order[j],track=p[i].track;
        turn(i,n*.055,(n+1)*.055,Math.sign(track[track.length-1][1])*angle);
      }
    }
    batch([0,1,2,3],0);
    batch([4,5],1);
    batch([6,7],2);
    batch([8,9,10,11],3,Math.PI);
    batch([12,13],4,Q-tilt);
    batch([14,15],5,Q+tilt);
    batch([16,17],6);
    batch([18,19],7);
    for(const i of order.slice(0,4))p[i].stack={start:.165,depth:1};
    for(const i of order.slice(8,12))p[i].stack={start:.22,depth:-2};
    rankBlanks(rig);
    rig.phases=[[.24,'折入包边'],[.44,'收拢内托'],[.64,'贴合内衬'],[.76,'立起书脊'],[.91,'合上翻盖'],[1,'扣合前盖']];
  }

  // Matched lid and base. The end returns run right up to the long
  // liners. Use the measured inset rather than overlapping their corners.
  function fitLiddedPair(rig){
    const {panels:p,groups:g,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,0,1,3,1,5,6,1,8,9,2,11,2,13,14,2,16,17,0,19,20,0,22,23];
    const both=parents.concat(parents.map(i=>i<0?i:i+25));
    if(!drawerLayout(rig,both,25,-Q,Q) || p[25].moves[0][0]!==.75)return;
    for(const j of [0,25]){
      if(Math.abs(p[j+3].rect[3]-2.1*sy)>1e-4 ||
         Math.abs(p[j+21].rect[1]-p[j].rect[1]-1.381*sy)>1e-4)return;
    }
    rig.groups=g.map((row,i)=>{const copy=row.slice();copy[4]=i?Q:-Q;return copy;});
    for(const j of [0,25]){
      const a=p.slice(j,j+25),step=.75/8;
      const fold=(ids,n,v=Q)=>{for(const i of ids)a[i].track=[[n*step,0],[(n+1)*step,v]];};
      const rim=a[3].rect[3],tilt=Math.acos((a[21].rect[1]-a[0].rect[1])/rim);
      fold([5,8,13,16],0);
      fold([1,2],1);
      fold([19,22],2);
      fold([6,9,14,17],3,Math.PI);
      for(const i of [7,10,15,18])a[i].track=[[3*step,0],[3.5*step,Q],[4*step,0]];
      fold([4,12],4,Q-tilt);
      fold([3,11],5,Q+tilt);
      fold([21,24],6);
      fold([20,23],7);
      for(const i of [5,8,13,16])a[i].stack={start:3*step,depth:1};
      for(const i of [6,7,9,10,14,15,17,18])a[i].stack={start:4*step,depth:-2};
      for(const i of [4,12]){
        // The shallow 36601204 cap has about 0.28 mm left over.
        // Carry the free edge along the ceiling instead of past it.
        const panel=a[i],h=panel.hinge.slice();
        const reach=a[1].rect[3]-rim*Math.sin(tilt);
        if(reach>=panel.rect[3])continue;
        h[1]-=Math.sign(h[2])*reach;
        const parts=splitAt(panel.fragments,1,h[1]);
        if(h[2]>0)parts.reverse();
        const foot={h,track:[[4*step,0],[5*step,-Q]]},owner=i+j;
        panel.sections=[{owner,polys:parts[0]},{owner,polys:parts[1],foot,seat:6*step,depth:-1}];
      }
    }
    rig.phases=[[.09375,'折入侧耳'],[.28125,'立起盒壁'],[.375,'收拢包边'],[.75,'折入内衬'],[1,'套入上盖']];
  }

  // Lead the seam into the space behind the wall. From the instant
  // the tip reaches the opening, counter-rotate to keep the lip upright.
  function foldSeam(lip,bottom,start,end){
    const Q=Math.PI/2,lead=Math.asin(lip.rect[3]/bottom.rect[3]);
    bottom.track=[[start,0],[end,Q]];
    lip.track=[[start,0],[end-(end-start)*lead/Q,Q+lead],[end,Q]];
  }

  // Short tray liners and a moving sleeve, without a loose lining board.
  function fitJewelDrawer(rig){
    const {steps,groups:g,panels:p,sx,sy}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,2,0,4,5,0,7,8,7,7,10,11,0,14,15,14,14,17,18,
      -1,21,22,21,21,24,22,23,23,23,22,21,24,30,31,32,33];
    if(steps!==6 || !drawerLayout(rig,parents,21,-Q,Q) || p[21].moves[0][0]<=.74)return;
    const setback=p[3].rect[1]-p[0].rect[1],rim=p[8].rect[3];
    if(Math.abs(setback-2*sy)>1e-4 || Math.abs(rim-2.5*sy)>1e-4 ||
       p[29].rect[3]<=0 || p[29].rect[3]>=p[23].rect[3] ||
       ![30,32].every(i=>Math.abs(p[i].rect[2]-2.5*sx)<1e-4 && p[i].hinge[3]>0))return;
    const turn=(ids,x,y,v=Q)=>{for(const i of ids)p[i].track=[[x,0],[y,v]];};
    rig.groups=g.map((row,i)=>{const copy=row.slice();copy[4]=i?Q:-Q;return copy;});
    turn([30,31,32,33,34,35,36,37],0,.1);
    for(const i of [30,32])miter(p[i],p[i+4],true);
    turn([26,27,28],.1,.2,Math.PI);
    turn([22],.2,.32);
    foldSeam(p[29],p[23],.2,.46);
    // The 20 mm lip bridges the 0.6 mm difference in side heights.
    // Leave room for the bottom corner until it has passed the return.
    p[24].track=[[.2,0],[.32,Q-.002],[.46,Q-.002],[.5,Q]];
    turn([25],.5,.65);
    for(const i of [26,27,28])p[i].stack={start:.2,depth:-2};
    for(const i of [31,33])p[i].stack={start:.1,depth:2};
    p[29].stack={start:.5,depth:1};

    // Seat the long returns at the actual setback of the short ones.
    const tilt=Math.acos(setback/rim);
    turn([10,11,17,18],.18,.25);
    turn([7,14],.25,.32);
    turn([1,4],.32,.39);
    turn([12,13,19,20],.39,.46,Math.PI);
    turn([9,16],.46,.55,Q-tilt);
    turn([8,15],.55,.65,Q+tilt);
    turn([3,6],.65,.74);
    turn([2,5],.74,p[21].moves[0][0]);
    for(const i of [10,11,17,18])p[i].stack={start:.39,depth:1};
    for(const i of [12,13,19,20])p[i].stack={start:.46,depth:-2};
    rig.phases=[[.1,'折入套口'],[.2,'收拢粘边'],[.39,'立起盒壁'],[.5,'围合外套'],
      [.65,'合上端盖'],[p[21].moves[0][0],'折入内衬'],[1,'套合抽屉']];
  }

  // Require the same two blanks and hinge graph before interpreting the
  // corner cuts. Keep the source travel of the moving blank.
  function drawerLayout({groups,panels,sx,sy},parents,second,firstAngle,secondAngle){
    return groups.length===2 && Math.abs(sx-sy)<1e-5 &&
      groups.every((row,i)=>row.length===7 && Math.abs(row[4]-(i?secondAngle:firstAngle))<1e-5 && !row[5] && !row[6]) &&
      panels.length===parents.length && panels.every((q,i)=>q.parent===parents[i] && q.g===+(i>=second) &&
        !q.rigid?.length && (q.parent<0 || q.hinge.length===4) && q.moves.length===(i===second?1:0));
  }

  // 603651 has eight L-shaped paper margins. Each diagonal slit divides
  // two narrow strips carried by different walls, not one rigid corner.
  function fitHardDrawer(rig,lines){
    const {panels:p,groups:g,s,steps}=rig,Q=Math.PI/2;
    const parents=[-1,0,1,1,0,4,4,0,0,-1,9,10,10,10,9,14,14,14,9,18,9,20];
    if(steps!==4 || !drawerLayout(rig,parents,9,Math.PI,-Q) || p[9].moves[0][0]<=.61)return;
    const corners=[];
    for(const [i,across] of [[2,7],[3,8],[5,7],[6,8],[12,18],[13,20],[16,18],[17,20]]){
      const [x,y]=p[i].hinge;
      // The lower slit endpoints differ from the score by 0.0036 mm.
      const near=([u,v])=>Math.hypot(u-x,v-y)<.005*s;
      const slit=lines.find(({type,ps})=>type==='cut' && ps.length===2 &&
        ps.some(([q])=>near(q)) && ps.some(([[u,v]])=>Math.abs(u-x)>.1*s && Math.abs(v-y)>.1*s));
      if(!slit)return;
      const [u,v]=slit.ps.find(([q])=>!near(q))[0];
      const alongX=[],alongY=[];
      for(const poly of p[i].fragments){
        const side=poly.map(([a,b])=>(b-y)/(v-y)-(a-x)/(u-x));
        if(Math.min(...side)<-1e-5 && Math.max(...side)>1e-5)return;
        (Math.max(...side)>1e-5?alongY:alongX).push(poly);
      }
      if(!alongX.length || !alongY.length)return;
      corners.push({i,across,x,y,dx:Math.sign(u-x),dy:Math.sign(v-y),alongX,alongY});
    }
    const walls=[[1,-1,0],[4,1,0],[7,1,1],[8,-1,1],[10,-1,0],[14,1,0],[18,1,1],[20,-1,1]];
    if(walls.some(([i,,k])=>i>9 && p[i+1].rect[2+k]<=p[i].rect[2+k]))return;
    rig.groups=g.map((row,i)=>{const copy=row.slice();copy[4]=i?-Q:Math.PI;return copy;});
    const returns=new Map();
    for(const [i,sign,k] of walls){
      p[i].track=k?[[.35,0],[.48,sign*Q]]:[[.2,0],[.35,sign*Q]];
      if(i<9)continue;
      // The liner is longer than the wall. Wrap only that surplus onto
      // the floor, beginning the bend before the liner starts descending.
      const [start,end]=k?[.61,p[9].moves[0][0]]:[.48,.61];
      const liner=p[i+1],h=liner.hinge.slice(),dir=Math.sign(h[k]-p[i].hinge[k]);
      liner.track=[[start,0],[end,sign*Math.PI]];
      h[k]+=dir*p[i].rect[2+k];
      const foot={h,track:[[start,0],[(start+end)/2,-sign*Q]]};
      function wrap(polys,edge){
        const halves=splitAt(polys,k,h[k]);
        const [body,tip]=dir<0?halves.reverse():halves;
        // On the floor, the second pair lies over the first. Use the
        // same bends on the margin and the liner along their shared edge.
        const layer=k?4:2,owner=i+1;
        return [{owner,polys:body,edge,seat:end,depth:edge?2:-3},
          {owner,polys:tip,edge,foot,seat:end,depth:edge?layer-1:-layer}];
      }
      returns.set(i,wrap);
      liner.sections=wrap(liner.fragments);
    }
    for(const {i,across,x,y,dx,dy,alongX,alongY} of corners){
      const tray=i>9,parts=p[i].sections=[];
      const side={h:[x,y,1,0],track:[[.1,0],[.2,-dy*(tray?Math.PI:Q)]]};
      const end={h:[x,y,0,1],track:[[0,0],[.1,dx*Math.PI]]};
      for(const [owner,k,polys,edge] of [[p[i].parent,0,alongX,side],[across,1,alongY,end]]){
        if(!tray){
          parts.push({owner,polys,edge,seat:.48,depth:k?-1:2});
          continue;
        }
        const crease=p[owner+1].hinge[k];
        const halves=splitAt(polys,k,crease);
        const [wall,lining]=crease<p[owner].hinge[k]?halves.reverse():halves;
        parts.push({owner,polys:wall,edge,seat:.2,depth:-1},...returns.get(owner)(lining,edge));
      }
    }
    rig.phases=[[.2,'收拢包边'],[.35,'立起侧壁'],[.48,'围合盒身'],[.61,'折入侧衬'],
      [p[9].moves[0][0],'内衬贴底'],[1,'推入抽屉']];
  }

  // Sleeve, tray and separate lining board. The perfume carton lays
  // the same three blanks out in reverse order on the source sheet.
  function fitDrawer(rig,offset){
    const {panels:p,groups:g,sx,sy,steps}=rig,Q=Math.PI/2;
    if(steps!==4 || p.length!==43 || g.length!==3 || Math.abs(sx-sy)>1e-5)return;
    const tray=offset?1:17,board=p[offset?0:42];
    const a=p.slice(offset,offset+17),b=p.slice(tray,tray+25);
    const matches=(base,group,parents)=>parents.every((parent,i)=>{
      const q=p[base+i];
      return q.parent===(parent<0?-1:base+parent) && q.g===group && (!q.rigid?.length) &&
        (parent<0 || q.hinge.length===4) && q.moves.length===(q===board || q===b[0]?1:0);
    });
    if(!matches(offset,offset?2:0,[3,0,-1,2,2,0,3,2,1,2,3,0,1,9,10,11,12]) ||
      !matches(tray,1,[-1,0,1,2,3,0,5,6,7,0,9,10,11,0,13,14,15,1,17,1,19,5,21,5,23]) ||
      !matches(offset?0:42,offset?0:2,[-1]))return;
    const near=(x,y)=>Math.abs(x-y)<1e-4;
    const travel=b[0].moves[0][2];
    if(g.some((row,i)=>!near(row[4],i===1?-Q:Q) || row[5] || row[6]) ||
      ![b[0],board].every(q=>near(q.moves[0][2],travel) && q.moves[0][3]===-1))return;
    const tall=a[1].rect[3],short=a[3].rect[3],depth=a[0].rect[3],run=depth-a[12].rect[2];
    const setback=b[11].rect[1]-b[0].rect[1],rim=b[2].rect[3];
    if(!near(tall-short,.6*sy) || run<=0 || !near(setback,2*sy) || !near(rim,2.5*sy) ||
      ![9,11].every(i=>near(a[i].rect[2],2.5*sx) && a[i].hinge[3]>0 && a[i+4].hinge[3]>0))return;

    // Form the opening before wrapping the sleeve. At contact the height
    // of the long side obeys tall*cos(pitch) = short + run*sin(pitch).
    const pitch=Math.atan2(tall,run)-Math.asin(short/Math.hypot(run,tall));
    const turn=(q,x,y,v=Q)=>{q.track=[[x,0],[y,v]];};
    for(let i=9;i<=16;i++)turn(a[i],0,.08);
    for(const i of [9,11])miter(a[i],a[i+4],true);
    for(const i of [6,8])turn(a[i],.08,.12);
    for(const i of [5,7])turn(a[i],.12,.16);
    turn(a[0],.16,.25,-Q+pitch);
    turn(a[1],.16,.22);
    // The deep sleeve needs a little more lead for the seam to enter.
    turn(a[3],tall>depth/2 ? .19 : .16,.25);
    turn(a[4],.16,.25);
    for(const i of [6,8])a[i].stack={start:.16,depth:2};
    a[7].stack={start:.16,depth:1};
    for(const i of [10,12])a[i].stack={start:.08,depth:2};

    // Incline the long rim to the actual setback of the short liner.
    // Its two bends add to 180 degrees, leaving the lining upright.
    const tilt=Math.acos(setback/rim);
    const fold=(ids,step,angle=Q)=>{
      for(const i of ids)turn(b[i],.2+step*.0525,.2+(step+1)*.0525,angle);
    };
    fold([17,19,21,23],0);
    fold([1,5],1);
    fold([9,13],2);
    fold([4,8,12,16],3,-Q);
    fold([18,20,22,24],3,Math.PI);
    fold([3,7],4,Q-tilt);
    fold([2,6],5,Q+tilt);
    fold([11,15],6);
    fold([10,14],7);
    for(const i of [17,19,21,23])b[i].stack={start:b[9].track[1][0],depth:1};
    for(const i of [18,20,22,24])b[i].stack={start:b[i].track[1][0],depth:-2};

    // Stage the flat tray beyond the unfolded sleeve mouth. Its board
    // waits above the raised liners, then travels with the tray.
    const groups=rig.groups=g.map(row=>row.slice());
    for(const row of groups)row[4]=Math.sign(row[4])*Q;
    const lip=a[13].rect;
    const right=g[a[2].g][1]+(lip[0]+lip[2])/sx-g[a[2].g][0];
    const extra=right+rim/sy-g[b[0].g][1];
    for(const q of [b[0],board]){
      groups[q.g][1]+=extra;
      q.moves=[[.75,1,travel+extra,-1,0,0,0]];
    }
    const lift=2*b[1].rect[3]/sy+12;
    groups[board.g][2]+=lift;
    board.moves.unshift([.62,.75,lift,0,0,1,0]);
    rig.phases=[[.08,'折入套口'],[.25,'围合外套'],[.41,'立起抽屉'],[.62,'折入内衬'],[.75,'放入底板'],[1,'推入抽屉']];
  }

  // Two opposite sleeves. Match the second blank by role, since its
  // opening is on the left and its source faces are numbered in reverse.
  function fitSlidePair(rig){
    const {panels:p,groups:g,sx,sy,steps}=rig,Q=Math.PI/2;
    if(steps!==4 || p.length!==34 || g.length!==2 || Math.abs(sx-sy)>1e-5)return;
    const parents=[2,2,8,2,3,8,8,6,12,12,12,10,-1,14,12,14,15,
      20,19,20,24,20,23,24,28,24,27,28,-1,28,31,32,28,32];
    if(p.some((q,i)=>q.parent!==parents[i] || q.g!==(i<17?0:1) || q.rigid?.length ||
       (q.parent>=0 && q.hinge.length!==4) || q.moves.length!==(q.parent<0?2:0)) ||
       g.some(row=>row.length!==10 || Math.abs(row[4]+Q)>1e-5))return;
    const inner=[17,21,20,19,18,25,23,22,24,29,27,26,28,33,32,31,30].map(i=>p[i]);
    if([p,inner].some(([lip,,bottom])=>!(lip.rect[3]>0 && lip.rect[3]<bottom.rect[3])))return;
    rig.groups=g.map(row=>{const local=row.slice();local[4]=-Q;return local;});
    for(const [q,d] of [[p,1],[inner,-1]]){
      const [lip,end,bottom,r1,t1,ear,r2,t2,wall,cap,r3,t3,,tab,side,r4,t4]=q;
      const turn=(panel,x,y,v=Q)=>{panel.track=[[x,0],[y,v]];};
      for(const f of [r1,r2,r3,r4,t1,t2,t3,t4])turn(f,0,.12,Q*d);
      for(const f of [end,ear,tab])turn(f,.15,.24,-Q*d);
      turn(wall,.25,.36);
      foldSeam(lip,bottom,.25,.5);
      // Leave about 0.1 mm at the mouth for the returning bottom corner.
      const open=-Q+.001;
      side.track=[[.25,0],[.36,open],[.5,open],[.56,-Q]];
      turn(cap,.56,.75,-Q*d);
      miter(r1,t1,true);
      miter(r3,t3,true);
      for(const f of [r2,r4])f.stack={start:.12,depth:2};
      for(const f of [ear,tab])f.stack={start:.5,depth:2};
      end.stack={start:.5,depth:1};
      lip.stack={start:.56,depth:1};
    }
    rig.phases=[[.12,'折入套口'],[.25,'收拢侧耳'],[.56,'围合盒身'],[.75,'合上端盖'],[1,'推入抽屉']];
  }

  // Four blanks: two trays and two L-shaped halves of a collar. Only
  // apply the schedule to this partition, including the narrow rim folds.
  function fitCollar(rig){
    const {panels:p,groups:g,sx,sy,steps}=rig;
    if(steps!==4 || p.length!==56 || g.length!==4 || Math.abs(sx-sy)>1e-5)return;
    const parents=[-1,0,1,2,0,4,5,0,7,8,7,10,7,12,0,14,15,14,17,14,19];
    const expected=parents.concat(parents.map(i=>i<0?i:i+21),[-1,42,42,44,42,46,44,48,-1,50,50,52,51,54]);
    if(p.some(({parent,hinge,rigid,moves,g},i)=>parent!==expected[i] ||
      g!==(i<21?0:i<42?1:i<50?2:3) || rigid?.length ||
      (parent>=0 && hinge.length!==4) || moves.length!==(i===0||i===21?1:0)))return;
    const Q=Math.PI/2,near=(a,b)=>Math.abs(a-b)<1e-4;
    const rims=[8,15,29,36,46,52];
    for(const i of rims){
      const [x,,w,h]=p[i].rect,[u,v,dx,dy]=p[i].hinge;
      if(!near(Math.abs(dx),w) || dy || !near(u,dx>0?x:x+w) ||
        !near((v-p[i+1].hinge[1])*Math.sign(dx),h) || h<=0 || w<=2*h)return;
    }
    // Align the ends where the two glue ears land. Work on local
    // group transforms only, leaving the shared sheet and tracks intact.
    const right=g[2][1]-(p[42].rect[0]/sx-g[2][0]);
    const x=right-((p[50].rect[0]+p[50].rect[2])/sx-g[3][0]);
    const gap=g[3][3]-g[2][3]-p[44].rect[2]/sx;
    if(!near(g[3][1]-x,.03) || !near(gap,.15) ||
      !near(p[44].rect[2],p[51].rect[2]) || !near(g[2][6],Math.PI) || !near(g[3][4],Math.PI))return;
    rig.groups=g.map(row=>row.slice());
    rig.groups[2][6]=rig.groups[3][4]=Math.PI;
    rig.groups[3][1]=x;
    const turn=(i,a,b,angle=Q)=>{p[i].track=[[a,0],[b,angle]];};
    for(const base of [0,21]){
      // Raise the short walls first. The long walls carry the already
      // folded ears along the inside of the walls as the rims meet.
      for(const i of [1,4])turn(base+i,.1,.24);
      for(const i of [2,3,5,6])turn(base+i,.18,.43);
      for(const i of [7,14])turn(base+i,.26,.5);
      for(const i of [8,9,10,12,15,16,17,19])turn(base+i,0,.25);
      for(const i of [11,13,18,20])turn(base+i,0,.25,Math.PI);
      // The doubled tips face the opposite way from the side ears.
      for(const i of [2,5])p[base+i].stack={start:.5,depth:2};
      for(const i of [10,12,17,19])p[base+i].stack={start:.25,depth:1};
      for(const i of [11,13,18,20])p[base+i].stack={start:.25,depth:-2};
    }
    // The short returns sweep just past the opposite wall. Close the
    // remaining gap after both bends, then wrap the outer glue tabs.
    for(const i of [46,47,48,49,52,53,54,55])turn(i,0,.2);
    for(const i of [44,51])turn(i,.2,.37);
    p[50].moves=[[.37,.4,gap,0,0,1,0]];
    for(const i of [43,45])turn(i,.4,.5);
    for(const i of [50,51])p[i].stack={start:.5,depth:1};
    for(const i of [48,54])p[i].stack={start:.37,depth:2};
    for(const i of rims)miter(p[i],p[i+1]);
    rig.phases=[[.2,'折入包边'],[.4,'围框合拢'],[.5,'包合粘口'],[.75,'套入底托'],[1,'合上盒盖']];
  }

  // Fold the existing surplus under each corner. A diagonal on the
  // rim meets a vertical bend on the lining at the original score.
  // The sheet is split for the preview only, without adding any cuts.
  function miter(rim,liner,vertical=false){
    // Use a local frame with X along the rim, Y across its width.
    const local=(polys,k)=>vertical ? polys.map(q=>q.map(([x,y])=>[k*y,-k*x])) : polys;
    const u=vertical?1:0,lo=rim.rect[u],hi=lo+rim.rect[u+2];
    const across=p=>vertical?-p.hinge[0]:p.hinge[1];
    const y=across(rim),dir=-Math.sign(rim.hinge[u+2]*rim.track[1][1]),edgeY=across(liner);
    const width=dir*(edgeY-y);
    let top=local(rim.fragments,1),inside=local(liner.fragments,1);
    rim.miter=[];
    liner.miter=[];
    for(const side of [1,-1]){
      const x=side===1?lo:hi,edge=x+side*width;
      const shear=(polys,k)=>polys.map(poly=>poly.map(([u,v])=>[u+k*side*dir*(v-y),v]));
      const halves=splitAt(shear(top,-1),0,x);
      const along=splitAt(inside,0,edge);
      const j=side===1?0:1;
      top=shear(halves[1-j],1);
      inside=along[1-j];
      const band=(x,y,polys,dir)=>({side,pivot:vertical?[-y,x]:[x,y],dir,vertical,polys:local(polys,-1),track:liner.track});
      rim.miter.push(band(x,y,shear(halves[j],1),dir));
      liner.miter.push(band(edge,edgeY,along[j]));
    }
    rim.fragments=local(top,-1);
    liner.fragments=local(inside,-1);
  }

  // Three tiny returns in the tube blank were split diagonally between
  // the lid and wall. Keep the original polygons on their side of each
  // vertical cut, then split the two side walls at the wing hinges.
  function fitTubeCorners(p){
    const [left,top]=p[1].hinge, right=p[2].hinge[0],back=p[3].hinge[0];
    const bottom=p[11].hinge[1];
    const [a,rest]=splitAt(p[5].fragments,0,left);
    const [upper,b]=splitAt(rest,0,right);
    const [c,lower]=splitAt(p[7].fragments,0,back);
    if([a,b,c,upper,lower].some(part=>!part.length))return;
    const [near,wall]=splitAt(p[1].fragments.concat(p[12].fragments,a),1,top);
    const [far,side]=splitAt(p[2].fragments.concat(p[10].fragments,b),1,top);
    const [other,under]=splitAt(side.concat(p[11].fragments,c),1,bottom);
    if([near,wall,far,other,under].some(part=>!part.length))return;
    for(const [i,polys] of [[1,wall],[2,other],[5,upper],[7,lower],[10,far],[11,under],[12,near]])
      p[i].fragments=polys;
  }

  // Follow the two short cuts from the ends of the original tuck score.
  // Only the material below the slit belongs to the lid. The rounded ends
  // remain on the springing shoulders. Each band uses the original sheet UV.
  function fitSlitTuck(p,lines,s,sy,index,rimWidth=0){
    const lid=p[index],tab=p[index+1],rim=rimWidth?p[index-1]:null;
    const [x0,y,w]=tab.hinge, width=(8+2*rimWidth)*s;
    const near=(a,b)=>Math.abs(a-b)<.0001*s;
    if([rim,lid,tab].some(q=>q && (q.moves.length || q.rigid?.length)) ||
      !near(y,(rim?15:15.35)*sy))return;
    if(rim && (rim.parent!==lid.parent || rim.hinge.length || !near(rim.rect[3],rimWidth*sy) ||
      !near(rim.rect[1],lid.hinge[1])))return;
    const score=lines.find(({type,ps})=>type==='crease' && ps.length===2 &&
      ps.every(q=>near(q[0][1],y)) && near(ps[0][0][0],x0+width) && near(ps[1][0][0],x0+w-width));
    if(!score)return;
    const [l,r]=score.ps.map(q=>q[0][0]);
    const [left,rest]=splitAt(tab.fragments,0,l),[middle,right]=splitAt(rest,0,r);
    const cuts=lines.filter(q=>q.type==='cut' && q.ps.length===2);
    const ending=([a,b])=>cuts.find(({ps})=>near(ps[1][0][0],a)&&near(ps[1][0][1],b));
    const stay=[],ears=[];
    for(const [x,side,polys] of [[l,-1,left],[r,1,right]]){
      const slit=ending([x,y+(rim?2*rimWidth:1)*sy]);
      if(!slit || !near(slit.ps[0][0][0],x))return;
      // Card shoulders have a radiused notch. Film has a straight slit
      // continuing across the score and no extra strip behind the lid.
      const second=ending(slit.ps[0][0]),first=second && ending(second.ps[0][0]);
      if(!first || !near(first.ps[0][0][1],y-(rim?1.5*rimWidth:.35)*sy))return;
      if(!rim && (!near(second.ps[0][0][0],x) || !near(first.ps[1][0][1],first.ps[0][0][1])))return;
      const edge=polys.flat().find(q=>near(q[1],first.ps[0][0][1]));
      if(!edge)return;
      const [ear,overhang]=splitAt(polys,1,edge[1]);
      // Clip the narrow return against both chords of the rounded slit.
      let corner=overhang;
      for(const {ps} of rim?[first,second]:[]){
        const [[a,b],[u,v]]=ps.map(q=>q[0]);
        if(near(a,u))return;
        const shift=(q,k)=>[q[0],q[1]+k*(q[0]-a)*(v-b)/(u-a)];
        const map=(group,k)=>group.map(poly=>poly.map(q=>shift(q,k)));
        const [inset,lip]=splitAt(map(corner,-1),1,b);
        stay.push(...map(lip,1));
        corner=map(inset,1);
      }
      if(!rim)stay.push(...overhang);
      const shoulder=shoulderBands(rim?ear.concat(corner):ear,0,x,side,s);
      if(shoulder.bands.some(b=>!b.length))return;
      ears.push(shoulder);
    }
    // The tube pre-folds the tongue before its lid. Begin at the earlier
    // key and wait for the shoulders to clear the mouth before release.
    const start=Math.min(lid.track[0][0],tab.track[0][0]),stop=.95,Q=Math.PI/2;
    const phase=u=>start+(stop-start)*u;
    const bend=rim?65*Math.PI/180:0;
    if(rim){
      rim.wrap={top:rim.rect[1]+rim.rect[3],track:[[start,0],[stop,bend]]};
      lid.parent=index-1;
    }
    lid.fragments.push(...stay);
    lid.track=[[start,0],[stop,Q-bend]];
    // Straight slits have less room between the shoulder and lid.
    const lead=rim ? .25 : .22;
    tab.track=[[start,0],[phase(5/9),Q],[phase(.625),Q],[phase(1-lead),Q*(1+.54*lead)],[stop,Q]];
    tab.tuck={ears,middle,begin:phase(.43),ready:phase(.625),stop,yaw:index===5?-Q:0};
    tab.fragments=middle.concat(...ears.map(e=>e.bands.flat()));
    return true;
  }

  // Distances from the short slit, in mm on the source blank.
  const shoulderOffsets=[0,.175,.7,2,4];
  function shoulderBands(tail,k,x,side,s){
    const bands=[];
    for(const d of shoulderOffsets.slice(1)){
      const parts=splitAt(tail,k,x+side*d*s);
      if(side<0)parts.reverse();
      bands.push(parts[0]);
      tail=parts[1];
    }
    bands.push(tail);
    return {x,side,bands};
  }
  function curlShoulders({ears,middle,begin,ready,stop,end=1,vertical=false,tip,reverse},f,t,s,emit){
    emit(f,middle);
    const amount=(reverse?-1:1)*ramp(t,begin,ready)*(1-ramp(t,stop,end));
    const turns=[120,143,158,169,175];
    for(const [i,{x,side,bands}] of ears.entries()){
      let frame=f;
      for(const [j,polys] of bands.entries()){
        const atX=x+side*shoulderOffsets[j]*s;
        const angle=(turns[j]-(turns[j-1]||0))*Math.PI/180;
        frame=vertical?turn(frame,at(frame,[0,atX]),f.u,-side*amount*angle)
          :turn(frame,at(frame,[atX,0]),f.v,side*amount*angle);
        // The outermost 1.5 mm of the shoe lid lip recovers last.
        if(tip && j===4){
          const corner=ramp(t,begin-.06,begin)*(1-ramp(t,end,end+.025));
          frame=turn(frame,at(frame,[0,atX]),f.u,-side*corner*165*Math.PI/180);
        }
        emit(frame,polys,1+i*bands.length+j);
      }
    }
  }

  // The two free lips clear each other at the centre of the automatic
  // bottom. Leave the diagonal glue joint and the whole root rigid.
  function fitGluedBottom(p,sx,sy,card){
    if(Math.abs(sx-sy)>1e-5 || Math.abs(sample(p[5].track,1/3))>1e-4 ||
       Math.abs(sample(p[5].track,.5)+Math.PI/2)>1e-4 ||
       Math.abs(sample(p[3].track,1/3)+Math.PI)>1e-4 ||
       [0,1,2,3,4,5,6,7,12,13,14].some(i=>p[i].moves.length || p[i].rigid?.length))return;
    // The card blank is 0.35 mm wider on the back. Centre the roll on
    // the actual depth, keeping the two notch cuts on their own panels.
    const halfDepth=(p[3].hinge[0]-p[2].hinge[0])/2;
    if(card && (Math.abs(halfDepth/sx-25.175)>1e-4 || Math.abs(p[14].hinge[0])>1e-4))return;
    const sides=[5,12].map(i=>{
      const [x,y,dx,dy]=p[i+1].hinge;
      const start=x+dx, end=start+halfDepth;
      const depth=y+dy-p[i].hinge[1];
      if(Math.abs(dx/sx-dy/sy)>1e-4 || Math.abs(depth/sy-(card?25:30))>1e-4)return;
      const base=card?p[i].hinge[1]+halfDepth:y+dy-2.5*sy, step=.5*sy;
      const bands=polys=>partition(polys,1,base,step,7);
      const [root,rest]=splitAt(p[i].fragments,1,base);
      if(card){
        const notch=p[p[i].parent].hinge[0]+(i===5?50:50.175)*sx;
        if(rest.some(poly=>poly.some(([x])=>x<notch-.001*sx)))return;
        return {root,base,step,bands:bands(rest),triangles:[],notch};
      }
      if(Math.abs(end-p[p[i].parent].hinge[0]-60*sx)>.001*sx)return;
      // Only triangulate the short transition from the glued end to the
      // notch. The full-width lip rotates in parallel strips across the bend.
      const [fixed,free]=splitAt(rest,0,start);
      const [patch,lip]=splitAt(free,0,end);
      const triangles=[];
      for(const row of bands(patch)){
        for(const cell of partition(row,0,start,(end-start)/6,6)){
          for(const poly of cell)for(let j=1;j<poly.length-1;j++){
            const a=poly[0],b=poly[j],c=poly[j+1];
            const area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
            if(Math.abs(area)>1e-9*sx*sy)triangles.push({uv:[a,b,c],sign:Math.sign(area)});
          }
        }
      }
      return {start,end,base,step,root:root.concat(fixed),bands:bands(lip),triangles};
    });
    if(sides.every(c=>c && (card || c.triangles.length) && c.bands.every(b=>b.length))){
      if(card){
        // Only the free corner of the short wing extends beyond the
        // diagonal. Its bonded patch and its hinge stay on the rigid side.
        const wing=p[14], y=wing.hinge[1];
        const parts=splitAt(wing.fragments.map(q=>q.map(([u,v])=>[u,v-u])),1,y);
        if(parts.some(part=>!part.length))return;
        wing.corner=parts.map(part=>part.map(q=>q.map(([u,v])=>[u,v+u])));
      }
      // Close the wall carrying the seam first so its tab approaches
      // the receiving wall from inside, even before the tube opens.
      p[3].track=p[3].track.map(([t,a])=>[t,t<1/3?a*(2+a/Math.PI):a]);
      p[5].curl=sides[0];
      p[12].curl=sides[1];
    }
  }
  function partition(polys,dim,from,step,count){
    const sections=[];
    for(let j=1;j<=count;j++){
      const [left,right]=splitAt(polys,dim,from+step*j);
      sections.push(left);
      polys=right;
    }
    sections.push(polys);
    return sections;
  }
  function linkedAngles(p,t){
    // At a glued 45° diagonal the two bottom hinges have the same angle.
    // Interpolating the three rotations independently pries the joint apart.
    const fold=t>=.5?-Math.PI/2:sample(p[5].track,t);
    const side=2*Math.atan(Math.sin(fold));
    const opposite=-Math.PI-side;
    const diagonal=t>=.5?0:-Math.acos(1-2*Math.cos(side));
    return {1:opposite,2:side,3:opposite,4:side,5:fold,6:diagonal,7:fold,
      12:fold,13:diagonal,14:fold};
  }
  function curvedLip(c,f,angle,emit,spread=1){
    const {start,end,base,step,bands,triangles}=c;
    // As the card notches meet, concentrate the turn at half depth.
    // Spread it back over the lip during release. Strip lengths stay fixed.
    const increment=angle*spread/bands.length;
    emit(f,c.root);
    let frame=f;
    for(const [j,polys] of bands.entries()){
      frame=turn(frame,at(frame,[0,base+step*j]),f.u,increment+(j?0:angle*(1-spread)));
      emit(frame,polys,j+1);
    }
    // Integrate along the sheet, retaining the length of each strip.
    function vertex([x,y]){
      const a=increment*ramp(x,start,end);
      let v=base,z=0;
      for(let j=0;j<bands.length;j++){
        const length=Math.min(j===bands.length-1?Infinity:step,y-base-step*j);
        if(length<=0)break;
        v+=length*Math.cos((j+1)*a);
        z+=length*Math.sin((j+1)*a);
      }
      return at(f,[x,v,z]);
    }
    for(const [j,{uv,sign}] of triangles.entries()){
      const poly=uv.map(vertex);
      const n=mul(unit(cross(sub(poly[1],poly[0]),sub(poly[2],poly[0]))),sign);
      emit({...f,n,o:poly[0]},[uv],bands.length+j+1,(_,i)=>poly[i]);
    }
  }

  // The inferred rectangles include L-shaped corners. Their triangles
  // already follow the slits. Assign the narrow extensions to the cover
  // rather than swinging them out on the ears. Require a complete set.
  function fitCoverCorners(p,lines,single){
    const updates=[];
    let overhang=0,lip=0;
    for(const i of single?[3,6]:[2,3,5,6]){
      const top=i===2 || i===5;
      const lid=single?9:top?8:10;
      const x=p[i].hinge[0],y=p[single?lid:i].hinge[1];
      const cut=lines.find(({type,ps})=>type==='cut' && ps.length===2 &&
        Math.abs(ps[1][0][0]-x)<1e-5 && Math.abs(ps[1][0][1]-y)<1e-5 &&
        Math.abs(ps[0][0][0]-x)>1e-5 && Math.abs(ps[0][0][1]-y)>1e-5);
      if(!cut)return;
      const [u,v]=cut.ps[0][0];
      overhang=Math.max(overhang,Math.abs(u-x));
      lip=Math.max(lip,Math.abs(v-y));
      const side=q=>(q[1]-y)/(v-y)-(q[0]-x)/(u-x);
      const stay=[],tail=[];
      for(const poly of p[i].fragments){
        const signs=poly.map(side);
        if(Math.min(...signs)<-1e-5 && Math.max(...signs)>1e-5)return;
        (Math.max(...signs)>1e-5?tail:stay).push(poly);
      }
      if(!stay.length || !tail.length)return;
      updates.push({i,lid,top,stay,tail});
    }
    for(const {i,lid,top,stay,tail} of updates){
      p[i].fragments=stay;
      if(single)p[lid].fragments.push(...tail);
      else{
        // No score separates these short edges from the side walls.
        p[i].track=[];
        const parts=splitAt(tail,1,p[lid].hinge[1]);
        p[lid].fragments.push(...parts[top?0:1]);
        p[lid-1].fragments.push(...parts[top?1:0]);
      }
    }
    return {overhang,lip};
  }

  // Split convex UV fragments for animation only. Both halves keep the exact
  // intersection vertices. No path or score is added to the drawing.
  function splitAlong(polys,n,value){
    return splitAt(polys,null,value,n);
  }
  function splitAt(polys,dim,value,normal) {
    const low=[],high=[];
    for(const poly of polys){
      let a=poly[poly.length-1],d=(normal?dot(a,normal):a[dim])-value;
      const l=[],r=[];
      for(const b of poly){
        const e=(normal?dot(b,normal):b[dim])-value;
        if(d*e<0){
          const q=add(a,sub(b,a),d/(d-e));
          if(!normal)q[dim]=value;
          l.push(q);r.push(q);
        }
        if(e<=0)l.push(b);
        if(e>=0)r.push(b);
        a=b;d=e;
      }
      if(l.length>=3)low.push(l);
      if(r.length>=3)high.push(r);
    }
    return [low,high];
  }
  function fitTurnIns(p,lines,s) {
    // At the four U cuts the small bridge belongs to the rising wall. The
    // original flat outline alone cannot describe that change of ownership.
    const sides=[7,10].map(i=>{
      const x=p[i].hinge[0], sign=i===7?1:-1;
      const slots=[];
      for(const line of lines){
        if(line.type!=='cut'||line.ps.length!==2)continue;
        const [[u,a],[v,b]]=line.ps.map(q=>q[0]);
        const depth=(u-x)*sign;
        if(Math.abs(u-v)<1e-6 && depth>0 && depth<2*s && Math.abs(b-a)>10*s)
          slots.push({u,lo:Math.min(a,b),hi:Math.max(a,b),depth});
      }
      return {i,x,sign,slots};
    });
    if(sides.some(({i,slots})=>slots.length!==2 || p[i+2].rect[2]<=6*s ||
      Math.abs(p[i+2].rect[2]-p[i].rect[2]-1.32*s)>1e-4*s))return;
    for(const {i,x,sign,slots} of sides){
      const wall=p[i],rim=p[i+1],liner=p[i+2];
      for(const {u,lo,hi} of slots){
        const [left,rest]=splitAt(p[0].fragments,0,Math.min(x,u));
        const [strip,right]=splitAt(rest,0,Math.max(x,u));
        const [above,lower]=splitAt(strip,1,lo);
        const [bridge,below]=splitAt(lower,1,hi);
        p[0].fragments=left.concat(above,below,right);
        wall.fragments.push(...bridge);
      }
      // The liner is longer than the wall. Bow it while the rim rolls over,
      // aim both tips into the openings, then release at the original score.
      const width=rim.rect[2], height=wall.rect[2], reach=liner.rect[2];
      // The rear reinforcing ear covers the wall-side half of the slot.
      // Aim between the seated liner and the inside edge of the U cut.
      const aim=Math.atan2((width-slots[0].depth)/2,height);
      const rightAngle=sign*Math.PI/2;
      wall.track=[[3/9,0],[4/9,rightAngle]];
      rim.track=[[5/9,0],[.64,rightAngle]];
      liner.track=[[4/9,0],[5/9,rightAngle],[.64,rightAngle+sign*aim],[6/9,rightAngle]];
      // Preserve straight contact regions at the score and the tips. A
      // sinusoidal tangent gives zero net rotation and equal arc lengths.
      const straight=3*s, span=reach-2*straight;
      const peak=Math.acos(1-2*(reach-height+.5*s)/span);
      const bands=[],n=12;
      let rest=liner.fragments;
      for(let j=0;j<=n;j++){
        const x=liner.hinge[0]-sign*(straight+span*j/n);
        const halves=splitAt(rest,0,x);
        bands.push({polys:halves[sign>0?1:0],x,angle:-sign*peak*Math.sin(2*Math.PI*j/n)});
        rest=halves[sign>0?0:1];
      }
      bands.push({polys:rest,angle:0});
      liner.bands=bands;
    }
  }
  B.rigPieces=(m,t)=>{
    const {groups,s,sx,sy,panels,starts,steps}=m.rig, out=[], rest={o:zero,u:X,v:Y,n:Z};
    const frames=[],margins=[];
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
    // Move the whole blank together. The drawing starts face up, then
    // the open tray faces the product camera with its floor below it.
    if(m.rig.trayCenter!==undefined){
      const k=ramp(t,0,.36);
      bases[0]=turn(rest,[m.w/2,m.rig.trayCenter,0],unit([0,1,1]),Math.PI*k*k*(3-2*k));
    }
    t=ramp(t,setup,1);
    const ids=m.rig.automatic;
    let linked=null;
    if(t>=1/3 && (ids || panels[5]?.curl)){
      const angles=linkedAngles(ids?ids.map(i=>panels[i]):panels,t);
      if(ids){
        linked={};
        for(const k of Object.keys(angles))linked[ids[k]]=angles[k];
      }else linked=angles;
    }
    function pose(i) {
      if(frames[i])return frames[i];
      const {g,parent,hinge:h,track,moves,rigid,margin}=panels[i];
      let f=parent<0?(bases[g]||rest):pose(parent);
      const wrap=panels[i].wrap;
      if(wrap)f=turn(f,at(f,[0,wrap.top]),f.u,sample(wrap.track,t));
      if(h.length){
        let angle=linked?.[i] ?? sample(track,t);
        if(panels[i].gusset && t<track[0][0]){
          const rise=sample(panels[parent].track,t);
          angle=2*Math.atan((1+Math.SQRT2)*Math.tan(rise/2));
        }
        if(panels[i].catchRoot){
          const {frame,extra}=catchPose(f,panels[i].catchRoot,t);
          f=frame;
          angle+=extra*ramp(t,track[0][0],track[1][0]);
        }
        const n=axis(f,h[2],h[3]);
        f=turn(f,at(f,h.slice(0,2)),n,margin?angle/2:angle);
        if(margin){
          margins[i]=f;
          f=turn(f,at(f,[h[0],margin.y]),n,angle/2);
        }
      }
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
      function emit(frame,polys,band=0,vertex=pt=>at(frame,pt)){
        for(const uv of polys)out.push({...frame,uv,poly:uv.map(vertex),rect:panel.rect,
          boundary:[0,0,m.w,m.h],rigFace:i,rigBand:band,name:'折片 '+(i+1)});
      }
      // The side seam and both diagonal glue corners are now bonded
      // to coplanar receivers. Preserve all material on both sides.
      if(linked && (i===4 || i===(ids?ids[6]:6) || i===(ids?ids[13]:13)))return emit({...f,innerGlue:true},panel.fragments);
      if(panel.sections){
        for(const [j,{owner,polys,foot,edge,seat,depth}] of panel.sections.entries()){
          let face=pose(owner);
          for(const bend of [foot,edge]){
            if(!bend)continue;
            const {h,track}=bend;
            face=turn(face,at(face,h.slice(0,2)),axis(face,h[2],h[3]),sample(track,t));
          }
          const tucked=edge && t>=edge.track[1][0] && Math.abs(edge.track[1][1])===Math.PI;
          const innerLayer=t>=seat?depth:tucked?-1:0;
          emit({...face,innerLayer},polys,j);
        }
        return;
      }
      if(panel.miter){
        emit(f,panel.fragments);
        for(const {side,pivot,dir,vertical,polys,track} of panel.miter){
          // dir already accounts for a left-facing opening.
          const b=Math.abs(sample(track,t));
          // The two rotations must agree on the common edge for every
          // liner angle b. Half-angle tangents are √2 tan(b) and sin(b).
          const a=dir ? -dir*side*2*Math.atan2(Math.SQRT2*Math.sin(b),Math.cos(b))
            : -side*2*Math.atan(Math.sin(b));
          const normal=vertical ? (dir?axis(f,-dir,side):mul(f.u,-1)) : (dir?axis(f,side,dir):f.v);
          const swung=turn(f,at(f,pivot),normal,a);
          // The tucked pieces face backwards when seated.
          if(b===Math.PI/2)swung.innerLayer=-1;
          emit(swung,polys,b?side+2:0);
        }
        return;
      }
      if(panel.roots){
        emit(f,panel.fragments);
        for(const [j,root] of panel.roots.entries()){
          const {frame}=catchPose(f,root,t);
          emit(frame,root.polys,j+1);
        }
        return;
      }
      if(panel.feet && t>panel.feet.begin)return feedFeet(panel.feet,f,t,emit);
      if(panel.spring)return springLip(panel,f,t,emit);
      if(panel.stack && t>=panel.stack.start)return emit({...f,innerLayer:panel.stack.depth},panel.fragments);
      const tuck=panel.endTuck;
      if(tuck && t>tuck.begin-(tuck.tip ? .06 : 0) && t<tuck.end+(tuck.tip ? .025 : 0))
        return curlShoulders(tuck,f,t,(tuck.vertical?sy:sx)*(tuck.scale||1),emit);
      if(panel.tuck && t>panel.tuck.begin && t<1)return curlShoulders(panel.tuck,f,t,sx,emit);
      if(panel.corner && linked && t>5/12 && t<.5){
        // At full deflection the free edge is level with its hinge.
        // This clears the narrow front panel and the inside glue seam.
        const fold=-linked[i], edge=-2*Math.atan2(Math.cos(fold),Math.SQRT2*Math.sin(fold));
        const swung=turn(f,at(f,[0,panel.hinge[1]]),axis(f,1,1),edge*ramp(t,5/12,.475));
        emit(f,panel.corner[0]);
        return emit(swung,panel.corner[1],1);
      }
      if(panel.curl && linked && t>5/12 && t<7/12){
        // Roll each lip away from the other, then relax it only after the
        // four walls have squared up. The flat pose uses the original UVs.
        const ease=r=>r*r*(3-2*r);
        const release=ease(ramp(t,.5,7/12));
        const curl=-linked[i]*ease(ramp(t,5/12,.49))*(1-release);
        const spread=panel.curl.notch ? (t<.5?Math.cos(linked[i])**2:release) : 1;
        return curvedLip(panel.curl,f,curl,emit,spread);
      }
      if(panel.margin){
        const edge=margins[i];
        emit(edge,panel.margin.polys,f===edge?0:1);
      }
      if(panel.roll){
        const bend=ramp(t,panel.track[0][0],panel.track[1][0]);
        let part=f;
        for(const [j,band] of panel.roll.entries()){
          emit(part,band.polys,bend?j:0);
          if(band.angle)part=turn(part,at(part,[0,band.y]),f.u,band.angle*bend);
        }
        return;
      }
      if(panel.bands){
        const bow=ramp(t,5/9,.62)*(1-ramp(t,.64,6/9));
        let part=f;
        for(const [j,band] of panel.bands.entries()){
          if(j){
            const prev=panel.bands[j-1];
            part=turn(part,at(part,[prev.x,0]),f.v,(prev.angle-band.angle)*bow);
          }
          emit(part,band.polys,bow?j:0);
        }
        return;
      }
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
      emit(f,panel.fragments,0,vertex);
    });
    return out;
  };
})(globalThis.Box31);
