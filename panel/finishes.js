// A separate registration plate is shared by the workbench and both renderers.
// R is printable coverage. G/B store the two signed slopes of the die edge.
(function (B) {
  'use strict';
  // Estimate the backing colour independently for each marquee, from the
  // unprinted perimeter. A one-pixel halo detects paths crossing any edge.
  // Read only original atlas pixels, never the foil preview or die lines.
  function autoInk(data,w,h,sx,sy,areas,tolerance) {
    const coverage=new Uint8Array(w*h);
    let partial=0;
    for(const [x,y,dx,dy] of areas) {
      const l=Math.max(0,Math.floor(Math.min(x,x+dx)*sx)),r=Math.min(w,Math.ceil(Math.max(x,x+dx)*sx));
      const t=Math.max(0,Math.floor(Math.min(y,y+dy)*sy)),b=Math.min(h,Math.ceil(Math.max(y,y+dy)*sy));
      if(l>=r||t>=b)continue;
      const colors=new Map();
      let common=0,bg=-1;
      function sample(x,y){
        if(x<0||x>=w||y<0||y>=h)return;
        const i=(y*w+x)*4;
        if(data[i+3]<128)return;
        const key=(data[i]>>3)*1024+(data[i+1]>>3)*32+(data[i+2]>>3);
        const n=(colors.get(key)||0)+1;
        colors.set(key,n);
        if(n>common){bg=i;common=n;}
      }
      for(let x=l;x<r;x++){sample(x,t-1);sample(x,b);}
      for(let y=t;y<b;y++){sample(l-1,y);sample(r,y);}
      if(bg<0){
        for(let x=l;x<r;x++){sample(x,t);sample(x,b-1);}
        for(let y=t;y<b;y++){sample(l,y);sample(r-1,y);}
      }
      if(bg<0)continue;
      const left=Math.max(0,l-1),top=Math.max(0,t-1);
      const width=Math.min(w,r+1)-left,height=Math.min(h,b+1)-top;
      const pixels=new Uint8ClampedArray(width*height*4);
      for(let j=0;j<height;j++)for(let k=0;k<width;k++){
        const i=((j+top)*w+k+left)*4;
        if(!data[i+3])continue;
        const delta=Math.max(Math.abs(data[i]-data[bg]),Math.abs(data[i+1]-data[bg+1]),Math.abs(data[i+2]-data[bg+2]));
        if(delta>tolerance)pixels[4*(j*width+k)]=data[i+3];
      }
      const stats=selectInk(pixels,width,height,1,1,{area:[l-left,t-top,r-l,b-t]});
      partial+=stats.partial;
      for(let j=0;j<height;j++)for(let k=0;k<width;k++){
        const a=pixels[4*(j*width+k)];
        if(a)coverage[(top+j)*w+k+left]=a;
      }
    }
    for(let i=0;i<coverage.length;i++){
      data[4*i]=coverage[i];data[4*i+1]=0;data[4*i+3]=255;
    }
    return partial;
  }
  // Find 8-connected ink on the complete sheet BEFORE applying any marquee.
  // G is scratch space until normals are computed. No recursion on large fills.
  function selectInk(data,w,h,sx,sy,spec) {
    const box=([x,y,a,b])=>[Math.floor(Math.min(x,x+a)*sx),Math.floor(Math.min(y,y+b)*sy),
      Math.ceil(Math.max(x,x+a)*sx),Math.ceil(Math.max(y,y+b)*sy)];
    const bounds=(spec.areas || (spec.area ? [spec.area] : [])).map(box);
    const skips=(spec.skip||[]).map(box);
    const seed=spec.point && Math.floor(spec.point[1]*sy)*w+Math.floor(spec.point[0]*sx);
    const single=spec.single && spec.point;
    const queue=new Int32Array(w*h);
    let count=0,partial=0;
    for(let first=0;first<w*h;first++){
      if(!data[first*4] || data[first*4+1]) continue;
      let n=1,l=w,t=h,r=0,b=0,hit=false;
      data[first*4+1]=1;
      queue[0]=first;
      for(let j=0;j<n;j++){
        const i=queue[j],x=i%w,y=(i-x)/w;
        if(i===seed) hit=true;
        l=Math.min(x,l);r=Math.max(x+1,r);t=Math.min(t,y);b=Math.max(b,y+1);
        for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++){
          const end=v*w+Math.min(w-1,x+1);
          for(let k=v*w+Math.max(0,x-1);k<=end;k++){
            if(!data[k*4] || data[k*4+1]) continue;
            data[k*4+1]=1;
            queue[n++]=k;
          }
        }
      }
      const contains=a=>a[0]<=l && a[1]<=t && a[2]>=r && a[3]>=b;
      const outside=bounds.length && !bounds.some(contains);
      if(outside && bounds.some(a=>r>a[0] && l<a[2] && b>a[1] && t<a[3]))partial++;
      if(outside || (single&&!hit) || skips.some(contains)){
        for(let j=0;j<n;j++)data[queue[j]*4]=0;
      }else count++;
    }
    return {count,partial};
  }
  B.finishPlate = (m, spec) => {
    delete m.effect;
    const objects=spec.source==='objects';
    if (!spec.kind || ((spec.source === 'mask'||objects) && !spec.image)) return;
    const auto=spec.source==='auto';
    const picking = spec.source === 'pick';
    if (picking && !spec.color) return;
    const plate = document.createElement('canvas');
    plate.width = m.atlas.width;
    plate.height = m.atlas.height;
    const c = plate.getContext('2d'),
      { width, height } = plate;
    const sx = width / m.w,
      sy = height / m.h;
    c.fillStyle = 'white';
    if (!picking&&!objects&&!auto) c.fillRect(0, 0, width, height);
    c.save();
    c.scale(sx, sy);
    c.clip(m.clip, 'evenodd');
    if (picking||auto) {
      c.drawImage(m.atlas, 0, 0, m.w, m.h);
    } else if (objects) c.drawImage(spec.image,0,0,m.w,m.h);
    else if (spec.source === 'mask') c.drawImage(spec.image, 0, 0, m.w, m.h);
    else {
      const x = (m.xs[0] + m.xs[1]) / 2,
        y = (m.ys[0] + m.ys[1]) / 2;
      c.fillStyle = 'black';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + spec.size + 'px ' + spec.font;
      c.fillText(spec.text, x + spec.x, y + spec.y);
    }
    // Knockouts are saved in sheet millimetres, separate from the original art.
    for (const box of spec.skip || []) {
      if (objects) c.clearRect(...box);
      else if (!picking&&!auto) { c.fillStyle='white'; c.fillRect(...box); }
    }
    c.restore();
    const mask = c.getImageData(0, 0, width, height),
      data = mask.data;
    const tolerance=spec.tolerance??24;
    const dx = Math.max(1,Math.round(sx*.35)), dy = Math.max(1,Math.round(sy*.35));
    const partial=auto ? autoInk(data,width,height,sx,sy,spec.areas,tolerance) : 0;
    if(!auto)for (let i = 0; i < data.length; i += 4) {
      if (picking) {
        const delta = Math.max(
          Math.abs(data[i] - spec.color[0]),
          Math.abs(data[i + 1] - spec.color[1]),
          Math.abs(data[i + 2] - spec.color[2]),
        );
        data[i] = delta<=tolerance ? data[i+3] : 0;
        data[i+1]=0;
        data[i + 3] = 255;
        continue;
      }
      if (objects) {data[i]=data[i+3];data[i+3]=255;continue;}
      const a = 255 - Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = a;
    }
    const selection=auto ? selectInk(data,width,height,sx,sy,{skip:spec.skip}) :
      picking ? selectInk(data,width,height,sx,sy,spec) : null;
    if(auto)selection.partial=partial;
    const preview = document.createElement('canvas');
    preview.width = width;
    preview.height = height;
    const ctx = preview.getContext('2d'),
      layer = ctx.createImageData(width, height);
    const k = spec.kind;
    for (let i = 0; i < data.length; i += 4) {
      const x=(i>>2)%width, row=dy*width*4;
      const gx=(x+dx<width ? data[i+dx*4] : 0)-(x>=dx ? data[i-dx*4] : 0);
      const gy=(data[i+row]||0)-(data[i-row]||0);
      data[i+1]=128+gx*.498;
      data[i+2]=128+gy*.498;
      if (!data[i]) continue;
      const edge = (gx+gy)*.65 * (k === 3 || k === 6 ? -1 : 1);
      const rgb =
        k === 2
          ? [200, 211, 226]
          : k === 5
            ? [245, 255, 255]
            : k === 3 || k === 4
              ? edge > 0
                ? [255, 255, 255]
                : [23, 25, 37]
              : [204, 149, 40];
      for (let j = 0; j < 3; j++) layer.data[i + j] = rgb[j] + (k === 6 ? edge * 0.45 : 0);
      layer.data[i + 3] =
        data[i] * (k === 5 ? 0.34 : k === 3 || k === 4 ? 0.16 + (0.7 * Math.abs(edge)) / 255 : 1);
    }
    ctx.putImageData(layer, 0, 0);
    c.putImageData(mask, 0, 0);
    m.effect = { plate, preview, kind: k };
    return {mask,layer,selection};
  };
  B.printable = spec => !!spec.kind && (spec.source==='auto' ? !!spec.areas?.length : spec.source==='pick' ? !!spec.color :
    spec.source==='mask'||spec.source==='objects' ? !!spec.image : !!spec.text.trim());
  // Composite uppermost visible material at each point. Source plates remain
  // independent so removing a foil reveals the finish beneath it.
  B.finishLayers=(m,specs)=>{
    const active=specs.filter(s=>!s.hidden && B.printable(s));
    delete m.effect;
    if (!active.length) return;
    const fields=document.createElement('canvas');
    fields.width=m.atlas.width;
    fields.height=m.atlas.height;
    const ctx=fields.getContext('2d');
    const params=ctx.createImageData(fields.width,fields.height);
    let result,base;
    const selections=new Map();
    for (const spec of active) {
      const pixels=B.finishPlate(m,spec);
      if(pixels.selection) selections.set(spec.id,pixels.selection);
      if (!base) {base=pixels;result=m.effect;}
      const source=pixels.mask.data, dst=base.mask.data, overlay=base.layer.data;
      const rough=255*spec.roughness, relief=127*spec.relief;
      const from=new Uint32Array(pixels.layer.data.buffer), to=new Uint32Array(overlay.buffer);
      for (let i=0;i<source.length;i+=4) {
        if (!source[i]) continue;
        params.data[i]=spec.kind;
        params.data[i+1]=rough;
        params.data[i+2]=relief;
        params.data[i+3]=255;
        if (base!==pixels) {
          dst[i]=source[i]; dst[i+1]=source[i+1]; dst[i+2]=source[i+2];
          to[i>>2]=from[i>>2];
        }
      }
    }
    ctx.putImageData(params,0,0);
    if (active.length>1) {
      result.plate.getContext('2d').putImageData(base.mask,0,0);
      result.preview.getContext('2d').putImageData(base.layer,0,0);
    }
    m.effect={...result,fields,selections};
  };
  B.blackPlate = (m) => {
    const { plate } = m.effect;
    const c = document.createElement('canvas');
    c.width = plate.width;
    c.height = plate.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(plate, 0, 0);
    const pixels = ctx.getImageData(0, 0, c.width, c.height),
      d = pixels.data;
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i];
    ctx.putImageData(pixels, 0, 0);
    return c.toDataURL('image/png');
  };
  B.film = (c, m) => {
    if (!m.windowCut || !m.p.windowFilm) return;
    // Constant transmission only. Reflections come from the 3D light field.
    c.save();
    c.fillStyle=m.p.windowFilm===2?'rgba(208,222,233,.58)':'rgba(170,207,224,.18)';
    c.fill(new Path2D(B.windowPaths(m).map(B.path).join(' ')), 'evenodd');
    c.restore();
  };
  B.previewCrop = (m) => {
    const canvas = B.cropped(m);
    const c = canvas.getContext('2d');
    c.scale(canvas.width / m.w, canvas.height / m.h);
    B.film(c, m);
    return canvas;
  };
})(globalThis.Box31);
