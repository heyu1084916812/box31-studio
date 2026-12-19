// Independent blanks on one Illustrator artboard. Coordinates remain
// millimetres in the shared artwork atlas throughout folding and assembly.
(function (B) {
  'use strict';
  function assemblyNet(m) {
    const { kitStyle: variant, kitGauge: g, clearance, sheetGap, lidDrop, sleeveTab } = m.p;
    const style = B.kitBase[variant];
    const [L, W, H] = m.dims,
      margin = g + clearance,
      drop = [6,14].includes(variant) ? H / 2 : variant === 7 ? H : lidDrop || H * 0.7;
    const collar = variant === 14, single = variant === 11;
    const wall = collar ? H / 2 : H;
    const outerL = collar ? L : variant === 10 ? m.p.beltWidth : L + 2 * (margin + (style === 0 ? g : 0)),
      outerW = collar ? W : W + 2 * margin,
      outerH = H + 2 * margin;
    const firstW = L + 2 * wall,
      firstH = W + 2 * wall;
    const secondW = style ? outerL : outerL + 2 * drop;
    const secondH = single ? 0 : style === 3 ? 2*(outerW+outerH)-m.p.doorGap :
      style === 0
        ? outerW + 2 * drop
        : style === 1
          ? 2 * (outerW + outerH) - g / 2 + sleeveTab
          : 2 * outerW + outerH + (variant === 5 ? m.p.flapDrop : 0);
    const h = Math.max(firstH, secondH),
      mainW = single ? firstW : firstW + sheetGap + secondW,
      cy = h / 2;
    const sheets = [
      { name: '底托', x: 0, y: (h - firstH) / 2, w: firstW, h: firstH },
      {
        name: B.kitParts(variant)[1],
        x: firstW + sheetGap,
        y: (h - secondH) / 2,
        w: secondW,
        h: secondH,
      },
    ];
    if (single) sheets.pop();
    let w = mainW;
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
      const border = [...side(-1), ...side(1).reverse()];
      // Two opposed semicircular bites in the lid end walls.
      if (variant === 15 && sheet === sheets[1]) {
        for (const dir of [-1,1]) {
          const x = dir < 0 ? sheet.x : sheet.x + sheet.w;
          const i = border.findIndex(([u,v]) => u===x && v===(dir<0 ? a+relief : b-relief));
          const rad = m.p.thumbRadius;
          border.splice(i+1, 0, ...Array.from({length:33}, (_,j) => {
            const angle = Math.PI*j/32;
            return [x-dir*rad*Math.sin(angle), cy+dir*rad*Math.cos(angle)];
          }));
        }
      }
      path(sheet, 'cut', border);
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
    tray(sheets[0], wall);
    const outer = sheets[1];
    if (!style) tray(outer, drop);
    else if (style === 3) {
      const {x:l, y:a, w, h} = outer, r = l+w, b = a+h;
      const leaf = (outerW - m.p.doorGap)/2;
      const ys = [a, a+leaf, a+leaf+outerH, b-leaf-outerH, b-leaf, b];
      path(outer,'cut',[[l,a],[r,a],[r,b],[l,b]]);
      for (const y of ys.slice(1,-1)) path(outer,'crease',[[l,y],[r,y]],'doors');
      Object.assign(outer,{ys,l,r,a,b});
    } else if (!single) {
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
    if (collar) {
      const length = L-2*(margin+g), width = W-2*margin;
      const x = w+sheetGap, y = cy - (wall + m.p.collarRise - g)/2;
      const xs = [x,x+length,x+length+width,x+2*length+width,x+2*(length+width)-g];
      const join=xs[4], end=join+sleeveTab, bottom=h-y;
      xs.push(end);
      const strip = {name:'围条',x,y,w:end-x,h:bottom-y,xs,length,width};
      sheets.push(strip);
      path(strip,'cut',[[x,y],[join,y],[end,y+g],[end,bottom-g],[join,bottom],[x,bottom]]);
      for (const u of xs.slice(1,-1)) path(strip,'crease',[[u,y],[u,bottom]],'collar');
      w = end;
    }
    if (variant === 12 || variant === 13) {
      const hole = (sheet,x,y,rx,ry) => {
        path(sheet,'cut',[[x+rx,y],[x,y+ry],[x-rx,y],[x,y-ry]],'hole');
        const it = m.list[m.list.length-1];
        if (variant===12) {
          const k = rx*0.55228474983;
          for (const [i,[dx,dy]] of [[0,k],[-k,0],[0,-k],[k,0]].entries()) {
            const [[u,v]] = it.ps[i];
            it.ps[i] = [[u,v],[u-dx,v-dy],[u+dx,v+dy]];
          }
        } else it.ps = [[x-rx,y-ry],[x+rx,y-ry],[x+rx,y+ry],[x-rx,y+ry]].map(q=>[q,q,q]);
        m.slots.push(it);
      };
      if (variant===12) {
        // The lid folds in the opposite direction. Through holes meet in
        // the assembled walls, including the vertical seating allowance.
        for (const [i,s] of sheets.entries()) for (const sign of [-1,1])
          for (const side of [-1,1]) {
            const inset = (drop-margin)/2;
            const d = i ? inset+margin : H-inset;
            hole(s,s.x+s.w/2+side*L/4,cy+sign*((s.b-s.a)/2+d),m.p.cordD/2,m.p.cordD/2);
          }
      } else {
        const {ys} = outer;
        for (const y of [ys[0]+outerW*.12,ys[3]-outerW*.12])
          hole(outer,outer.x+outer.w/2,y,m.p.tieWidth/2,1);
      }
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
    if ([3,4,16].includes(variant)) {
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
    const moveX = outer ? cx - (outer.x + outer.w / 2) : 0;
    function placeTray(s, lid) {
      const { l, r, a, b, depth, ends } = s;
      const base = hinge(flat, 'v', cy, (lid ? 1 : -1) * Q * turn);
      const collar = m.p.kitStyle === 14;
      const lift = lid ? -(H/2 + (collar ? g/2 : margin))*turn -
        (depth + g + (collar ? H : 0))*(turn-ease(t,.8,1)) : (H/2)*turn;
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
    if (!outer) return;
    if (style === 3) {
      const {ys,l,r} = outer;
      const base = shift(hinge(flat,'v',cy,-Q*turn), moveX*ease(t,.56,.73),(H/2+margin)*turn);
      put(base,l,ys[2],r,ys[3],'双门底板');
      for (const dir of [-1,1]) {
        const i = dir < 0 ? 1 : 3;
        const wall = hinge(base,'v',ys[dir<0 ? 2 : 3],-dir*Q*ease(t,.73,.86));
        put(wall,l,ys[i],r,ys[i+1],'双门侧墙');
        const door = hinge(wall,'v',ys[dir<0 ? 1 : 4],-dir*Q*ease(t,.86,1));
        put(door,l,ys[i+dir],r,ys[i+dir+1],dir<0?'前门':'后门');
      }
      return;
    }
    if (m.kit.sheets[2]) {
      const {xs,y,h,width,length} = m.kit.sheets[2];
      const dx = (cx-length/2-xs[0])*ease(t,.46,.68);
      const dy = (H/2-g-h/2)*turn - H*(turn-ease(t,.68,.8));
      let side = { ...flat, o:[dx,dy,width*turn/2] };
      for (let i=0;i<5;i++) {
        if (i) side = hinge(side,'u',xs[i],-Q*ease(t,.2,.46));
        put(side,xs[i],y,xs[i+1],y+h,'围条'+['前','右','后','左','粘口'][i]);
      }
    }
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
    if (t < 0.2) return style===4 ? '转正底托' : '转正纸板';
    if (t < 0.34) return '立前后壁';
    if (t < 0.45) return '收粘耳';
    if (t < 0.56) return '合端墙';
    if (t === 1) return '装配完成';
    if (style === 4) return '托盘成型';
    if (style === 3) return t<.73 ? '底板对位' : t<.86 ? '立侧墙' : '合双门';
    if (style === 0) return t < 0.8 ? '上盖对位' : '落盖';
    if (style === 1) return t < 0.58 ? '外套就位' : '套入底托';
    return t < 0.74 ? '底板对位' : t < 0.87 ? '立书脊' : '合翻盖';
  }
  Object.assign(B, { assemblyNet, assemblyPieces, assemblyPhase });
})(globalThis.Box31);
