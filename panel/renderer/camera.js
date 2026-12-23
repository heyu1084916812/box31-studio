(function (B) {
  'use strict';
  const { pi, Q, Y, mul, add, dot, sub, blend, ease, pose, body } = B.folding;
  // Matched upper and lower viewing directions with the same perspective camera.
  const productPitch = pi / 6;
  const productYaw = Math.asin(Math.tan(productPitch));
  const views = {
    product: [pi / 6, pi / 8],
    iso: [productYaw, productPitch],
    under: [productYaw, -productPitch],
    tuck: [-.35 * pi, .11 * pi],
    front: [0, 0],
    side: [Q, 0],
    back: [pi, 0],
    top: [0, Q],
    bottom: [0, -Q],
  };
  function preset(name) {
    const [yaw, pitch] = views[name] || views.iso;
    return { yaw, pitch };
  }
  // One metric camera for the whole timeline. Fit a fixed lens to the shorter
  // viewport dimension, so switching between a narrow dock and full screen cannot
  // change perspective. Zoom magnifies the image plane, never one axis or face.
  function camera(m, W, H, view, t, zoom = 1) {
    const { center, radius, reach } = body(m),
      { faces, points, silhouettes } = pose(m, t);
    const { yaw, pitch: el } = view,
      turn = ease(t, 0, 0.53);
    const worldRight = [Math.cos(yaw), 0, -Math.sin(yaw)],
      normal = [Math.sin(yaw), 0, Math.cos(yaw)];
    const worldDown = blend(Y, normal, el),
      worldCam = blend(normal, Y, -el);
    // Express the world camera and lights in the object's local coordinates.
    // The pivot is the final product centre, invariant for every fold pose.
    const oy = view.objectYaw || 0,
      ox = view.objectPitch || 0;
    const local = ([x, y, z]) => {
      const v = y * Math.cos(ox) + z * Math.sin(ox),
        d = z * Math.cos(ox) - y * Math.sin(ox);
      return [x * Math.cos(oy) - d * Math.sin(oy), v, x * Math.sin(oy) + d * Math.cos(oy)];
    };
    const right = local(worldRight),
      down = local(worldDown),
      cam = local(worldCam);
    // Same image scale at the pivot for every lens. The short side of the
    // film gate is 24 mm. Keep the whole unfolding sweep in front of the eye.
    const span = Math.min(W, H);
    const gate = span / (2 * Math.tan((35 * pi) / 360));
    const scale = (0.42 * span) / radius;
    const safe = (view.wide ? 2.35 : 1.12) * reach;
    const base = Math.max(gate / scale, safe);
    const framing = (m.rig||m.flex||m.pillow||m.bandForm) && !view.wide ? scale : gate / base;
    const focal = view.lens ? span * view.lens / 24 : framing * base;
    const distance = view.lens ? Math.max(focal / framing, safe) : base;
    const s = (focal / distance) * zoom;
    const cx = W / 2 + (view.x || 0),
      cy = H / 2 + (view.y || 0);
    // Truck the eye and the target together. Lens shifts used by fitFrame
    // are separate, so a fitted shot remains exact for the full sweep.
    const px = view.panX || 0,
      py = view.panY || 0;
    const displacement = local(view.position || [0, 0, 0]);
    const eye = sub(add(add(mul(cam, distance), right, -px / s), down, -py / s), displacement);
    const project = (q) => {
      const p = add(sub(q, center), displacement),
        w = 1 - dot(p, cam) / distance;
      return [dot(p, right) * s + px * (1 - w), dot(p, down) * s + py * (1 - w), w];
    };
    const toScreen = (q) => {
      const [x, y, w] = project(q);
      return [cx + x / w, cy + y / w];
    };
    // For a perspective eye the sign depends on the plane's position as well
    // as its normal. The BSP walk and both sides of the paper use the same test.
    const facing = (f) => dot(f.n, sub(eye, sub(f.o, center))) / distance;
    const lamp = ((view.lamp || 0) * pi) / 180;
    const axis = local([Math.cos(lamp), 0.32, Math.sin(lamp)]),
      up = local(Y);
    // World Y increases downwards. Only rotating the object or lamp changes
    // diffuse light. The eye belongs in the specular half-vector alone.
    const az = lamp - pi / 4, altitude = (view.elevation ?? 52) * pi / 180;
    const worldLight = [Math.sin(az)*Math.cos(altitude), -Math.sin(altitude), Math.cos(az)*Math.cos(altitude)];
    const light = local(worldLight);
    const power=view.keyPower??1, softness=view.softness??.4;
    const ambient=view.ambient??.7, fill=view.fillLight??.25, rim=view.rimLight??.15;
    const second=(a,h)=>local([Math.sin(a)*Math.cos(h),-Math.sin(h),Math.cos(a)*Math.cos(h)]);
    const bounce=second(az+pi*.53,.42), kicker=second(az+pi*.93,.31);
    const spread=.48+1.3*softness;
    const bisector = add(light, mul(eye, 1 / Math.hypot(...eye)));
    const half = mul(bisector, 1 / Math.max(1e-8, Math.hypot(...bisector)));
    const originY = dot(sub(center, displacement), up);
    let ground = -Infinity;
    for (const q of points) ground = Math.max(ground, dot(q, up) - originY);
    const cast = (q) => add(q, light, (ground + originY - dot(q, up)) / worldLight[1]);
    const reflection = (p, n) => {
      const offset = sub(p, center),
        ray = sub(eye, offset);
      const reflected = sub(mul(n, 2 * dot(n, ray)), ray);
      const len = Math.hypot(...ray);
      return [
        dot(reflected, axis) / len + (0.26 * dot(offset, axis)) / radius,
        dot(reflected, up) / len + (0.2 * dot(offset, up)) / radius,
      ];
    };
    const shade = (f, front) => {
      const side=front>0?1:-1;
      const sun=dot(f.n,light)*side;
      const edge=1-Math.min(1,Math.abs(sun));
      const secondary=fill*Math.max(0,dot(f.n,bounce)*side)*.235+
        rim*Math.max(0,dot(f.n,kicker)*side)*(.14+.44*edge*edge);
      // Widen the terminator with the angular size of the key. The other
      // lights stay fixed in world space when only the camera orbits.
      const direct=power*(.18+.19*sun*(1.2-.5*softness));
      const dark=.715-.45*ambient-direct-secondary;
      return Math.min(.85,Math.max(-.14,dark))*(.18+.82*turn);
    };
    return {
      faces,
      points,
      center,
      radius,
      turn,
      power, softness, spread,
      intensity: (view.intensity ?? 1)*(.78*power+.22*ambient/.7),
      right,
      worldRight,
      worldDown,
      worldCam,
      worldLight, light, half, ground, cast, silhouettes, eye,
      texture: view.texture ?? 1, roughness: view.roughness ?? .34, relief: view.relief ?? 1,
      reflection,
      focal: focal * zoom,
      px,
      py,
      down,
      cam,
      s,
      toScreen,
      project,
      cx,
      cy,
      distance,
      facing,
      shade,
    };
  }
  // Explicit fit only. Sample the sweep once at playback start or on request;
  // neither folding nor orbiting calls this from the frame loop. PNG uses one pose.
  function fitFrame(m, W, H, view, t) {
    const sweep = t === undefined,
      wide = sweep || !!view.wide,
      v = { ...view, wide, x: 0, y: 0, panX:0, panY:0, position:[0,0,0] };
    let l = Infinity,
      r = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (let i = 0; i <= (sweep ? 32 : 0); i++) {
      const f = camera(m, W, H, v, sweep ? i / 32 : t);
      for (const q of f.points) {
        const [x, y] = f.toScreen(q);
        l = Math.min(l, x);
        r = Math.max(r, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const z = 0.86 * Math.min(W / Math.max(0.01, r - l), H / Math.max(0.01, bottom - top));
    return { wide, z, panX:0,panY:0,position:[0,0,0],x: ((W - l - r) * z) / 2, y: ((H - top - bottom) * z) / 2 };
  }
  Object.assign(B.folding, { camera, preset, fitFrame });
})(globalThis.Box31);
