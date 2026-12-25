// A session belongs to one workbench. Controllers keep their own transient state.
(function (B) {
  'use strict';
  B.ui = {};
  B.ui.createSession = function () {
    const $ = id => document.getElementById(id);
    const all = selector => Array.from(document.querySelectorAll(selector));
    const session = {
      params: { ...B.defaults, slian: 1, autoSize: true },
      model: null,
      problem: '',
      held: false,
      conflictKey: '',
      mode: 'both',
      progress: 1,
      fitKey: null,
      spinning: false,
      dirty: true,
    };
    const art = { patches: {}, documentId:'', enabled: true, sample: true, image: null, x: 0, y: 0, scale: 100, fit: 'fill' };
    const plan = { x: 0, y: 0, z: 1, lines: true, dims: true, bleed: 0 };
    const view = {
      ...B.preset('product'), lens:Number($('lens').value), grid:true, axes:true,
      position:[0,0,0], pivot:false, objectYaw:0, objectPitch:0, panX:0, panY:0, wide:false, z:1, x:0, y:0,
    };
    let toastTimer;
    function notice(text) {
      $('toast').textContent = text;
      $('toast').hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => ($('toast').hidden = true), 4200);
    }
    return { B, $, all, host: window.BoxHost, session, art, plan, view, notice };
  };
})(window.Box31);
