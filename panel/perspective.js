// One perspective pipeline for WebGL 2 and software-only Illustrator hosts.
(function (B) {
  'use strict';
  if (!B.raster && typeof require === 'function') {
    require('./renderer/mesh');
    require('./renderer/webgl');
    require('./renderer/software');
  }
  const { drawGPU, software } = B.raster;
  let fallback;
  B.renderPerspective = (...args) => {
    if (B.hasWebGL()) {
      fallback = null;
      return drawGPU(...args);
    }
    if (!fallback) fallback = software();
    return fallback(...args);
  };
})(globalThis.Box31);
