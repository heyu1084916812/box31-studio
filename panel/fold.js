// Hinge hierarchy in millimetres. Each piece retains its own original UV coordinates.
(function (B) {
  'use strict';
  // Browser scripts are declared in index.html. Node geometry tests load this entry directly.
  if (!B.folding && typeof require === 'function') {
    require('./folding/hinges');
    require('./folding/tube');
    require('./folding/band');
    require('./folding/carton');
    require('./folding/wrap');
    require('./folding/pouch');
    require('./folding/mailer');
    require('./folding/tuck');
    require('./folding/pieces');
    require('./folding/phases');
    require('./renderer/pose');
    require('./renderer/camera');
    require('./renderer/studio');
  }
  const { pi, pos, ordered, camera, floorGrid, castShadow, compass, pieces,
    stage, foldPhase, preset, fitFrame } = B.folding;
  function folded(c, m, atlas, W, H, view, t, zoom = 1, mark = null) {
    const frame = camera(m, W, H, view, t, zoom);
    const { faces, turn, toScreen, facing } = frame;
    if (view.grid && c.canvas.isConnected) floorGrid(c, m, W, H, frame);
    const sorted = faces[0]?.uv
      ? m.pouch && m.windowCut
        ? [...faces.filter((f) => facing(f) < 0), ...faces.filter((f) => facing(f) >= 0)]
        : faces
      : ordered(faces, facing);
    if (turn > 0 && frame.power) castShadow(c, W, H, frame);
    B.renderPerspective(c, m, atlas, W, H, frame, sorted, mark, t);
    if(view.axes && c.canvas.isConnected) compass(c,W,H,frame);
    if (view.pivot && c.canvas.isConnected) {
      const [x, y] = toScreen(frame.center);
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.arc(0, 0, 7, 0, 2 * pi);
      c.moveTo(-12, 0);
      c.lineTo(12, 0);
      c.moveTo(0, -12);
      c.lineTo(0, 12);
      c.strokeStyle = 'white';
      c.lineWidth = 3.8;
      c.stroke();
      c.strokeStyle = '#2356e7';
      c.lineWidth = 1.6;
      c.stroke();
      c.restore();
    }
    if (mark?.pins.length) {
      for (const [x, y] of mark.pins) {
        const owner = faces.find(({ rect: [l, b, w, h] }) => x >= l && x <= l + w && y >= b && y <= b + h);
        if (!owner) continue;
        const [px, py] = toScreen(pos(owner, x, y));
        c.save();
        c.beginPath();
        c.arc(px, py, 6, 0, pi * 2);
        c.strokeStyle = 'white';
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = mark.conflict ? '#da5106' : '#3746eb';
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
    }
  }
  Object.assign(B, { pieces, folded, stage, foldPhase, camera, preset, fitFrame });
})(globalThis.Box31);
