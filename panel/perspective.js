// One perspective pipeline for WebGL 2 and software-only Illustrator hosts.
(function (B) {
  'use strict';
  const vertex = `#version 300 es
    layout(location=0) in vec3 clipXYW;
    layout(location=1) in vec2 sheetMM;
    layout(location=2) in vec2 lighting;
    layout(location=3) in vec2 reflected;
    out vec2 env;
    out vec2 lightPair;
    out vec2 uv;
    void main() {
      gl_Position = vec4(clipXYW.xy, .1*(clipXYW.z-1.), clipXYW.z);
      uv = sheetMM;
      env=reflected;
      lightPair = lighting;
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D art, overlay, plate;
    uniform vec3 solid;
    uniform int processID;
    uniform float angle;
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
      float soft=exp(-38.*(q+.61)*(q+.61))*.72+exp(-170.*(q-.34)*(q-.34))*.87
        +exp(-85.*(q+.16)*(q+.16))*.38;
      float stripe=exp(-470.*(q+.56)*(q+.56))*.42;
      if (film){
        float glint=min(.92,(soft+stripe+.65*exp(-420.*(q+.33)*(q+.33)))*finish.w);
        ink.a+=glint*(1.-ink.a);
        color=mix(vec3(.58,.72,.81),vec3(1.),glint);
      } else {
        float grain=sin(dot(floor(uv*6.),vec2(24.129,81.71)))*sin(uv.y*18.+sin(uv.x*4.));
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
        color*=1.+textureScale*grain;
        color*=1.-finish.y*(.28+.15*sin(env.y*10.+q*3.));
        shine=clamp(shine+finish.x*(soft+stripe),0.,.94);
        color=mix(color,vec3(1.),shine);
      }
      color = mix(color, vec3(.21,.16,.10), .22 * (1. - smoothstep(0., .8, min(edge.x,edge.y))));
      if (processID>0 && !inside) {
        vec3 mask = texture(plate,st).rgb;
        float light = .5+.5*cos(uv.x*.18+uv.y*.09+angle);
        float relief = (mask.b-mask.g)*.55;
        vec3 metal = processID==2 ? vec3(.52,.58,.66) : vec3(.65,.39,.05);
        vec3 target = mix(metal,processID==2?vec3(1.):vec3(1.,.95,.63),light);
        if (processID==3 || processID==4) target = color*.91 + (processID==3 ? -relief : relief);
        if (processID==5) target = mix(color*.88,vec3(1.),.65*pow(light,5.));
        if (processID==6) target -= relief;
        color = mix(color,target,mask.r);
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
    const strength = stock.sheen * (stock.metal ? 1.53 : m.pouch ? 1.25 : 0.7);
    const finish = [
      strength * frame.intensity,
      stock.metal ? Math.min(1, strength * 2) : 0,
      stock.fiber,
      frame.intensity * (p.windowFilm === 2 ? 0.55 : 0.96),
    ];
    const rect = m.windowCut && p.windowFilm ? B.bounds([m.windowCut]) : [-1, -1, -1, -1];
    const seals = m.pouch ? [p.seal, m.pouch.fin ? -m.pouch.fin : m.pouch.side ? 0 : p.bagW, p.zipY, p.zipper ? p.zipW : 0] : [0, 0, 0, 0];
    return { finish, rect, seals };
  }
  function mesh(W, H, frame, sorted, mark, t, m) {
    const vertices = [],
      calls = [];
    function append(f) {
      const side = frame.facing(f);
      if (Math.abs(side) < 0.0001) return;
      const first = vertices.length / 9;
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
      for (const [j, p] of f.poly.entries()) {
        const [x, y, w] = frame.project(p),
          d = p.map((v, i) => v - f.o[i]);
        const du = dot(d, f.u),
          dv = dot(d, f.v);
        vertices.push(
          ((2 * frame.cx) / W - 1) * w + (2 * x) / W,
          (1 - (2 * frame.cy) / H) * w - (2 * y) / H,
          w,
          f.uv ? f.uv[j][0] : (du * vv - dv * uv) / det,
          f.uv ? f.uv[j][1] : (dv * uu - du * uv) / det,
          ...(flat || light({ n: f.normals[j] })),
          ...frame.reflection(p, f.normals?.[j] || f.n),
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
    const u = {};
    for (const name of [
      'art',
      'overlay',
      'plate',
      'solid',
      'processID',
      'angle',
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
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 36, 20);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 36, 28);
    let lastAtlas, lastMark, lastScale;
    function upload(unit, image) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      if (!unit) gl.generateMipmap(gl.TEXTURE_2D);
      if (unit !== 2) image.width = image.height = 1;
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
      gl.uniform1i(u.processID, m.effect?.kind || 0);
      gl.uniform1f(u.angle, frame.half[0] * 5 + frame.half[1] * 3);
      if (atlas !== lastAtlas) {
        upload(0, B.previewCrop({ ...m, atlas }));
        if (m.effect) upload(2, m.effect.plate);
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
    let buffer, source, ink, mask, label, lastMark, scale;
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
      if (source !== atlas) {
        source = atlas;
        const plate = m.effect?.plate;
        mask = plate && plate.getContext('2d').getImageData(0, 0, plate.width, plate.height).data;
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
      const kind = m.effect?.kind,
        angle = frame.half[0] * 5 + frame.half[1] * 3;
      const { finish, rect: win, seals } = studio(m, frame);
      const bell = (x) => Math.exp(-x * x);
      const [rx, ry, depth] = B.surface(m.stock, frame);
      const mix = (a, b, r) => a + (b - a) * r;
      const hit = (r, u, v) => r && u >= r[0] && v >= r[1] && u <= r[0] + r[2] && v <= r[1] + r[3];
      calls.forEach(({ f, first, side }, index) => {
        const tint = m.stock.face,
          liner = m.stock.back;
        const ghost = index >= n;
        const pts = f.poly.map((_, j) => {
          const i = (first + j) * 9,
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
              let textureScale = finish[2],
                factor = 1;
              if (!f.solid) {
                const soft =
                  0.72 * bell(6.164 * (q + 0.61)) +
                  0.87 * bell(13.038 * (q - 0.34)) +
                  0.38 * bell(9.22 * (q + 0.16)) +
                  0.42 * bell(21.68 * (q + 0.56));
                if (film) {
                  shine = Math.min(0.92, (soft + 0.65 * bell(20.49 * (q + 0.33))) * finish[3]);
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
                  if (textureScale)
                    factor *=
                      1 +
                      textureScale *
                        Math.sin(Math.floor(u * 6) * 24.129 + Math.floor(v * 6) * 81.71) *
                        Math.sin(v * 18 + Math.sin(u * 4));
                  if (finish[1]) factor *= 1 - finish[1] * (0.28 + 0.15 * Math.sin(ryEnv * 10 + q * 3));
                }
              }
              const opacity = alpha + ((1 - alpha) * out[d + 3]) / 255;
              const coverage = mask && !f.solid && side > 0 && mask[i] / 255;
              const light = coverage && 0.5 + 0.5 * Math.cos(u * 0.18 + v * 0.09 + angle);
              const grain = depth ? 1 + depth * Math.sin(rx * u + ry * v) : 1;
              for (let channel = 0; channel < 3; channel++) {
                const base = side < 0 ? liner[channel] : (ink.data[i + channel] * tint[channel]) / 255;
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
                  const relief = (mask[i + 2] - mask[i + 1]) * 0.55;
                  let target =
                    kind === 2
                      ? mix([133, 148, 168][channel], 255, light)
                      : mix([166, 99, 13][channel], [255, 242, 161][channel], light);
                  if (kind === 3 || kind === 4) target = color * 0.91 + (kind === 3 ? -relief : relief);
                  if (kind === 5) target = mix(color * 0.88, 255, 0.65 * Math.pow(light, 5));
                  if (kind === 6) target -= relief;
                  color = mix(color, target, coverage);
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
