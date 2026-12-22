// Offline kinematics for the two octagonal gift boxes. Angles are sampled
// into the normal rigid graph. No extra scores are added to the drawing.
const Q=Math.PI/4, acos=x=>Math.acos(Math.max(-1,Math.min(1,x)));
module.exports=function gussets(p,sphere){
  // Keep each cap leaf upright until the shoulders are seated. Sweep the
  // opposing pair first, with the two locking leaves on top, one at a time.
  for(const [j,pair] of [[3,5],[11,13],[15,17],[7,9]].entries()){
    const start=.75+j/16;
    for(const i of pair){
      p[i-1][3]=[[.5,0],[.74,Q]];
      p[i][3]=[[.5,0],[.74,-Q],[start,-Q],[start+1/16,Q]];
    }
  }
  capLocks(p,sphere?67:33);
  const range=(from,n)=>Array.from({length:n},(_,i)=>from+i);
  const middle=sphere?[18,19,...range(33,6)]:[20,21,...range(35,6)];
  const wings=sphere?[20,21,...range(39,28).filter(i=>i%2)]:[18,19,...range(41,12)];
  const returns=sphere?[23,25,...range(39,28).filter(i=>!(i%2))]:[24,25];
  const seam=sphere?[22,24]:[22,23];
  for(const i of [...middle,...wings,...returns,...seam])p[i][3]=p[i][3].slice(0,2);
  const bends=[];
  if(!sphere){
    // The 10 mm tip is shared by the two adjoining shoulders. Subdivide
    // only the display mesh along its base so both sides can flex together.
    for(const i of [...wings,...seam]){
      const [poly]=p[i][4];
      if(poly.length!==4||p[i][4].length!==1)throw Error('Unexpected gusset outline');
      const tip=poly.reduce((a,b)=>Math.abs(a[1]-214)>Math.abs(b[1]-214)?a:b);
      const mid=poly.find(v=>v!==tip&&Math.abs(v[0]-tip[0])<.01);
      const rest=poly.filter(v=>v!==tip&&v!==mid).sort((a,b)=>Math.abs(a[1]-mid[1])-Math.abs(b[1]-mid[1]));
      const [end,base]=rest;
      p[i][4]=[poly.filter(v=>v!==tip)];
      const track=[[.5,0]];
      bends.push([track,Math.sign((mid[0]-end[0])*(tip[1]-mid[1]))]);
      p.push([p[i][0],i,[...mid,end[0]-mid[0],end[1]-mid[1]],track,[poly.filter(v=>v!==base)],[]]);
    }
  }
  // Denser near the flat singularity. The wall, central triangle and
  // neighbouring wings must always agree on the location of the apex.
  for(let j=1;j<=64;j++){
    const k=(j/64)**2,t=.5+.24*k,theta=k*Q,st=Math.sin(theta),ct=Math.cos(theta);
    const key=(ids,angle)=>{for(const i of ids)p[i][3].push([t,angle]);};
    if(sphere){
      // Two 15 degree gussets span the angle between the shoulder and the
      // tip of the equilateral triangle. Solve on a unit sphere at the hinge.
      const d=Math.asin(1/Math.sqrt(3))*(2*k-k*k),sd=Math.sin(d),cd=Math.cos(d);
      const h=Math.sqrt(.75),x=(.5-h*sd)/Math.SQRT2,y=-h*cd,z=(-.5-h*sd)/Math.SQRT2;
      const sn=Math.sin(Q/3),cs=Math.cos(Q/3),proj=-ct*y-st*z,lateral=st*y-ct*z;
      const a=k===1?Math.PI:Math.atan2(lateral,x)+acos(cs*(1-proj)/(sn*Math.hypot(lateral,x)));
      const u=sn*Math.cos(a),v=-cs*ct+sn*st*Math.sin(a),w=-cs*st-sn*ct*Math.sin(a);
      key(middle,d);
      key(wings,a);
      key(returns,-acos((cs*cs-proj)/(sn*sn)));
      key(seam,acos(((v*z-w*y+u*y-v*x)*cd/Math.SQRT2-(w*x-u*z)*sd)/sn));
    }else{
      // Bisect the octagon corner, then constrain the short common tip to
      // the bisecting plane. The last gusset is rooted at the glue seam.
      const f=Math.atan(ct)+acos((Math.SQRT2-2*st)/Math.hypot(1,ct));
      const sf=Math.sin(f),cf=Math.cos(f),d=acos(ct-.5*st*sf);
      key(middle,d);
      key(wings,f);
      key(returns,f);
      key(seam,-acos(Math.cos(d)*(sf+ct*cf)/Math.SQRT2+Math.sin(d)*st*cf));
      for(const [track,sign] of bends)track.push([t,sign*Math.atan2(st,sf-ct*cf)]);
    }
  }
};

// Clip only the render mesh at the mouth of the existing 28 mm cut. Give
// the 1 mm lip room to flex out of the way as the tongue enters the slit.
function capLocks(p,first){
  for(const j of [0,1]){
    const tab=p[first+j],wall=p[14+j*2],axis=p[15+j*2][2];
    const y=axis[1],dir=j?1:-1;
    const divide=(side)=>wall[4].map(poly=>{
      const result=[];
      let a=poly.at(-1);
      for(const b of poly){
        const u=side*dir*(a[1]-y),v=side*dir*(b[1]-y);
        if(u*v<0)result.push([a[0]+(b[0]-a[0])*u/(u-v),y]);
        if(v>=0)result.push(b);
        a=b;
      }
      return result;
    }).filter(poly=>poly.length>=3);
    const lip=divide(1);
    wall[4]=divide(-1);
    p.push([wall[0],14+j*2,axis,[[.83,0],[.91,-Q]],lip,[]]);
    // At the slit the tip leads the root slightly. Return around the same
    // score, keeping the two short shoulders compressed only during entry.
    tab[3]=[[.85,0],[.9375,2*Q],[.99,2*Q+.4*.08*Math.PI],[1,2*Q]];
    tab[6]=[];
    tab[8]=[tab[2][0]+tab[2][2]/2,28,.989,.99965];
  }
}
