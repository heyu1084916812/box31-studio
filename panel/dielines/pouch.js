(function (B) {
  'use strict';
  const { add, contour, crease } = B.nets;
  function pouch(m) {
    const {
      bagW: W,
      bagH: H,
      pouchStyle,
      seal: k,
      bagRadius: r,
      tear: e,
      doubleCut: F,
      zipper,
      zipY,
      zipW,
      hang,
      holeY,
    } = m.p;
    if (pouchStyle===5) {
      const fin = m.p.finWidth, start = W/2+fin, w=2*(W+fin);
      contour(m,[[0,0],[w,0],[w,H],[0,H]]);
      for (const x of [start,start+W]) crease(m,x,0,x,H);
      for (const x of [fin,w-fin]) add(m,'seal',[[x,0],[x,H]],false,'fin');
      for (const y of [k,H-k]) add(m,'seal',[[0,y],[w,y]],false,'seal');
      Object.assign(m,{w,h:H,xs:[start,start+W],ys:[0,H],center:[w/2,H/2,0],dims:[W,0,H],
        pouch:{fin,sheets:[[0,0,w,H]],notches:[],gap:0,gusset:0}});
      return;
    }
    const side = pouchStyle===4;
    const joined = pouchStyle === 1 || pouchStyle === 2,
      gusset = pouchStyle === 2 ? m.p.gusset : 0;
    const gap = joined || side ? 0 : F * 2,
      w = joined ? W : 2 * W + gap,
      h = joined ? 2 * (H + gusset) : H;
    const sheets = joined || side
      ? [[0, 0, w, h]]
      : [
          [0, 0, W, H],
          [W + gap, 0, w, H],
        ];
    const d = Math.min(2, k / 2),
      notches = [];
    for (const [x, y, right, bottom] of sheets) {
      const heights = e ? (joined ? [e, h - e] : [e]) : [];
      const notch = (at, dir, ys) =>
        ys.flatMap((y) => {
          notches.push([at, y, dir]);
          return [
            [at, y - dir * d],
            [at - dir * d, y],
            [at, y + dir * d],
          ];
        });
      contour(m, [
        [x, y, r],
        [right, y, r],
        ...notch(right, 1, heights),
        [right, bottom, r],
        [x, bottom, r],
        ...notch(x, -1, heights.reverse()),
      ]);
      // Two separate films are sealed on three edges with an open mouth.
      // On a folded web the two end seals coincide at the mouth after folding.
      const top = side || joined || pouchStyle === 3 ? y + k : y;
      add(
        m,
        'seal',
        [
          [x + k, top],
          [x + k, bottom - k],
          [right - k, bottom - k],
          [right - k, top],
        ],
        side || joined || pouchStyle === 3,
        'seal',
      );
    }
    if (side) crease(m,W,0,W,H);
    if (joined) crease(m, 0, H, W, H);
    if (gusset) for (const y of [H + gusset, H + 2 * gusset]) crease(m, 0, y, W, y);
    for (let i = 0; i < 2; i++) {
      const x = i && !joined ? W + gap : 0,
        y = (value) => (i && joined ? h - value : value);
      if (zipper)
        for (const pos of [zipY, zipY + zipW])
          add(
            m,
            'seal',
            [
              [x + k, y(pos)],
              [x + W - k, y(pos)],
            ],
            false,
            'zip',
          );
      if (hang) {
        const cx = x + W / 2,
          top = holeY,
          ctrl = 3 * 0.5522847498307936;
        const hole = add(m, 'cut', [], true, 'hole');
        // Map handles as well as anchors through the bottom fold so both cuts register.
        function point(dx, dy, ix = 0, iy = 0, ox = 0, oy = 0) {
          const at = (u, v) => [cx + dx + u, y(top + dy + v)];
          hole.ps.push([at(0, 0), at(ix, iy), at(ox, oy)]);
        }
        if (hang === 2) {
          point(-13, 3, -ctrl, 0);
          point(-3, 3, 0, 0, 0, -ctrl);
          point(0, 0, -ctrl, 0, ctrl, 0);
          point(3, 3, 0, -ctrl);
          point(13, 3, 0, 0, ctrl, 0);
          point(16, 6, 0, -ctrl, 0, ctrl);
          point(13, 9, ctrl, 0);
          point(-13, 9, 0, 0, -ctrl, 0);
          point(-16, 6, 0, ctrl, 0, -ctrl);
        } else {
          point(3, 3, 0, -ctrl, 0, ctrl);
          point(0, 6, ctrl, 0, -ctrl, 0);
          point(-3, 3, 0, ctrl, 0, -ctrl);
          point(0, 0, -ctrl, 0, ctrl, 0);
        }
        m.slots.push(hole);
      }
    }
    Object.assign(m, {
      w,
      h,
      xs: [0, W],
      ys: [0, H],
      pouch: { side, joined, gusset, sheets, notches, gap },
      center: [W / 2, H / 2, 0],
      dims: [W, 0, H],
    });
  }
  Object.assign(B.nets, { pouch });
})(globalThis.Box31);
