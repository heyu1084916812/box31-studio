(function (B) {
  'use strict';
  // Highlight paths stay separate from the printable artwork. Two half-textures
  // hold the regular overlay and its dashed through-view for hidden folds.
  function overlay(m, mark, s) {
    const k = 1152 / Math.max(m.w, m.h),
      a = document.createElement('canvas');
    a.width = Math.max(1, Math.round(m.w * k));
    a.height = 2 * Math.max(1, Math.round(m.h * k));
    const ctx = a.getContext('2d');
    ctx.scale(a.width / m.w, a.height / (2 * m.h));
    for (const ghost of [false, true]) {
      if (ghost && !mark.xray) break;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, m.w, m.h);
      ctx.clip();
      B.highlight(ctx, m, mark, s, ghost);
      ctx.restore();
      ctx.translate(0, m.h);
    }
    return a;
  }
  function gloss(m, f, frame, side) {
    if (!f.solid) return B.sheen(m.stock, f, frame, side);
    const d = f.n.reduce((s, v, i) => s + v * frame.half[i], 0);
    return 0.45 * Math.pow(Math.abs(d), 42);
  }
  function studio(m, frame) {
    const { stock, p } = m;
    const strength = stock.sheen * (stock.metal ? 1.53 : m.pouch || m.flex ? 1.25 : 0.7);
    const finish = [
      strength * frame.intensity,
      stock.metal ? Math.min(1, strength * 2) : 0,
      stock.fiber * (stock.finish==='gloss' ? .58 : 1),
      frame.intensity * (p.windowFilm === 2 ? 0.55 : 0.96),
    ];
    const rect = m.windowCut && p.windowFilm ? B.bounds(B.windowPaths(m)) : [-1, -1, -1, -1];
    const seals = m.pouch ? [p.seal, m.pouch.fin ? -m.pouch.fin : m.pouch.side ? 0 : p.bagW, p.zipY, p.zipper ? p.zipW : 0] : [0, 0, 0, 0];
    return { finish, rect, seals };
  }
  // Seamless paper height field in physical sheet coordinates. Encode its
  // slopes and fibre density once. Both rasterizers sample the same tile.
  const micro = (() => {
    let seed = 19547;
    const size=256, pixels=new Uint8Array(size*size*4);
    const at=(x,y)=>(x&255)+((y&255)<<8);
    const noise=Float32Array.from({length:size*size},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/2147483648-1;
    });
    const heights=new Float32Array(noise.length);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      let sum=0;
      for(let k=-4;k<=4;k++) sum+=noise[at(x+k,y)]*(5-Math.abs(k));
      heights[at(x,y)]=.44*noise[at(x,y)]+.094*sum+.22*noise[at(x>>2,y>>2)];
    }
    const enc=v=>Math.max(0,Math.min(255,Math.round(128+110*v)));
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=at(x,y)*4;
      pixels[i]=enc(heights[at(x-1,y)]-heights[at(x+1,y)]);
      pixels[i+1]=enc(heights[at(x,y-1)]-heights[at(x,y+1)]);
      pixels[i+2]=enc(heights[at(x,y)]);
      pixels[i+3]=255;
    }
    return pixels;
  })();
  // Tangent-space incident and viewing rays. Curved pouch and vessel tiles
  // have explicit UVs that can reverse direction across a seam.
  function materialBasis(f) {
    if (!f.uv || f.uv.length<4 || f.solid || f.rigFace!==undefined) return [f.u,f.v];
    const delta = (a,b)=>a.map((v,i)=>v-b[i]);
    const du=delta(f.uv[1],f.uv[0]), dv=delta(f.uv[3],f.uv[0]);
    const det=du[0]*dv[1]-du[1]*dv[0];
    if (Math.abs(det)<1e-10) return [f.u,f.v];
    const a=delta(f.poly[1],f.poly[0]), b=delta(f.poly[3],f.poly[0]);
    return [a.map((v,i)=>(v*dv[1]-b[i]*du[1])/det), b.map((v,i)=>(v*du[0]-a[i]*dv[0])/det)];
  }
  function mesh(W, H, frame, sorted, mark, t, m) {
    const vertices = [],
      calls = [];
    function append(f) {
      const side = frame.facing(f);
      if (Math.abs(side) < 0.0001) return;
      const first = vertices.length / 15;
      // Break depth ties on seated faces in both rasterizers. Scaling
      // all three clip coordinates together preserves screen XY and UV
      // interpolation. The inner sheet is nearer only from the inside.
      const depth = f.innerGlue ? 1 : f.innerLayer || 0;
      const depthScale = 1 + Math.sign(side) * depth * 8e-6;
      const light = (face) => [
        frame.shade(face, side),
        Math.min(0.95, gloss(m, face, frame, side) * frame.intensity),
      ];
      const flat = !f.normals && light(f);
      // Invert the actual tangent basis, not a unit-vector approximation:
      // BSP intersections, caliper relief and flexible tabs share the same UVs.
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const uu = dot(f.u, f.u),
        vv = dot(f.v, f.v),
        uv = dot(f.u, f.v),
        det = uu * vv - uv * uv;
      if (det < 1e-12) return;
      const [tu,tv]=materialBasis(f);
      for (const [j, p] of f.poly.entries()) {
        const [x, y, w] = frame.project(p),
          d = p.map((v, i) => v - f.o[i]);
        const du = dot(d, f.u),
          dv = dot(d, f.v);
        const normal=f.normals?.[j] || f.n;
        const tangent=(axis)=>{
          const t=dot(axis,normal);
          const v=axis.map((a,i)=>a-t*normal[i]), len=Math.hypot(...v)||1;
          return v.map(a=>a/len);
        };
        const U=tangent(tu), V=tangent(tv), sight=frame.eye.map((x,i)=>x+frame.center[i]-p[i]);
        const local=v=>[dot(U,v),dot(V,v),dot(normal,v)];
        vertices.push(
          (((2 * frame.cx) / W - 1) * w + (2 * x) / W) * depthScale,
          ((1 - (2 * frame.cy) / H) * w - (2 * y) / H) * depthScale,
          w * depthScale,
          f.uv ? f.uv[j][0] : (du * vv - dv * uv) / det,
          f.uv ? f.uv[j][1] : (dv * uu - du * uv) / det,
          ...(flat || light({ n: f.normals[j] })),
          ...frame.reflection(p, normal),
          ...local(frame.light), ...local(sight),
        );
      }
      calls.push({ f, first, side });
    }
    sorted.forEach(append);
    const n = calls.length;
    if (mark?.used && mark.xray && t > 0.18) frame.faces.forEach(append);
    return { vertices, calls, n };
  }
  B.raster = { overlay, studio, micro, mesh };
})(globalThis.Box31);
