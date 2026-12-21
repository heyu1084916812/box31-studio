// A separate registration plate is shared by the workbench and both renderers.
// R is printable coverage. G/B store the two signed slopes of the die edge.
(function (B) {
  'use strict';
  B.finishPlate = (m, spec) => {
    delete m.effect;
    if (!spec.kind || (spec.source === 'mask' && !spec.image)) return;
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
    if (!picking) c.fillRect(0, 0, width, height);
    c.save();
    c.scale(sx, sy);
    c.clip(m.clip, 'evenodd');
    if (picking) {
      if (spec.area) {
        c.beginPath();
        c.rect(...spec.area);
        c.clip();
      }
      c.drawImage(m.atlas, 0, 0, m.w, m.h);
    } else if (spec.source === 'mask') c.drawImage(spec.image, 0, 0, m.w, m.h);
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
      if (picking) c.clearRect(...box);
      else { c.fillStyle='white'; c.fillRect(...box); }
    }
    c.restore();
    const mask = c.getImageData(0, 0, width, height),
      data = mask.data;
    const dx = Math.max(1,Math.round(sx*.35)), dy = Math.max(1,Math.round(sy*.35));
    for (let i = 0; i < data.length; i += 4) {
      if (picking) {
        const delta = Math.max(
          Math.abs(data[i] - spec.color[0]),
          Math.abs(data[i + 1] - spec.color[1]),
          Math.abs(data[i + 2] - spec.color[2]),
        );
        data[i] = data[i + 3] * Math.min(1, Math.max(0, (42 - delta) / 24));
        data[i + 3] = 255;
        continue;
      }
      const a = 255 - Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = a;
    }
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
    return {mask,layer};
  };
  B.printable = spec => !!spec.kind && (spec.source==='pick' ? !!spec.color :
    spec.source==='mask' ? !!spec.image : !!spec.text.trim());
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
    for (const spec of active) {
      const pixels=B.finishPlate(m,spec);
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
    m.effect={...result,fields};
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
