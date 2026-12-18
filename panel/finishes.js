// A separate registration plate is shared by the workbench and both renderers.
// R = coverage, G / B = neighbouring coverage for relief lighting.
(function (B) {
  'use strict';
  B.finishPlate = (m, spec) => {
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
    c.restore();
    const mask = c.getImageData(0, 0, width, height),
      data = mask.data;
    const d = Math.max(1, Math.round(sx * 0.24)) * 4 * (width + 1);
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
      data[i + 1] = data[i - d] || 0;
      data[i + 2] = data[i + d] || 0;
      if (!data[i]) continue;
      const edge = (data[i + 2] - data[i + 1]) * (k === 3 || k === 6 ? -1 : 1);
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
    const [x, y, r, b] = B.bounds([m.windowCut]);
    const g = c.createLinearGradient(x, y, r, b);
    const frost = m.p.windowFilm === 2;
    const base = frost ? 'rgba(211,226,238,.65)' : 'rgba(132,190,223,.19)';
    for (const stop of [0, 0.23, 0.29, 0.34, 0.39, 0.42, 0.46, 0.76, 0.86, 1])
      g.addColorStop(stop, [0.29, 0.42, 0.86].includes(stop) ? 'rgba(255,255,255,.65)' : base);
    c.save();
    c.fillStyle = g;
    c.fill(new Path2D(B.path(m.windowCut)));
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
