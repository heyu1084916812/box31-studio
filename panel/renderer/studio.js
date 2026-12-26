(function (B) {
  'use strict';
  const { pi, add, dot, sub } = B.folding;
  function floorGrid(c, m, W, H, f) {
    const { worldCam: cam, worldDown: down, worldRight: right, distance, s, cx, cy, px, py, radius } = f;
    // Only the connected preview draws a grid. Keep the paper and exported
    // image independent of the surrounding panel's appearance.
    const dark = c.canvas.ownerDocument?.documentElement.dataset.theme === 'dark';
    const sky = dark ? '#282c32' : '#fafbfd';
    const y = f.ground;
    const spacing = Math.pow(2, Math.round(Math.log2(radius / 115))) * 20;
    const fade = c.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, sky);
    fade.addColorStop(1, dark ? '#32373e' : '#eef2f7');
    c.fillStyle = fade;
    c.fillRect(0, 0, W, H);
    const horizon = cy - py + (f.focal * cam[1]) / (down[1] || 1e-7);
    const plane = y - distance * cam[1] + (py / s) * down[1];
    if (Math.abs(plane) < 0.001) return;
    // Homogeneous clipping keeps lines finite even when the camera is level.
    const span = spacing * 130;
    const project = (x, z) => {
      const w = 1 - dot([x, y, z], cam) / distance;
      return [
        (cx - px) * w + px + s * (x * right[0] + z * right[2]),
        (cy - py) * w + py + s * dot([x, y, z], down),
        w,
      ];
    };
    const line = (a, b) => {
      if (a[2] < 0.08 && b[2] < 0.08) return;
      if (a[2] < 0.08) a = add(a, sub(b, a), (0.08 - a[2]) / (b[2] - a[2]));
      if (b[2] < 0.08) b = add(b, sub(a, b), (0.08 - b[2]) / (a[2] - b[2]));
      c.moveTo(a[0] / a[2], a[1] / a[2]);
      c.lineTo(b[0] / b[2], b[1] / b[2]);
    };
    for (const major of [false, true]) {
      c.beginPath();
      for (let i = -130; i <= 130; i++) {
        if ((i % 5 === 0) !== major) continue;
        const d = i * spacing;
        line(project(-span, d), project(span, d));
        line(project(d, -span), project(d, span));
      }
      c.lineWidth = major ? 1 : 0.68;
      c.strokeStyle = dark ? (major ? '#525c68' : '#404851') : (major ? '#b5c4d8' : '#d3dce9');
      c.stroke();
    }
    if (Math.abs(horizon) < 4 * H) {
      const side = Math.sign(plane);
      const fog = c.createLinearGradient(0, horizon, 0, horizon + side * H * 0.82);
      fog.addColorStop(0, sky);
      fog.addColorStop(0.24, sky);
      fog.addColorStop(1, sky+'00');
      c.fillStyle = fog;
      c.fillRect(0, 0, W, H);
      c.fillStyle = dark ? '#444b55' : '#dbe2ee';
      c.fillRect(0, horizon, W, 1);
    }
  }
  // Union opaque projections before softening, so overlapping flaps cast
  // one shadow. Keep the mask bounded even for high-resolution PNG exports.
  let shadowMask;
  function castShadow(c, W, H, frame) {
    const { ground, distance, worldCam, worldDown, py, s, cast, project, cx, cy } = frame;
    if (ground <= distance * worldCam[1] - py * worldDown[1] / s) return;
    const scale = Math.min(1, 1200 / Math.max(W, H));
    if (!shadowMask) shadowMask = document.createElement('canvas');
    const w = Math.ceil(W * scale), h = Math.ceil(H * scale);
    if (shadowMask.width !== w || shadowMask.height !== h) {
      shadowMask.width = w;
      shadowMask.height = h;
    }
    const mask = shadowMask.getContext('2d');
    mask.setTransform(w/W, 0, 0, h/H, 0, 0);
    mask.clearRect(0, 0, W, H);
    mask.fillStyle = '#142137';
    for (const contours of frame.silhouettes) {
      mask.beginPath();
      for (const path of contours) {
        let start = true;
        for (const q of path) {
          const [x,y,d] = project(cast(q));
          if (d <= 0.001) continue;
          if (start) mask.moveTo(cx + x/d, cy + y/d);
          else mask.lineTo(cx + x/d, cy + y/d);
          start = false;
        }
        mask.closePath();
      }
      mask.fill('evenodd');
    }
    c.save();
    const size = Math.max(1, s * frame.radius * c.getTransform().a);
    for (const [spread, alpha] of [[.001+.058*frame.softness,.13],[.0006+.009*frame.softness,.115]]) {
      c.filter = 'blur(' + Math.min(100,Math.max(.25, spread * size)) + 'px)';
      c.globalAlpha = alpha * frame.turn * frame.power;
      c.drawImage(shadowMask, 0, 0, W, H);
    }
    c.restore();
  }
  function compass(c,W,H,f) {
    if(W<160||H<135)return;
    c.save();
    c.translate(W-48,49);
    c.fillStyle=c.canvas.ownerDocument?.documentElement.dataset.theme==='dark' ? '#21252bda' : 'rgba(255,255,255,.84)';
    c.beginPath();c.arc(0,0,40,0,2*pi);c.fill();
    const axes=[[1,0,0],[0,-1,0],[0,0,1]].map((v,i)=>({
      x:dot(v,f.worldRight)*28,y:dot(v,f.worldDown)*28,z:dot(v,f.worldCam),
      name:'XYZ'[i],color:['#d44547','#188457','#2860db'][i]
    })).sort((a,b)=>a.z-b.z);
    c.lineCap='round';c.textAlign='center';c.textBaseline='middle';c.font='bold 10px Arial';
    for(const {x,y,color,z,name} of axes){
      c.globalAlpha=z<-.2?.62:1;
      c.strokeStyle=c.fillStyle=color;
      c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke();
      c.beginPath();c.arc(x,y,8,0,2*pi);c.fill();
      c.fillStyle='white';c.fillText(name,x,y+.5);
    }
    c.restore();
  }
  Object.assign(B.folding, { floorGrid, castShadow, compass });
})(globalThis.Box31);
