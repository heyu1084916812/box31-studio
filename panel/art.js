// Local print sample: one continuous sheet, never a separate 3D skin.
(function (B) {
  'use strict';
  const TAU = 2 * Math.PI,
    cream = '#fff2c7',
    leaf = '#124b39',
    lime = '#bada54',
    orange = '#ff741d',
    red = '#f44c1e';
  function sample(c, m) {
    function ellipse(x, y, w, h, color, rot = 0) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, rot, 0, TAU);
      c.fill();
    }
    function petal(x, y, w, rot, clr) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(w, w);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(0.2, -0.37, 0.67, -0.39, 1, 0);
      c.bezierCurveTo(0.66, 0.31, 0.22, 0.32, 0, 0);
      c.fillStyle = clr;
      c.fill();
      c.restore();
    }
    function star(x, y, s, clr) {
      for (let i = 0; i < 6; i++) petal(x, y, s, (i * TAU) / 6, clr);
      ellipse(x, y, s * 0.23, s * 0.23, orange);
    }
    function fruit(x, y, r, rot) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(r, r);
      ellipse(0, 0, 1, 0.94, orange);
      ellipse(-0.4, -0.35, 0.34, 0.135, '#ff9c2f', -0.68);
      petal(0, -0.85, 1.12, -0.33, leaf);
      petal(0.02, -0.86, 0.72, 3.5, lime);
      ellipse(-0.02, -0.86, 0.09, 0.05, leaf);
      for (let j = 0; j < 19; j++) {
        let an = j * 0.76;
        ellipse(
          0.26 + 0.46 * Math.cos(an) * Math.sin(j * 5),
          0.27 + 0.45 * Math.sin(an),
          0.026,
          0.022,
          red,
        );
      }
      c.restore();
    }
    function citrus(x, y, r, rot) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.scale(r, r);
      ellipse(0, 0, 1, 1, red);
      ellipse(0, 0, 0.935, 0.935, cream);
      for (let i = 0; i < 9; i++) {
        c.rotate(TAU / 9);
        c.fillStyle = i % 3 === 1 ? '#ff921c' : orange;
        c.beginPath();
        c.moveTo(0.09, 0.022);
        c.lineTo(0.81, 0.024);
        c.quadraticCurveTo(0.91, 0.028, 0.88, 0.15);
        c.arc(0, 0, 0.89, 0.17, 0.52);
        c.quadraticCurveTo(0.75, 0.51, 0.65, 0.52);
        c.lineTo(0.068, 0.051);
        c.closePath();
        c.fill();
        if (i % 3 === 1) ellipse(0.45, 0.16, 0.1, 0.031, cream, 0.33);
      }
      c.restore();
    }
    function word(text, x, y, w, size, color = leaf, weight = 900, face = 'Arial Black, Arial') {
      c.save();
      c.translate(x, y);
      c.textAlign = 'center';
      c.fillStyle = color;
      c.font = `${weight} ${size}px ${face}, sans-serif`;
      c.scale(w / c.measureText(text).width, 1);
      c.fillText(text, 0, 0);
      c.restore();
    }
    function rect(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function unit(x, y, w, h, paint, rotate = 0) {
      if (w <= 0 || h <= 0) return;
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(x + w / 2, y + h / 2);
      c.rotate(rotate);
      c.scale(w / 120, h / 160);
      c.translate(-60, -80);
      paint();
      c.restore();
    }
    function front() {
      rect(0, 0, 120, 160, cream);
      star(18, 16, 5, leaf);
      word('C I T R U S   C L U B', 60, 18, 53, 5.3);
      star(102, 16, 5, leaf);
      word('yuzu', 60, 58, 103, 56);
      word('柚 子 气 泡 水', 60, 78, 45, 7, leaf, 700, 'Microsoft YaHei');
      fruit(35, 129, 41, 0.28);
      citrus(98, 135, 43, -0.21);
      petal(52, 147, 46, 2.48, leaf);
      star(72, 113, 12, cream);
      star(103, 87, 8, leaf);
      star(9, 90, 6, leaf);
    }
    function side() {
      rect(0, 0, 120, 160, orange);
      star(60, 21, 15, cream);
      word('yuzu', 60, 49, 78, 24, leaf);
      word('C I T R U S', 60, 62, 53, 5.8);
      rect(21, 73, 78, 0.8, leaf);
      for (let i = 0; i < 5; i++) rect(21, 81 + 4 * i, i === 4 ? 43 : 78, 0.8, leaf);
      fruit(104, 128, 25, 0.18);
      petal(69, 135, 27, -2.38, leaf);
      rect(20, 126, 47, 22, cream);
      for (let i = 0; i < 39; i += 2 + (i % 3)) rect(24 + i, 129, 1 + (i % 2) * 0.7, 15, leaf);
    }
    function back() {
      rect(0, 0, 120, 160, cream);
      citrus(95, 11, 45, 0.23);
      petal(74, 37, 31, 3.18, leaf);
      word('yuzu', 51, 78, 81, 39);
      word('C I T R U S   C L U B', 51, 96, 61, 6);
      star(104, 85, 8, leaf);
      fruit(77, 156, 41, -0.23);
      citrus(6, 155, 38, 0);
    }
    function lid() {
      rect(0, 0, 120, 160, leaf);
      word('yuzu', 60, 98, 57, 58, cream);
      star(17, 80, 7, cream);
      star(103, 80, 7, cream);
    }
    rect(0, 0, m.w, m.h, orange);
    if (m.p.slian === 0) {
      const [l, r] = m.xs,
        [a, b, d, e] = m.ys;
      unit(l, a, r - l, b - a, front);
      unit(l, b, r - l, d - b, lid);
      unit(l, d, r - l, e - d, back, Math.PI);
      unit(l, e, r - l, m.h - e, lid);
      unit(l, 0, r - l, a, lid);
      return;
    }
    const [y, b] = m.ys;
    for (let i = 0; i < 4; i++) {
      const x = m.xs[i],
        w = Math.min(m.w, m.xs[i + 1]) - x;
      if (w <= 0) continue;
      unit(x, y, w, b - y, [front, side, back, side][i]);
      if (i % 2 === 0) {
        let depth = Math.min(y, m.dims[1]);
        unit(x, y - depth, w, depth, lid, i ? Math.PI : 0);
        unit(x, b, w, Math.min(m.h - b, m.dims[1]), lid, i ? 0 : Math.PI);
      } else {
        rect(x, 0, w, y, lime);
        rect(x, b, w, m.h - b, lime);
      }
    }
  }
  function prepare(m, art) {
    m.outline = B.outline(m);
    m.clip = new Path2D();
    m.ready = m.outline.ratio > 0.1;
    if (m.ready)
      for (const ring of m.outline.rings) {
        m.clip.moveTo(...ring[0]);
        for (const q of ring.slice(1)) m.clip.lineTo(...q);
        m.clip.closePath();
      }
    m.lines = m.list.map((it) => ({ type: it.type, path: new Path2D(B.path(it)) }));
    const a = document.createElement('canvas'),
      s = Math.min(3000 / Math.max(m.w, m.h), Math.sqrt(4800000 / (m.w * m.h)));
    a.width = Math.max(1, Math.round(m.w * s));
    a.height = Math.max(1, Math.round(m.h * s));
    const c = a.getContext('2d');
    c.scale(a.width / m.w, a.height / m.h);
    c.fillStyle = '#fffefa';
    c.fillRect(0, 0, m.w, m.h);
    if (art.enabled && art.image) {
      const im = art.image;
      let w = m.w,
        h = m.h;
      if (art.fit !== 'fill') {
        const f = Math[art.fit === 'cover' ? 'max' : 'min'](w / im.width, h / im.height);
        w = im.width * f;
        h = im.height * f;
      }
      w *= art.scale / 100;
      h *= art.scale / 100;
      c.translate(m.w / 2 + art.x, m.h / 2 + art.y);
      c.drawImage(im, -w / 2, -h / 2, w, h);
    } else if (art.enabled && art.sample) sample(c, m);
    m.atlas = a;
    return m;
  }
  function cropped(m) {
    const a = document.createElement('canvas');
    a.width = m.atlas.width;
    a.height = m.atlas.height;
    const c = a.getContext('2d');
    c.scale(a.width / m.w, a.height / m.h);
    c.clip(m.clip, 'evenodd');
    c.drawImage(m.atlas, 0, 0, m.w, m.h);
    return a;
  }
  Object.assign(B, { prepare, cropped });
})(globalThis.Box31);
