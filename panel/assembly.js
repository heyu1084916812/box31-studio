// Two independent blanks on one Illustrator artboard. Coordinates remain
// millimetres in the shared artwork atlas throughout folding and assembly.
(function (B) {
  'use strict';
  function assemblyNet(m) {
    const { kitStyle: variant, kitGauge: g, clearance, sheetGap, lidDrop, sleeveTab } = m.p;
    const style = B.kitBase[variant];
    const [L, W, H] = m.dims,
      margin = g + clearance,
      drop = variant === 6 ? H / 2 : variant === 7 ? H : lidDrop || H * 0.7;
    const outerL = L + 2 * (margin + (style === 0 ? g : 0)),
      outerW = W + 2 * margin,
      outerH = H + 2 * margin;
    const firstW = L + 2 * H,
      firstH = W + 2 * H;
    const secondW = style ? outerL : outerL + 2 * drop;
    const secondH =
      style === 0
        ? outerW + 2 * drop
        : style === 1
          ? 2 * (outerW + outerH) - g / 2 + sleeveTab
          : 2 * outerW + outerH + (variant === 5 ? m.p.flapDrop : 0);
    const h = Math.max(firstH, secondH),
      w = firstW + sheetGap + secondW,
      cy = h / 2;
    const sheets = [
      { name: '底托', x: 0, y: (h - firstH) / 2, w: firstW, h: firstH },
      {
        name: ['上盖', '外套', '书壳'][style],
        x: firstW + sheetGap,
        y: (h - secondH) / 2,
        w: secondW,
        h: secondH,
      },
    ];
    function path(sheet, type, points, tag = '') {
      m.list.push({
        type,
        tag,
        part: sheet.name,
        closed: type === 'cut',
        ps: points.map((q) => [q, q, q]),
      });
    }
    function tray(sheet, depth) {
      const l = sheet.x + depth,
        r = sheet.x + sheet.w - depth,
        a = sheet.y + depth,
        b = sheet.y + sheet.h - depth;
      const tab = Math.min(depth * 0.78, (b - a) / 2 - g),
        relief = g / 2,
        ends = [];
      const side = (dir) => {
        const x = dir < 0 ? l : r,
          inner = x - dir * g,
          border = [];
        const flap = (root, y, z, len, kind) => {
          const tip = root + dir * len,
            bevel = kind === 1 ? 0 : Math.min(len / 4, (z - y) / 5);
          border.push([root, y], [tip, y + bevel], [tip, z - bevel], [root, z]);
          path(
            sheet,
            'crease',
            [
              [root, y],
              [root, z],
            ],
            'walls',
          );
          ends.push({ root, tip, y, z, kind, dir });
        };
        flap(inner, sheet.y, a - relief, tab, 0);
        border.push([inner, a], [x, a]);
        flap(x, a + relief, b - relief, depth, 1);
        border.push([x, b], [inner, b]);
        flap(inner, b + relief, sheet.y + sheet.h, tab, 2);
        return border;
      };
      path(sheet, 'cut', [...side(-1), ...side(1).reverse()]);
      for (const y of [a, b])
        path(
          sheet,
          'crease',
          [
            [l + g, y],
            [r - g, y],
          ],
          'walls',
        );
      Object.assign(sheet, { l, r, a, b, ends, depth });
    }
    tray(sheets[0], H);
    const outer = sheets[1];
    if (!style) tray(outer, drop);
    else {
      const { x: l, y: a } = outer,
        r = l + outer.w,
        b = a + outer.h;
      const ys = [a, a + outerW, a + outerW + outerH, a + 2 * outerW + outerH];
      const border = [
        [l, a],
        [r, a],
      ];
      if (variant === 5) ys.push(b);
      if (style === 1) {
        const join = b - sleeveTab,
          bevel = Math.min(sleeveTab / 4, outerL / 6);
        ys.push(join, b);
        border.push([r, join], [r - bevel, b], [l + bevel, b], [l, join]);
      } else border.push([r, b], [l, b]);
      for (const y of ys.slice(1, -1))
        path(
          outer,
          'crease',
          [
            [l, y],
            [r, y],
          ],
          'wrap',
        );
      path(outer, 'cut', border);
      if (variant === 8) {
        const y = (ys[2] + ys[3]) / 2,
          rad = m.p.thumbRadius,
          handle = rad * 0.55228474983;
        // Two editable cubic quarters instead of a polygonal finger pull.
        m.list[m.list.length - 1].ps.push(
          [
            [l, y + rad],
            [l, y + rad],
            [l + handle, y + rad],
          ],
          [
            [l + rad, y],
            [l + rad, y + handle],
            [l + rad, y - handle],
          ],
          [
            [l, y - rad],
            [l + handle, y - rad],
            [l, y - rad],
          ],
        );
      }
      Object.assign(outer, { ys, l, r, a, b });
    }
    const { l, r, a, b } = sheets[0];
    Object.assign(m, {
      w,
      h,
      kit: { style, margin, sheets },
      xs: [l, r],
      ys: [a, b],
      center: [firstW / 2, cy, 0],
    });
    if (variant === 3 || variant === 4) {
      const { l, r, a, b, ys } = outer;
      B.insertWindow(m, [l + 3, (ys ? ys[2] : a) + 3, r - 3, (ys ? ys[3] : b) - 3], m.p.kitWinW, m.p.kitWinH);
    }
  }
  function assemblyPieces(m, t, { flat, hinge, put, ease, add, Q }) {
    const {
      kit: {
        style,
        sheets: [tray, outer],
        margin,
      },
      p: { kitGauge: g },
      center: [cx, cy],
      dims: [, , H],
    } = m;
    const turn = ease(t, 0, 0.2),
      shift = (f, x, y) => ({ ...f, o: add(f.o, [x, y, 0]) });
    const moveX = cx - (outer.x + outer.w / 2);
    function placeTray(s, lid) {
      const { l, r, a, b, depth, ends } = s;
      const base = hinge(flat, 'v', cy, (lid ? 1 : -1) * Q * turn);
      const lift = lid ? -(H / 2 + margin) * turn - (depth + g) * (turn - ease(t, 0.8, 1)) : (H / 2) * turn;
      const floor = shift(base, lid ? moveX * ease(t, 0.56, 0.8) : 0, lift);
      const piece = (f, x, y, u, v, name) => put(f, x, y, u, v, s.name + name);
      piece(floor, l, a, r, b, '面板');
      const walls = [];
      for (const sign of [-1, 1]) {
        const near = sign < 0,
          wall = hinge(floor, 'v', near ? a : b, -sign * Q * ease(t, 0.2, 0.34));
        walls.push(wall);
        piece(wall, l + g, near ? a - depth : b, r - g, near ? a : b + depth, near ? '前壁' : '后壁');
      }
      for (const { root, tip, y, z, kind, dir } of ends) {
        const end = kind === 1,
          parent = end ? floor : walls[kind / 2];
        const angle = end ? ease(t, 0.45, 0.56) : ease(t, 0.34, 0.45);
        piece(
          hinge(parent, 'u', root, -dir * Q * angle),
          Math.min(root, tip),
          y,
          Math.max(root, tip),
          z,
          (dir < 0 ? '左' : '右') + ['前耳', '端墙', '后耳'][kind],
        );
      }
    }
    placeTray(tray, false);
    if (style === 0) {
      placeTray(outer, true);
      return;
    }
    const { ys, l, r } = outer,
      mid = (ys[0] + ys[1]) / 2;
    const slide = style === 1 ? ease(t, 0.58, 1) : ease(t, 0.56, 0.74);
    let frame = shift(hinge(flat, 'v', mid, -Q * turn), moveX * slide, (cy + H / 2 + margin - mid) * turn);
    const names = style === 1 ? ['底板', '背板', '顶板', '前板', '粘口'] : ['底板', '书脊', '翻盖'];
    if (m.p.kitStyle === 5) names.push('磁吸前襟');
    for (let i = 0; i < names.length; i++) {
      if (i) {
        const fold =
          style === 1
            ? ease(t, 0.2, 0.56)
            : i === 1
              ? ease(t, 0.74, 0.87)
              : i === 3
                ? ease(t, 0.965, 1)
                : ease(t, 0.87, names.length === 4 ? 0.965 : 1);
        frame = hinge(frame, 'v', ys[i], -Q * fold);
      }
      put(frame, l, ys[i], r, ys[i + 1], outer.name + names[i]);
    }
  }
  function assemblyPhase(style, t) {
    if (t === 0) return '展开';
    if (t < 0.2) return '转正两片';
    if (t < 0.34) return '立前后壁';
    if (t < 0.45) return '收粘耳';
    if (t < 0.56) return '合端墙';
    if (t === 1) return '装配完成';
    if (style === 0) return t < 0.8 ? '上盖对位' : '落盖';
    if (style === 1) return t < 0.58 ? '外套就位' : '套入底托';
    return t < 0.74 ? '底板对位' : t < 0.87 ? '立书脊' : '合翻盖';
  }
  Object.assign(B, { assemblyNet, assemblyPieces, assemblyPhase });
})(globalThis.Box31);
