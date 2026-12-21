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
      // Responsive layout for the built-in print only. Scale both axes by the
      // same amount, then re-anchor the motifs in the available space. Never
      // stretch a 120 x 160 illustration over a shallow lid or a narrow side.
      const k = Math.min(w / (paint === side ? 60 : 120), h / (paint === lid ? 60 : 160));
      c.translate(-w / 2, -h / 2);
      c.scale(k, k);
      paint(w / k, h / k);
      c.restore();
    }
    function front(w, h) {
      rect(0, 0, w, h, cream);
      const wide = w >= 200;
      c.save();
      c.translate(wide ? w * 0.29 - 60 : w / 2 - 60, wide ? h / 2 - 46 : (h - 160) * 0.29);
      star(18, 16, 5, leaf);
      word('C I T R U S   C L U B', 60, 18, 53, 5.3);
      star(102, 16, 5, leaf);
      word('yuzu', 60, 58, 103, 56);
      word('柚 子 气 泡 水', 60, 78, 45, 7, leaf, 700, 'Microsoft YaHei');
      c.restore();
      c.save();
      if (wide) {
        c.translate(w * 0.76 - 54, h * 0.56 - 116);
        c.rotate(-0.14);
      } else c.translate(w / 2 - 60, h - 160);
      fruit(35, 129, 41, 0.28);
      citrus(98, 135, 43, -0.21);
      petal(52, 147, 46, 2.48, leaf);
      star(72, 113, 12, cream);
      star(103, 87, 8, leaf);
      star(9, 90, 6, leaf);
      c.restore();
    }
    function side(w, h) {
      rect(0, 0, w, h, orange);
      const x = w / 2;
      star(x, h * 0.12, 9, cream);
      word('yuzu', x, h * 0.3, 39, 20, leaf);
      word('C I T R U S', x, h * 0.38, 27, 5);
      rect(x - 20, h * 0.45, 40, 0.8, leaf);
      for (let i = 0; i < 5; i++) rect(x - 20, h * 0.5 + 4 * i, i === 4 ? 22 : 40, 0.8, leaf);
      fruit(w - 5, h - 31, 18, -0.18);
      petal(w - 14, h - 24, 18, -2.38, leaf);
      rect(10, h - 34, 24, 22, cream);
      for (let i = 0; i < 39; i += 2 + (i % 3)) rect(12 + i / 2, h - 31, 0.5 + (i % 2) * 0.35, 15, leaf);
    }
    function back(w, h) {
      rect(0, 0, w, h, cream);
      citrus(w - 25, 11, 45, 0.23);
      petal(w - 46, 37, 31, 3.18, leaf);
      const x = w / 2 - 9;
      word('yuzu', x, h / 2 - 2, 81, 39);
      word('C I T R U S   C L U B', x, h / 2 + 16, 61, 6);
      star(x + 53, h / 2 + 5, 8, leaf);
      fruit(w - 43, h - 4, 41, -0.23);
      citrus(6, h - 5, 38, 0);
    }
    function lid(w, h) {
      rect(0, 0, w, h, leaf);
      word('yuzu', w / 2, h / 2 + 7, 57, 25, cream);
      for (const d of [-43, 43]) star(w / 2 + d, h / 2, 4, cream);
    }
    rect(0, 0, m.w, m.h, orange);
    if (m.tube) {
      const {xs,flip,ends}=m.tube;
      for (const [i,paint] of [side,front,side,back].entries()) {
        const x=flip?m.w-xs[i+1]:xs[i], w=xs[i+1]-xs[i];
        unit(x,m.ys[0],w,m.ys[1]-m.ys[0],paint);
        for (const e of ends) if (e.lid===i) unit(x,Math.min(e.tongue,e.roots[i]),w,
          Math.abs(e.tongue-e.roots[i]),lid,e.sign<0?Math.PI:0);
      }
      return;
    }
    if (m.rig) {
      // Only lay out the sample on the sheet. User artwork always uses the
      // original full-sheet mapping, even when it spans separate panels.
      rect(0,0,m.w,m.h,leaf);
      const seen=new Set();
      const limit=Math.max(...m.rig.panels.map(({rect:[,,w,h]})=>w*h))*.2;
      for (const f of B.rigPieces(m,1)) {
        const [x,y,w,h]=f.rect;
        if (w*h<limit || seen.has(f.rigFace)) continue;
        seen.add(f.rigFace);
        const vertical=Math.abs(f.n[1])<.7;
        const flip=vertical?f.v[1]<0:f.v[2]<0;
        c.save();
        c.beginPath();
        for(const uv of m.rig.panels[f.rigFace].fragments) {
          c.moveTo(...uv[0]);
          for(let i=1;i<uv.length;i++) c.lineTo(...uv[i]);
          c.closePath();
        }
        c.clip();
        unit(x,y,w,h,w>h*1.8?lid:w<h*.57?side:front,flip?Math.PI:0);
        c.restore();
      }
      return;
    }
    if (m.product && !m.pouch) {
      if (m.product === 'band') {
        for (const [i, paint] of [front, side, back, side].entries())
          unit(m.xs[i], 0, m.xs[i + 1] - m.xs[i], m.h, paint);
      } else {
        const w = m.w * 0.44;
        unit(0, 0, m.w, m.h, lid);
        unit((m.w - w) / 2, 0, w, m.h, front);
      }
      return;
    }
    if (m.kit) {
      for (const [i, s] of m.kit.sheets.entries()) {
        const { x, y, w, h, l, r, a, b, ys } = s;
        rect(x, y, w, h, i ? leaf : orange);
        if (s.xs) {
          for (let j=0;j<4;j++) unit(s.xs[j],y,s.xs[j+1]-s.xs[j],h,lid);
        } else if (ys && m.kit.style===3) {
          for (let j=0;j<5;j++) unit(l,ys[j],w,ys[j+1]-ys[j],j===2?back:lid,j>=3?Math.PI:0);
        } else if (!ys) {
          unit(l, a, r - l, b - a, i ? front : back, i ? 0 : Math.PI);
          unit(l, y, r - l, a - y, lid, i ? Math.PI : 0);
          unit(l, b, r - l, y + h - b, lid, i ? 0 : Math.PI);
        } else {
          unit(l, ys[0], w, ys[1] - ys[0], back, Math.PI);
          unit(l, ys[1], w, ys[2] - ys[1], lid, Math.PI);
          unit(l, ys[2], w, ys[3] - ys[2], front);
          if (ys.length > 4) unit(l, ys[3], w, ys[4] - ys[3], lid);
        }
      }
      return;
    }
    if (m.pouch) {
      const [W, , H] = m.dims;
      if (m.pouch.fin) {
        unit(0,0,m.xs[0],H,back);
        unit(m.xs[1],0,m.xs[0],H,back);
        unit(m.xs[0],0,W,H,front);
        return;
      }
      unit(0, 0, W, H, front);
      if (m.pouch.joined) unit(0, m.h-H, W, H, back, Math.PI);
      else unit(W + m.pouch.gap, 0, W, H, back);
      return;
    }
    if (m.wrap) {
      const [l, r] = m.xs,
        { a, u, v, b } = m.wrap;
      unit(l, 0, r - l, a, lid);
      unit(l, a, r - l, u - a, front);
      unit(l, u, r - l, v - u, back, Math.PI);
      unit(l, v, r - l, b - v, front, Math.PI);
      unit(l, b, r - l, m.h - b, lid, Math.PI);
      return;
    }
    if (m.panels) {
      for (const [i, { l, r, a, b, depth }] of m.panels.entries()) {
        unit(l, a, r - l, b - a, [front, side, back, side][i]);
        for (const y of [a - depth, b]) {
          if (i % 2) rect(l, y, r - l, depth, lime);
          else unit(l, y, r - l, depth, lid, (i === 2) === (y === b) ? 0 : Math.PI);
        }
      }
      return;
    }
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
    m.stock = B.stockOf(m.p);
    m.outline = B.outline(m);
    m.clip = new Path2D();
    m.ready = m.outline.ratio > 0.1;
    if (m.ready)
      for (const ring of m.outline.paperRings || m.outline.rings) {
        m.clip.moveTo(...ring[0]);
        for (const q of ring.slice(1)) m.clip.lineTo(...q);
        m.clip.closePath();
      }
    if (m.windowCuts) for (const cut of m.windowCuts) m.clip.addPath(new Path2D(B.path(cut)));
    m.lines = m.list.map((it) => ({ type: it.type, path: new Path2D(B.path(it)) }));
    const a = document.createElement('canvas'),
      max = art.quality || 3000,
      s = Math.min(max / Math.max(m.w, m.h), Math.sqrt(4800000 * (max / 3000) ** 2 / (m.w * m.h)));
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
      c.save();
      c.translate(m.w / 2 + art.x, m.h / 2 + art.y);
      c.drawImage(im, -w / 2, -h / 2, w, h);
      c.restore();
    } else if (art.enabled && art.sample) sample(c, m);
    if (art.enabled && m.kit && art.patches) {
      for (const { name, x, y, w, h } of m.kit.sheets) {
        const patch = art.patches[name];
        if (!patch) continue;
        c.fillStyle = '#fffefa';
        c.fillRect(x, y, w, h);
        c.drawImage(patch.image, x, y, w, h);
      }
    }
    m.atlas = a;
    return m;
  }
  function cropped(m) {
    const a = document.createElement('canvas');
    a.width = m.atlas.width;
    a.height = m.atlas.height;
    const c = a.getContext('2d');
    c.save();
    c.scale(a.width / m.w, a.height / m.h);
    c.clip(m.clip, 'evenodd');
    c.drawImage(m.atlas, 0, 0, m.w, m.h);
    c.restore();
    return a;
  }
  Object.assign(B, { prepare, cropped });
})(globalThis.Box31);
