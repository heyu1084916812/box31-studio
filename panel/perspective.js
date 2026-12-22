// One perspective pipeline for WebGL 2 and software-only Illustrator hosts.
(function (B) {
  'use strict';
  const vertex = `#version 300 es
    layout(location=0) in vec3 clipXYW;
    layout(location=1) in vec2 sheetMM;
    layout(location=2) in vec2 lighting;
    layout(location=3) in vec2 reflected;
    layout(location=4) in vec3 localLight;
    layout(location=5) in vec3 localView;
    out vec3 lampRay, viewRay;
    out vec2 env;
    out vec2 lightPair;
    out vec2 uv;
    void main() {
      gl_Position = vec4(clipXYW.xy, .1*(clipXYW.z-1.), clipXYW.z);
      uv = sheetMM;
      env=reflected;
      lampRay=localLight;
      viewRay=localView;
      lightPair = lighting;
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D art, overlay, plate;
    uniform vec3 solid;
    uniform int baseProcess;
    uniform vec3 finishColors[64];
    uniform sampler2D processMap;
    in vec3 lampRay, viewRay;
    uniform sampler2D paper;
    uniform vec4 surfaceParams;
    uniform float spread;
    uniform vec2 sheet;
    uniform vec4 border, hole0, hole1;
    uniform vec3 faceTint, liner, rib;
    in vec2 lightPair;
    in vec2 env;
    uniform vec4 finish, windowBox;
    uniform vec4 seals;
    uniform bool inside, marked, ghost;
    out vec4 result;
    bool excluded(vec4 r) {
      return all(greaterThanEqual(uv, r.xy)) && all(lessThan(uv, r.zw));
    }
    void main() {
      float dark=lightPair.x, shine=lightPair.y;
      vec2 st = uv / sheet;
      vec4 ink = texture(art, st);
      vec2 edge = min(uv - border.xy, border.zw - uv) / max(fwidth(uv), vec2(0.00001));
      if (excluded(hole0) || excluded(hole1)) discard;
      if (solid.x>=0.) {
        result = vec4(mix(solid*(1.-dark),vec3(1.),shine),1.);
        return;
      }
      if (ghost) {
        result = texture(overlay, vec2(st.x, (st.y + 1.) * .5));
        return;
      }
      if (ink.a < .015) discard;
      vec3 color = inside ? liner : faceTint * ink.rgb / ink.a;
      if (rib.z>0.) color *= 1. + rib.z * sin(dot(uv,rib.xy));
      color = mix(color, vec3(23.,26.,36.) / 255., dark);
      bool film=excluded(windowBox) && ink.a<.94;
      float q=env.x+.17*env.y;
      float soft=exp(-38./(spread*spread)*(q+.61)*(q+.61))*.72+exp(-170./(spread*spread)*(q-.34)*(q-.34))*.87
        +exp(-85./(spread*spread)*(q+.16)*(q+.16))*.38;
      float stripe=exp(-470./(spread*spread)*(q+.56)*(q+.56))*.42;
      vec3 L=normalize(lampRay);
      vec3 tooth=(texture(paper,uv*(12./256.)).rgb*255.-128.)/127.;
      if (film){
        float glint=min(.92,(soft+stripe+.65*exp(-420./(spread*spread)*(q+.33)*(q+.33)))*finish.w);
        ink.a+=glint*(1.-ink.a);
        color=mix(vec3(.58,.72,.81),vec3(1.),glint);
      } else {
        float grain=tooth.z*.38+dot(tooth.xy,L.xy)*.38;
        float textureScale=finish.z;
        if(seals.x>0.){
          vec2 dist=min(uv,sheet-uv);
          if(dist.y<seals.x || (seals.y<0. ? dist.x < -seals.y :
             min(dist.x,min(abs(uv.x-seals.y),abs(sheet.x-uv.x-seals.y)))<seals.x)) textureScale+=.13;
          if(seals.w>0.){
            float dy=min(abs(dist.y-seals.z),abs(dist.y-seals.z-seals.w));
            if(dy<2.) color*=1.+.24*cos(dy*4.)*(1.-dy*.5);
          }
        }
        color*=1.+textureScale*surfaceParams.x*grain;
        color*=1.-finish.y*(.28+.15*sin(env.y*10.+q*3.));
        shine=clamp(shine+finish.x*(soft+stripe),0.,.94);
        color=mix(color,vec3(1.),shine);
      }
      color = mix(color, vec3(.21,.16,.10), .22 * (1. - smoothstep(0., .8, min(edge.x,edge.y))));
      if (baseProcess!=0 && !inside && !film) {
        vec3 params=texture(processMap,st).rgb;
        int code=baseProcess<0?int(params.r*255.+.5):baseProcess;
        int processID=code&7;
        vec3 tint=finishColors[code];
        float relief=baseProcess<0?params.b*(255./127.):surfaceParams.z;
        vec3 mask = texture(plate,st).rgb;
        if(mask.r>0. && processID>0) {
          vec3 V=normalize(viewRay);
          vec2 slope=(mask.gb*255.-128.)/127.;
          float imprint = processID==3 || processID==6 ? 1. : processID==4 ? -1. : .38;
          float rough=baseProcess<0?params.g:surfaceParams.y;
          vec2 microSlope=tooth.xy*surfaceParams.x*(.012+.07*rough+finish.z*.12);
          vec3 N=normalize(vec3(microSlope+slope*(imprint*relief*.72),1.));
          float nl=max(0.,dot(N,L));
          vec3 H=normalize(L+V);
          float nh=max(0.,dot(N,H));
          float a2=pow(.16+.65*rough,2.);
          float denom=1.+(a2-1.)*nh*nh;
          float spec=a2*a2/(denom*denom);
          float fresnel=pow(1.-max(0.,min(1.,dot(H,V))),5.);
          // Wide studio softbox and a narrow reflected rim. The light moves
          // in world space, the stamped edge and roughness move with the sheet.
          float band=q+.40+.48*N.x+.24*N.y;
          float box=exp(-band*band/(spread*(.012+rough*.24)));
          float strip=exp(-pow(abs(band-.17)/(spread*(.021+.094*rough)),2.));
          float bounce=exp(-pow(abs(band-1.)/(.15+.18*rough),2.));
          float energy=surfaceParams.w*(.14+.86*nl)*(.92-.39*rough)*
            (2.2*spec+box*.86+strip*.86+bounce*.81);
          float bevel=clamp(1.+.72*(nl-max(0.,L.z))-.19*(1.-N.z),.32,1.55);
          vec3 target;
          if (processID==3 || processID==4) {
            vec3 printed=code<8 ? color : mix(tint*(1.-dark),vec3(1.),shine);
            target=printed*bevel + vec3(.31*(nl-max(0.,L.z))-.12*length(slope)*relief);
          } else if (processID==5) {
            vec3 varnished=code<8 ? color : mix(color,color*tint,.6);
            target=mix(varnished*.95,vec3(1.),clamp(energy*.62+fresnel*.32,0.,.92))*bevel;
          } else {
            vec3 F=mix(tint,vec3(1.),fresnel);
            float grain=1.+tooth.z*surfaceParams.x*(.04+.17*rough);
            float reflected=(.34+.32*nl+energy)*grain;
            target=F*reflected*bevel+vec3(.46*max(0.,energy-.4));
          }
          color=mix(color,clamp(target,0.,1.),mask.r);
        }
      }
      if (marked) {
        vec4 label = texture(overlay, vec2(st.x, st.y * .5));
        color = color * (1. - label.a) + label.rgb;
      }
      result = vec4(color * ink.a, ink.a);
    }`;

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
          ((2 * frame.cx) / W - 1) * w + (2 * x) / W,
          (1 - (2 * frame.cy) / H) * w - (2 * y) / H,
          w,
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
  function create() {
    const surface = document.createElement('canvas');
    const gl = surface.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false });
    if (!gl) return null;
    surface.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      renderer = null;
      window.dispatchEvent(new Event('box31-gpu-lost'));
    });
    surface.addEventListener('webglcontextrestored', () => {
      renderer = undefined;
      window.dispatchEvent(new Event('box31-gpu-restored'));
    });
    const program = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform3fv(gl.getUniformLocation(program,'finishColors[0]'),B.finishRGB);
    const u = {};
    for (const name of [
      'art',
      'overlay',
      'plate',
      'solid',
      'baseProcess','processMap',
      'paper',
      'surfaceParams','spread',
      'sheet',
      'inside',
      'marked',
      'ghost',
      'border',
      'faceTint',
      'finish',
      'windowBox',
      'seals',
      'liner',
      'rib',
      'hole0',
      'hole1',
    ])
      u[name] = gl.getUniformLocation(program, name);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    for (const unit of [0, 1, 2]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.uniform1i([u.art, u.overlay, u.plate][unit], unit);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      if (!unit && aniso)
        gl.texParameterf(
          gl.TEXTURE_2D,
          aniso.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
        );
      if (unit) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(u.processMap,4);
    for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(u.paper,3);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,micro);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 60, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 60, 12);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 60, 20);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 60, 28);
    gl.enableVertexAttribArray(4);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(4,3,gl.FLOAT,false,60,36);
    gl.vertexAttribPointer(5,3,gl.FLOAT,false,60,48);
    let lastAtlas, lastMark, lastScale, lastPlate;
    function upload(unit, image) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      if (!unit) gl.generateMipmap(gl.TEXTURE_2D);
      if (unit === 0 || unit === 1) image.width = image.height = 1;
    }
    function labels(m, mark, s) {
      if (!mark?.used || (lastMark === mark && s === lastScale)) return;
      upload(1, overlay(m, mark, s));
      lastMark = mark;
      lastScale = s;
    }
    const rect = (loc, [x, y, w, h] = [0, 0, 0, 0]) => gl.uniform4f(loc, x, y, x + w, y + h);
    return (c, m, atlas, W, H, frame, sorted, mark, t) => {
      const tr = c.getTransform(),
        k = Math.min(1, Math.sqrt(4000000 / (W * H * tr.a * tr.d)));
      const width = Math.max(1, Math.round(W * tr.a * k)),
        height = Math.max(1, Math.round(H * tr.d * k));
      if (surface.width !== width) surface.width = width;
      if (surface.height !== height) surface.height = height;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (sorted[0]?.uv) gl.enable(gl.DEPTH_TEST);
      else gl.disable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1i(u.baseProcess, m.effect?.fields ? -1 : m.effect?.code || 0);
      gl.uniform1f(u.spread,frame.spread);
      gl.uniform4f(u.surfaceParams,frame.texture,frame.roughness,frame.relief,frame.intensity);
      if (m.effect && lastPlate!==m.effect.plate) {
        upload(2,m.effect.plate);
        if (m.effect.fields) upload(4,m.effect.fields);
        lastPlate=m.effect.plate;
      }
      if (atlas !== lastAtlas) {
        upload(0, B.previewCrop({ ...m, atlas }));
        lastAtlas = atlas;
      }
      labels(m, mark, frame.s);
      const env = studio(m, frame);
      gl.uniform4fv(u.finish, env.finish);
      gl.uniform4fv(u.windowBox, env.rect);
      gl.uniform4fv(u.seals, env.seals);
      gl.uniform2f(u.sheet, m.w, m.h);
      gl.uniform3fv(u.rib, B.surface(m.stock, frame));
      gl.uniform3fv(
        u.faceTint,
        m.stock.face.map((n) => n / 255),
      );
      gl.uniform3fv(
        u.liner,
        m.stock.back.map((n) => n / 255),
      );
      gl.uniform1i(u.marked, mark?.used ? 1 : 0);
      const { vertices, calls, n } = mesh(W, H, frame, sorted, mark, t, m);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STREAM_DRAW);
      gl.uniform1i(u.ghost, 0);
      calls.forEach(({ f, first, side }, i) => {
        if (i === n) {
          gl.disable(gl.DEPTH_TEST);
          gl.uniform1i(u.ghost, 1);
        }
        if (i >= n && f.solid) return;
        gl.uniform3fv(u.solid, f.solid || [-1, 0, 0]);
        gl.uniform1i(u.inside, side < 0 ? 1 : 0);
        rect(u.border, f.boundary || f.rect);
        rect(u.hole0, f.exclude?.[0]);
        rect(u.hole1, f.exclude?.[1]);
        gl.drawArrays(gl.TRIANGLE_FAN, first, f.poly.length);
      });
      c.drawImage(surface, 0, 0, W, H);
      // An exported 2000px PNG must not pin a large multisample buffer at idle.
      if (!c.canvas.isConnected && width * height > 2000000) surface.width = surface.height = 1;
    };
  }
  let renderer;
  B.hasWebGL = () => {
    if (renderer === undefined) {
      try {
        renderer = create();
      } catch (e) {
        console.warn('3D preview:', e);
        renderer = null;
      }
    }
    return !!renderer;
  };
  // Convex BSP fragments: interpolate (u/w, v/w, 1/w) across each scanline.
  // No affine texture approximation and no second camera on hosts without WebGL.
  function pixels(canvas) {
    const { width, height } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    canvas.width = canvas.height = 1;
    return { data, width, height };
  }
  function software() {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    let buffer, source, ink, mask, fields, label, lastMark, scale, lastPlate;
    return (c, m, atlas, W, H, frame, sorted, mark, t) => {
      const tr = c.getTransform(),
        preview = c.canvas.isConnected;
      const k = preview ? Math.min(1, Math.sqrt(1000000 / (W * H * tr.a * tr.d))) : 1;
      const width = Math.max(1, Math.round(W * tr.a * k)),
        height = Math.max(1, Math.round(H * tr.d * k));
      if (!buffer || canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        buffer = ctx.createImageData(width, height);
      } else buffer.data.fill(0);
      const plate=m.effect?.plate;
      if (lastPlate!==plate) {
        mask = plate && plate.getContext('2d').getImageData(0, 0, plate.width, plate.height).data;
        const map=m.effect?.fields;
        fields=map && map.getContext('2d').getImageData(0,0,map.width,map.height).data;
        lastPlate=plate;
      }
      if (source !== atlas) {
        source = atlas;
        ink = pixels(B.previewCrop({ ...m, atlas }));
      }
      if (mark?.used && (lastMark !== mark || scale !== frame.s)) {
        label = pixels(overlay(m, mark, frame.s));
        lastMark = mark;
        scale = frame.s;
      } else if (!mark?.used) label = lastMark = null;
      const { vertices, calls, n } = mesh(W, H, frame, sorted, mark, t, m),
        out = buffer.data;
      const zbuf = sorted[0]?.uv ? new Float32Array(width * height) : null;
      const colors=B.finishColors;
      const { finish, rect: win, seals } = studio(m, frame);
      const bell = (x) => Math.exp(-x * x);
      const [rx, ry, depth] = B.surface(m.stock, frame);
      const mix = (a, b, r) => a + (b - a) * r;
      function sample(a,b,c,d,fx,fy) {
        return (mix(mix(micro[a],micro[b],fx),mix(micro[c],micro[d],fx),fy)-128)/127;
      }
      const hit = (r, u, v) => r && u >= r[0] && v >= r[1] && u <= r[0] + r[2] && v <= r[1] + r[3];
      calls.forEach(({ f, first, side }, index) => {
        const stockTint = m.stock.face,
          liner = m.stock.back;
        const ghost = index >= n;
        const pts = f.poly.map((_, j) => {
          const i = (first + j) * 15,
            inv = 1 / vertices[i + 2];
          return [
            ((1 + vertices[i] * inv) * width) / 2,
            ((1 - vertices[i + 1] * inv) * height) / 2,
            vertices[i + 3] * inv,
            vertices[i + 4] * inv,
            inv,
            vertices[i + 5] * inv,
            vertices[i + 6] * inv,
            vertices[i + 7] * inv,
            vertices[i + 8] * inv,
            vertices[i+9]*inv, vertices[i+10]*inv, vertices[i+11]*inv,
            vertices[i+12]*inv, vertices[i+13]*inv, vertices[i+14]*inv,
          ];
        });
        const ys = pts.map((p) => p[1]),
          end = Math.min(height, Math.ceil(Math.max(...ys) - 0.5));
        for (let y = Math.max(0, Math.ceil(Math.min(...ys) - 0.5)); y < end; y++) {
          let l, r;
          for (let i = 0; i < pts.length; i++) {
            const a = pts[i],
              b = pts[(i + 1) % pts.length];
            if (a[1] > y + 0.5 === b[1] > y + 0.5) continue;
            const t = (y + 0.5 - a[1]) / (b[1] - a[1]);
            const q = [
              mix(a[0], b[0], t),
              mix(a[2], b[2], t),
              mix(a[3], b[3], t),
              mix(a[4], b[4], t),
              mix(a[5], b[5], t),
              mix(a[6], b[6], t),
              mix(a[7], b[7], t),
              mix(a[8], b[8], t),
              mix(a[9], b[9], t),mix(a[10], b[10], t),mix(a[11], b[11], t),
              mix(a[12], b[12], t),mix(a[13], b[13], t),mix(a[14], b[14], t),
            ];
            if (!l) l = q;
            else r = q;
          }
          if (!r) continue;
          if (l[0] > r[0]) [l, r] = [r, l];
          const until = Math.min(width, Math.ceil(r[0] - 0.5));
          for (let x = Math.max(0, Math.ceil(l[0] - 0.5)); x < until; x++) {
            const t = (x + 0.5 - l[0]) / (r[0] - l[0]),
              w = 1 / mix(l[3], r[3], t);
            const u = mix(l[1], r[1], t) * w,
              v = mix(l[2], r[2], t) * w;
            if (
              u < 0 ||
              u >= m.w ||
              v < 0 ||
              v >= m.h ||
              hit(f.exclude?.[0], u, v) ||
              hit(f.exclude?.[1], u, v)
            )
              continue;
            const a = u / m.w,
              b = v / m.h,
              d = (y * width + x) * 4;
            if (!ghost) {
              const i = (Math.floor(b * ink.height) * ink.width + Math.floor(a * ink.width)) * 4;
              let alpha = f.solid ? 1 : ink.data[i + 3] / 255;
              if (alpha < 0.015) continue;
              if (zbuf) {
                if (zbuf[d / 4] && zbuf[d / 4] < w) continue;
                zbuf[d / 4] = w;
              }
              const dark = mix(l[4], r[4], t) * w;
              let shine = mix(l[5], r[5], t) * w;
              const film = alpha < 0.94 && u >= win[0] && u <= win[2] && v >= win[1] && v <= win[3];
              const ryEnv = mix(l[7], r[7], t) * w,
                q = mix(l[6], r[6], t) * w + 0.17 * ryEnv;
              // Match the repeating LINEAR sampler, including texel centres.
              const px=u*12-.5, py=v*12-.5, x0=Math.floor(px), y0=Math.floor(py);
              const fx=px-x0, fy=py-y0;
              const a0=(x0&255)*4, a1=((x0+1)&255)*4, b0=(y0&255)*1024, b1=((y0+1)&255)*1024;
              const tx=sample(a0+b0,a1+b0,a0+b1,a1+b1,fx,fy);
              const ty=sample(a0+b0+1,a1+b0+1,a0+b1+1,a1+b1+1,fx,fy);
              const tz=sample(a0+b0+2,a1+b0+2,a0+b1+2,a1+b1+2,fx,fy);
              let lx=mix(l[8],r[8],t),ly=mix(l[9],r[9],t),lz=mix(l[10],r[10],t);
              const linv=1/Math.sqrt(lx*lx+ly*ly+lz*lz);
              lx*=linv; ly*=linv; lz*=linv;
              let textureScale = finish[2],
                factor = 1;
              if (!f.solid) {
                const soft =
                  0.72 * bell(6.164 / frame.spread * (q + 0.61)) +
                  0.87 * bell(13.038 / frame.spread * (q - 0.34)) +
                  0.38 * bell(9.22 / frame.spread * (q + 0.16)) +
                  0.42 * bell(21.68 / frame.spread * (q + 0.56));
                if (film) {
                  shine = Math.min(0.92, (soft + 0.65 * bell(20.49 / frame.spread * (q + 0.33))) * finish[3]);
                  alpha += shine * (1 - alpha);
                } else {
                  shine = Math.min(0.94, shine + finish[0] * soft);
                  if (seals[0]) {
                    const x = Math.min(u, m.w - u),
                      y = Math.min(v, m.h - v);
                    if (y<seals[0] || (seals[1]<0 ? x < -seals[1] :
                        Math.min(x, Math.abs(u-seals[1]), Math.abs(m.w-u-seals[1])) < seals[0]))
                      textureScale += 0.13;
                    const dy = Math.min(Math.abs(y - seals[2]), Math.abs(y - seals[2] - seals[3]));
                    if (seals[3] && dy < 2) factor *= 1 + 0.24 * Math.cos(dy * 4) * (1 - dy * 0.5);
                  }
                  factor*=1+textureScale*frame.texture*(tz*.38+(tx*lx+ty*ly)*.38);
                  if (finish[1]) factor *= 1 - finish[1] * (0.28 + 0.15 * Math.sin(ryEnv * 10 + q * 3));
                }
              }
              const opacity = alpha + ((1 - alpha) * out[d + 3]) / 255;
              const coverage = mask && !film && !f.solid && side>0 && mask[i]/255;
              const code=fields?fields[i]:m.effect?.code;
              const kind=code&7;
              const relief=fields?fields[i+2]/127:frame.relief;
              const tint=colors[code];
              let bevel,energy,reflected,fresnel,lightDelta;
              if (coverage) {
                const rough=fields?fields[i+1]/255:frame.roughness;
                const imprint=kind===3 || kind===6 ? 1 : kind===4 ? -1 : .38;
                let vx=mix(l[11],r[11],t),vy=mix(l[12],r[12],t),vz=mix(l[13],r[13],t);
                const eyeLen=Math.hypot(vx,vy,vz)||1;
                vx/=eyeLen;vy/=eyeLen;vz/=eyeLen;
                const microSlope=frame.texture*(.012+.07*rough+finish[2]*.12);
                const press=imprint*relief*.72/127;
                const x=tx*microSlope+(mask[i+1]-128)*press;
                const y=ty*microSlope+(mask[i+2]-128)*press;
                const nz=1/Math.sqrt(x*x+y*y+1), nx=x*nz, ny=y*nz;
                const nl=Math.max(0,nx*lx+ny*ly+nz*lz);
                const hx=lx+vx,hy=ly+vy,hz=lz+vz, len=Math.hypot(hx,hy,hz)||1;
                const nh=Math.max(0,(nx*hx+ny*hy+nz*hz)/len);
                const a2=(.16+.65*rough)**2, spec=(a2/(1+(a2-1)*nh*nh))**2;
                fresnel=(1-Math.max(0,Math.min(1,(hx*vx+hy*vy+hz*vz)/len)))**5;
                const band=q+.40+.48*nx+.24*ny;
                const box=Math.exp(-band*band/(frame.spread*(.012+rough*.24)));
                const strip=bell((band-.17)/(frame.spread*(.021+.094*rough)));
                const bounce=bell((band-1)/(.15+.18*rough));
                energy=frame.intensity*(.14+.86*nl)*(.92-.39*rough)*
                  (2.2*spec+box*.86+strip*.86+bounce*.81);
                lightDelta=nl-Math.max(0,lz);
                bevel=Math.max(.32,Math.min(1.55,1+.72*lightDelta-.19*(1-nz)));
                reflected=(.34+.32*nl+energy)*(1+tz*frame.texture*(.04+.17*rough));
              }
              const grain = depth ? 1 + depth * Math.sin(rx * u + ry * v) : 1;
              for (let channel = 0; channel < 3; channel++) {
                const base = side < 0 ? liner[channel] : (ink.data[i + channel] * stockTint[channel]) / 255;
                const shadow = channel === 0 ? 23 : channel === 1 ? 26 : 36;
                let color = mix(
                  film
                    ? [148, 184, 207][channel]
                    : f.solid
                      ? 255 * f.solid[channel] * (1 - dark)
                      : mix(base * grain, shadow, dark) * factor,
                  255,
                  shine,
                );
                if (coverage) {
                  let target;
                  if (kind===3 || kind===4) {
                    const printed=code<8 ? color : 255*mix(tint[channel]*(1-dark),1,shine);
                    target=printed*bevel+255*(.31*lightDelta-.12*Math.hypot(mask[i+1]-128,mask[i+2]-128)*relief/127);
                  }else if(kind===5){
                    const varnished=code<8 ? color : mix(color,color*tint[channel],.6);
                    target=mix(varnished*.95,255,Math.min(.92,energy*.62+fresnel*.32))*bevel;
                  }else target=255*(mix(tint[channel],1,fresnel)*reflected*bevel+.46*Math.max(0,energy-.4));
                  color=mix(color,Math.max(0,Math.min(255,target)),coverage);
                }
                out[d + channel] = mix(out[d + channel], color, alpha / opacity);
              }
              out[d + 3] = 255 * opacity;
            }
            if (label && !f.solid) {
              const j =
                (Math.floor(((b + Number(ghost)) * label.height) / 2) * label.width +
                  Math.floor(a * label.width)) *
                4;
              const opacity = label.data[j + 3] / 255;
              if (!opacity) continue;
              const alpha = opacity + ((1 - opacity) * out[d + 3]) / 255;
              for (let q = 0; q < 3; q++) out[d + q] = mix(out[d + q], label.data[j + q], opacity / alpha);
              out[d + 3] = alpha * 255;
            }
          }
        }
      });
      ctx.putImageData(buffer, 0, 0);
      c.drawImage(canvas, 0, 0, W, H);
      if (!preview && width * height > 1000000) {
        canvas.width = canvas.height = 1;
        buffer = null;
      }
    };
  }
  let fallback;
  B.renderPerspective = (...args) => {
    if (B.hasWebGL()) {
      fallback = null;
      return renderer(...args);
    }
    if (!fallback) fallback = software();
    return fallback(...args);
  };
})(globalThis.Box31);
