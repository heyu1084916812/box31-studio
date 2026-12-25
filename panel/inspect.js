// Screen-only inspection overlays. Never paint the artwork atlas or alter exported paths.
(function (B) {
  'use strict';
  function inspect(m, key, conflict=false) {
    const { p, xs, ys, w, h } = m,
      type = p.slian,
      [a, b] = type === 0 ? ys.slice(2) : ys,
      axis = B.dimensionKeys(type, p).indexOf(key),
      stroke = new Path2D(),
      fill = new Path2D(),
      pins = [];
    let used = false,
      xray = true;
    function line(x, y, u, v) {
      stroke.moveTo(x, y);
      stroke.lineTo(u, v);
      used = true;
    }
    function box(l, t, r, d) {
      if (r <= l || d <= t) return;
      fill.rect(l, t, r - l, d - t);
      stroke.rect(l, t, r - l, d - t);
      used = true;
    }
    function trace(it, solid = false) {
      const path = new Path2D(B.path(it));
      stroke.addPath(path);
      if (solid) fill.addPath(path);
      used = true;
    }
    function locks(holesOnly) {
      for (const it of m.slots) {
        trace(it, true);
        const [l, y, r, b] = B.bounds([it]);
        pins.push([(l + r) / 2, (y + b) / 2]);
      }
      if (holesOnly) return;
      for (const { lock } of m.lids)
        if (lock) {
          const path = m.list.find(
            (it) =>
              it.type === 'cut' &&
              Math.abs(it.ps[0][0][0] - lock.l) < 0.01 &&
              Math.abs(it.ps[0][0][1] - lock.anchor) < 0.01,
          );
          if (path) trace(path, true);
        }
    }
    if (m.product || ['fillLevel','gusset'].includes(key)) {
      stroke.addPath(m.clip);
      return { stroke, fill, used: true, xray: false, key, pins };
    }
    if (m.windowCut && ['bagWindow','windowShape','waveDepth','wrapWindow','kitWinW','kitWinH','bagWinW','bagWinH','hzkc', 'hzkc2', 'kccd4', 'kcgd4', 'kcbg4', 'windowX', 'windowY', 'windowFilm'].includes(key)) {
      for (const it of B.windowPaths(m)) trace(it, true);
      return { stroke, fill, used, xray: false, key, pins };
    }
    if (m.kit && !['scale', 'x', 'y'].includes(key)) {
      const [base, cover] = m.kit.sheets;
      const { l, r, a, b } = base;
      xray = false;
      if (key === 'kitGauge') {
        for (const it of m.list) if (it.type === 'crease') trace(it);
      } else if (key === 'sheetGap') {
        line(base.w, base.y, base.w, base.y + base.h);
        line(cover.x, cover.y, cover.x, cover.y + cover.h);
      } else if (key === 'clearance') {
        for (const it of m.list) if (it.type === 'cut' && it.part === cover.name) trace(it);
      } else if (key === 'sleeveTab') {
        xray = true;
        const strip = m.kit.sheets[2];
        if (strip) box(strip.xs[4],strip.y,strip.xs[5],strip.y+strip.h);
        else box(cover.l, cover.ys[4], cover.r, cover.b);
      } else if (key==='collarRise') {
        const strip = m.kit.sheets[2];
        box(strip.x,strip.y,strip.x+strip.w,strip.y+p.collarRise);
      } else if (key==='cordD' || key==='tieWidth') {
        for (const slot of m.slots) trace(slot,true);
      } else if (key==='beltWidth' || key==='doorGap') {
        for (const it of m.list) if (it.type==='cut' && it.part===cover.name) trace(it);
      } else if (axis === 0 || axis === 1) {
        xray = true;
        if (axis === 0) for (const y of [a, b]) line(l, y, r, y);
        else for (const x of [l, r]) line(x, a, x, b);
      } else if (axis === 2 || key === 'lidDrop') {
        xray = true;
        const part = axis === 2 ? base : cover;
        box(part.l, part.y, part.r, part.a);
        box(part.l, part.b, part.r, part.y + part.h);
        for (const end of part.ends)
          if (end.kind === 1) box(Math.min(end.root, end.tip), end.y, Math.max(end.root, end.tip), end.z);
      } else {
        stroke.addPath(m.clip);
        used = true;
      }
      return { stroke, fill, used, xray, key, pins };
    }
    if ((m.panels || m.wrap || m.pouch) && !['scale', 'x', 'y'].includes(key)) {
      xray = false;
      if (['caseStyle', 'pouchStyle', 'slian', 'filmGauge'].includes(key)) {
        stroke.addPath(m.clip);
        used = true;
      } else if (key === 'board') {
        for (const it of m.list) if (it.type === 'crease') trace(it);
      } else if (m.panels) {
        if (['glue', 'seamSide'].includes(key)) {
          box(...m.glueBounds);
          xray = true;
        }
        for (const [i, f] of m.panels.entries()) {
          const { l, r, a, b, depth } = f;
          if (axis === 2) line(l, a, l, b);
          if (axis === i % 2) for (const y of [a, b]) line(l, y, r, y);
          if (key === 'slot')
            for (const x of [l + m.pad, r - m.pad]) {
              line(x, a, x, a - depth);
              line(x, b, x, b + depth);
            }
          if (key === 'overlap' && i % 2 === 0) {
            box(l + m.pad, a - depth, r - m.pad, a - depth + p.overlap);
            box(l + m.pad, b + depth - p.overlap, r - m.pad, b + depth);
            xray = true;
          }
        }
      } else if (m.wrap) {
        const { ends, a, u, v, b } = m.wrap,
          [l, r] = xs;
        if (axis === 0) for (const y of [u, v]) line(l, y, r, y);
        if (axis === 1) for (const x of [l, r]) line(x, u, x, v);
        if (axis === 2) {
          box(l, a, r, u);
          box(l, v, r, b);
        }
        if (key.startsWith('end') || key.startsWith('wing')) {
          xray = true;
          for (const { root, tip, y, z, kind } of ends)
            if ((kind === 1) === key.startsWith('end')) box(Math.min(root, tip), y, Math.max(root, tip), z);
        }
      } else {
        const { sheets, notches, joined } = m.pouch;
        if (axis !== -1)
          for (const [l, y, r, b] of sheets) {
            if (axis === 0) for (const v of [y, b]) line(l, v, r, v);
            else for (const x of [l, r]) line(x, y, x, b);
          }
        if (key === 'doubleCut' && !joined) {
          line(xs[1], 0, xs[1], h);
          line(w - xs[1], 0, w - xs[1], h);
        }
        if (key === 'tear')
          for (const [x, y, dir] of notches) {
            line(x, y, x - dir * 5, y);
            pins.push([x, y]);
          }
        if (key === 'bagRadius')
          for (const [l, y, r, b] of sheets)
            for (const x of [l, r])
              for (const v of [y, b]) {
                const d = Math.max(3, p.bagRadius);
                box(x - d, v - d, x + d, v + d);
              }
        const tag =
          key === 'finWidth' ? 'fin' : key === 'seal'
            ? 'seal'
            : key.startsWith('zip')
              ? 'zip'
              : ['hang', 'holeY'].includes(key)
                ? 'hole'
                : '';
        if (tag) for (const it of m.list) if (it.tag === tag) trace(it, tag === 'hole');
      }
      return { stroke, fill, used, xray, key, pins };
    }
    if (axis !== -1) {
      xray = false;
      if (type === 0) {
        if (axis === 0) for (const y of [a, b]) line(xs[0], y, xs[1], y);
        else for (const x of xs) line(x, axis === 1 ? a : ys[1], x, axis === 1 ? b : a);
      } else
        for (let i = 0; i < 4 && xs[i] < w; i++) {
          const l = xs[i],
            r = Math.min(xs[i + 1], w);
          if (axis === 2) line(l, a, l, b);
          else if (i % 2 === axis) for (const y of [a, b]) line(l, y, r, y);
        }
    } else if (['zkkd', 'zkkd2', 'zkwj', 'zkwj2'].includes(key)) {
      const it = m.list.find((q) => q.type === 'cut' && q.ps.some((pt) => Math.abs(pt[0][0]) < 0.001));
      if (it) trace(it, true);
      line(xs[0], a, xs[0], b);
    } else if (['zzhd1', 'zzhd2'].includes(key)) {
      xray = false;
      for (const it of m.list) if (it.type === 'crease') trace(it);
    } else if (key === 'gsgd' && m.lids.length) {
      for (const { side, sign, end } of m.lids)
        box(xs[side], sign < 0 ? 0 : end, xs[side + 1], sign < 0 ? end : h);
    } else if (['csk', 'ckgd', 'ckkdd', 'cskk4', 'cskd', 'csgd'].includes(key) && m.slots.length) {
      locks(!['cskd', 'csgd'].includes(key));
    } else if (['hegk', 'hegk3', 'fjhxin', 'stkxin'].includes(key) && m.slots.length) locks(false);
    else if (
      ['kdhxin', 'sthxin', 'tsys', 'tssl', 'tsgdzd', 'tsgd', 'tsbg'].includes(key) &&
      m.catchSide !== undefined
    ) {
      for (const it of m.list) {
        if (it.type !== 'cut') continue;
        const [left, top, right, bot] = B.bounds([it]);
        if (top < b - 0.01 || bot <= b + 0.01) continue;
        if (['tsgdzd', 'tsgd', 'tssl', 'tsbg'].includes(key)) {
          const side = 2 - m.catchSide;
          if ((left + right) / 2 < xs[side] || (left + right) / 2 > xs[side + 1]) continue;
          box(xs[side], b + m.dims[1] / 2, xs[side + 1], h);
        } else trace(it, true);
      }
    } else if (['scale', 'x', 'y'].includes(key) || key === 'slian') {
      xray = false;
      stroke.addPath(m.clip);
      used = true;
    } else {
      // Perturb one input. Compare Bezier anchors and handles in body coordinates; ignore
      // translations caused only by re-normalizing the bounding box (e.g. a taller tongue).
      const choices = B.options[key];
      try {
        const trial = key === 'gsbg' ? Math.min(p.gsbg, p.gsgd / 2) : p[key];
        const changed = B.sketch({
          ...p,
          [key]: choices ? (p[key] + 1) % choices.length : trial >= 0.1 ? trial - 0.1 : trial + 0.1,
        });
        const dx = changed.xs[0] - xs[0],
          dy = changed.ys[type === 0 ? 2 : 0] - a;
        const different = (pt, other) =>
          pt.some(
            ([x, y], k) =>
              Math.abs(other[k][0] - x - dx) > 0.00001 || Math.abs(other[k][1] - y - dy) > 0.00001,
          );
        const paths = changed.list.map((it) => ({ it, box: B.bounds([it]) }));
        for (const it of m.list) {
          const bounds = B.bounds([it]);
          const score = (q) =>
            q.box.reduce((acc, n, k) => acc + Math.abs(n - bounds[k] - (k % 2 ? dy : dx)), 0);
          const match = paths
            .filter((q) => q.it.type === it.type && q.it.ps.length === it.ps.length)
            .sort((a, b) => score(a) - score(b))[0];
          if (!match || score(match) > Math.max(5, m.w * 0.06)) {
            trace(it);
            continue;
          }
          const q = match.it;
          for (let i = 1; i < it.ps.length + Number(it.closed); i++) {
            const j = i % it.ps.length,
              p0 = it.ps[i - 1],
              p1 = it.ps[j];
            if (different(p0, q.ps[i - 1]) || different(p1, q.ps[j])) {
              stroke.moveTo(...p0[0]);
              stroke.bezierCurveTo(...p0[2], ...p1[1], ...p1[0]);
              used = true;
            }
          }
        }
      } catch (_) {
        /* An alternate style may be invalid at this box size. */
      }
    }
    // At full closure the lid covers the wing. Keep a screen-space locator
    // on the previous wing, projected from its actual hinge in sheet mm.
    if(conflict && key==='zsjg' && used){
      for(const {dust,sign} of m.lids)for(const side of [1,3]){
        if(!Number.isFinite(dust?.[side]))continue;
        pins.push([(xs[side]+Math.min(w,xs[side+1]))/2,dust[side]+sign*(p.hzkd2/2+p.zsjg)/2]);
      }
    }
    return { stroke, fill, used, xray, key, pins };
  }
  function highlight(c, m, mark, s, ghost = false) {
    if (!mark?.used) return;
    c.save();
    c.setLineDash([]);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (!ghost) {
      c.save();
      c.clip(m.clip, 'evenodd');
      c.fillStyle = mark.conflict ? 'rgba(255,120,15,.32)' : 'rgba(49,84,255,.20)';
      c.fill(mark.fill);
      c.restore();
    } else {
      c.setLineDash([4 / s, 3 / s]);
      c.globalAlpha = 0.74;
    }
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = (ghost ? 3.2 : 5) / s;
    c.stroke(mark.stroke);
    c.strokeStyle = mark.conflict ? '#da5106' : '#3746eb';
    c.lineWidth = (ghost ? 1.6 : 2.5) / s;
    c.stroke(mark.stroke);
    // Folded views draw pins in screen space after projection.
    if(mark.conflict && !ghost && c.canvas.isConnected)for(const [x,y] of mark.pins){
      const pin=new Path2D();
      pin.arc(x,y,7/s,0,Math.PI*2);
      c.lineWidth=3.5/s;
      c.strokeStyle='#fff';
      c.stroke(pin);
      c.lineWidth=1.75/s;
      c.strokeStyle='#da5106';
      c.stroke(pin);
    }
    c.restore();
  }
  Object.assign(B, { inspect, highlight });
})(globalThis.Box31);
