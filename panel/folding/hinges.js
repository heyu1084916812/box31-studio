(function (B) {
  'use strict';
  const pi = Math.PI,
    Q = pi / 2,
    X = [1, 0, 0],
    Y = [0, 1, 0],
    Z = [0, 0, 1];
  const mul = (a, k) => a.map((v) => v * k),
    add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    sub = (a, b) => add(a, b, -1);
  const blend = (a, b, t) => add(mul(a, Math.cos(t)), b, Math.sin(t));
  const ease = (x, l, r) => {
    const a = Math.max(0, Math.min(1, (x - l) / (r - l)));
    return a * a * (3 - 2 * a);
  };
  const pos = (f, x, y) => add(add(f.o, f.u, x), f.v, y);
  // Feed at the angle required by the aperture, then release the catch to
  // a right angle relative to its carrier. Keep both sides of the score joined.
  const springAngle = (feed, release) => Q + (feed - Q) * (1 - release);
  function flexCarrier(f, anchor, rim, extension) {
    const v = mul(f.v, 1 + extension / Math.abs(rim - anchor));
    const carrier = { ...f, v, o: add(f.o, sub(f.v, v), anchor) };
    const joint = { ...f, o: add(carrier.o, sub(v, f.v), rim) };
    return { carrier, joint };
  }
  const flat = { o: [0, 0, 0], u: X, v: Y, n: Z };
  function hinge(f, axis, at, a) {
    const h = { ...f };
    h[axis] = blend(f[axis], f.n, a);
    h.n = blend(f.n, f[axis], -a);
    h.o = add(f.o, sub(f[axis], h[axis]), at);
    return h;
  }
  // A flexible sheet can briefly slope in both local directions. Recompute the
  // plane from the actual tangents so visibility tests see the same plane as the UVs.
  function spanFrame(f, at, u) {
    const v = f.v,
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return { ...f, u, n: mul(n, 1 / Math.hypot(...n)), o: add(f.o, sub(f.u, u), at) };
  }
  B.folding = { pi, Q, X, Y, Z, mul, add, dot, sub, blend, ease, pos, flat, hinge, spanFrame,
    springAngle, flexCarrier };
})(globalThis.Box31);
