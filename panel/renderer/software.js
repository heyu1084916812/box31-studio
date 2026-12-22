(function (B) {
  'use strict';
  const { overlay, studio, micro, mesh } = B.raster;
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
  B.raster.software = software;
})(globalThis.Box31);
