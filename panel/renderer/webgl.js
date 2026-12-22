(function (B) {
  'use strict';
  const { overlay, studio, micro, mesh } = B.raster;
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
  B.raster.drawGPU = (...args) => renderer(...args);
})(globalThis.Box31);
