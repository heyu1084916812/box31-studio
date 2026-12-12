// One perspective pipeline for WebGL 2 and software-only Illustrator hosts.
(function (B) {
  'use strict';
  const vertex = `#version 300 es
    layout(location=0) in vec3 clipXYW;
    layout(location=1) in vec2 sheetMM;
    out vec2 uv;
    void main() {
      gl_Position = vec4(clipXYW.xy, 0., clipXYW.z);
      uv = sheetMM;
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D art, overlay;
    uniform vec2 sheet;
    uniform vec4 border, hole0, hole1;
    uniform vec3 faceTint, liner, rib;
    uniform float dark, shine;
    uniform bool inside, marked, ghost;
    out vec4 result;
    bool excluded(vec4 r) {
      return all(greaterThanEqual(uv, r.xy)) && all(lessThan(uv, r.zw));
    }
    void main() {
      vec2 st = uv / sheet;
      vec4 ink = texture(art, st);
      vec2 edge = min(uv - border.xy, border.zw - uv) / max(fwidth(uv), vec2(0.00001));
      if (excluded(hole0) || excluded(hole1)) discard;
      if (ghost) {
        result = texture(overlay, vec2(st.x, (st.y + 1.) * .5));
        return;
      }
      if (ink.a < .015) discard;
      vec3 color = inside ? liner : faceTint * ink.rgb / ink.a;
      if (rib.z>0.) color *= 1. + rib.z * sin(dot(uv,rib.xy));
      color = mix(color, vec3(23.,26.,36.) / 255., dark);
      color = mix(color, vec3(1.), shine);
      color = mix(color, vec3(.21,.16,.10), .22 * (1. - smoothstep(0., .8, min(edge.x,edge.y))));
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
  function mesh(W, H, frame, sorted, mark, t) {
    const vertices = [],
      calls = [];
    function append(f) {
      const side = frame.facing(f);
      if (Math.abs(side) < 0.0001) return;
      const first = vertices.length / 5;
      // Invert the actual tangent basis, not a unit-vector approximation:
      // BSP intersections, caliper relief and flexible tabs share the same UVs.
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const uu = dot(f.u, f.u),
        vv = dot(f.v, f.v),
        uv = dot(f.u, f.v),
        det = uu * vv - uv * uv;
      if (det < 1e-12) return;
      for (const p of f.poly) {
        const [x, y, w] = frame.project(p),
          d = p.map((v, i) => v - f.o[i]);
        const du = dot(d, f.u),
          dv = dot(d, f.v);
        vertices.push(
          ((2 * frame.cx) / W - 1) * w + (2 * x) / W,
          (1 - (2 * frame.cy) / H) * w - (2 * y) / H,
          w,
          (du * vv - dv * uv) / det,
          (dv * uu - du * uv) / det,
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
    const gl = surface.getContext('webgl2', { alpha: true, antialias: true, depth: false, stencil: false });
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
      'sheet',
      'inside',
      'marked',
      'ghost',
      'border',
      'dark',
      'faceTint',
      'liner',
      'shine',
      'rib',
      'hole0',
      'hole1',
    ])
      u[name] = gl.getUniformLocation(program, name);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    for (const unit of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.uniform1i(unit ? u.overlay : u.art, unit);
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
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    let lastAtlas, lastMark, lastScale;
    function upload(unit, image) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      if (!unit) gl.generateMipmap(gl.TEXTURE_2D);
      image.width = image.height = 1;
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
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (atlas !== lastAtlas) {
        upload(0, B.cropped({ ...m, atlas }));
        lastAtlas = atlas;
      }
      labels(m, mark, frame.s);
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
      const { vertices, calls, n } = mesh(W, H, frame, sorted, mark, t);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STREAM_DRAW);
      gl.uniform1i(u.ghost, 0);
      calls.forEach(({ f, first, side }, i) => {
        if (i === n) gl.uniform1i(u.ghost, 1);
        gl.uniform1i(u.inside, side < 0 ? 1 : 0);
        gl.uniform1f(u.dark, frame.shade(f, side));
        gl.uniform1f(u.shine, B.sheen(m.stock, f, frame, side));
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
    let buffer, source, ink, label, lastMark, scale;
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
        ink = pixels(B.cropped({ ...m, atlas }));
      }
      if (mark?.used && (lastMark !== mark || scale !== frame.s)) {
        label = pixels(overlay(m, mark, frame.s));
        lastMark = mark;
        scale = frame.s;
      } else if (!mark?.used) label = lastMark = null;
      const { vertices, calls, n } = mesh(W, H, frame, sorted, mark, t),
        out = buffer.data;
      const [rx, ry, depth] = B.surface(m.stock, frame);
      const mix = (a, b, r) => a + (b - a) * r;
      const hit = (r, u, v) => r && u >= r[0] && v >= r[1] && u <= r[0] + r[2] && v <= r[1] + r[3];
      calls.forEach(({ f, first, side }, index) => {
        const tint = m.stock.face,
          liner = m.stock.back,
          shine = B.sheen(m.stock, f, frame, side);
        const ghost = index >= n,
          dark = frame.shade(f, side);
        const pts = f.poly.map((_, j) => {
          const i = (first + j) * 5,
            inv = 1 / vertices[i + 2];
          return [
            ((1 + vertices[i] * inv) * width) / 2,
            ((1 - vertices[i + 1] * inv) * height) / 2,
            vertices[i + 3] * inv,
            vertices[i + 4] * inv,
            inv,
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
            const q = [mix(a[0], b[0], t), mix(a[2], b[2], t), mix(a[3], b[3], t), mix(a[4], b[4], t)];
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
              if (ink.data[i + 3] < 128) continue;
              const grain = depth ? 1 + depth * Math.sin(rx * u + ry * v) : 1;
              for (let channel = 0; channel < 3; channel++) {
                const base = side < 0 ? liner[channel] : (ink.data[i + channel] * tint[channel]) / 255;
                const shadow = channel === 0 ? 23 : channel === 1 ? 26 : 36;
                out[d + channel] = mix(mix(base * grain, shadow, dark), 255, shine);
              }
              out[d + 3] = 255;
            }
            if (label) {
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
