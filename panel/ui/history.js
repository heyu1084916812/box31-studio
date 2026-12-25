window.Box31.ui.history = function (app) {
  'use strict';
  const { $, B, notice, session } = app;
  const history = [], future = [];
  function checkpoint(geometry = true, editable = false) {
    if (geometry) app.sync.changedDie();
    const before = { ...session.params }, redo = editable && future.slice();
    history.push(before);
    const oldest = history.length > 70 && history.shift();
    future.length = 0;
    buttons();
    if (editable) return () => {
      // Only discard the open edit. Never undo another action on blur.
      if (history[history.length - 1] !== before) return null;
      history.pop();
      if (oldest) history.unshift(oldest);
      future.splice(0, future.length, ...redo);
      buttons();
      return before;
    };
  }
  function buttons() {
    $('undo').disabled = !history.length;
    $('redo').disabled = !future.length;
  }
  function applyParameters(next, record = true, reset = false) {
    const geometry = B.dieChanged(session.params, next),
      switched = B.currentStyle(session.params) !== B.currentStyle(next);
    if (record) checkpoint(geometry);
    else if (geometry) app.sync.changedDie();
    const old = session.params;
    session.params = next;
    if (switched || reset) {
      app.playback.stop();
      app.viewport.resetView();
      app.viewport.resetPlan();
    }
    app.sidebar.rebuildSidebar(switched || reset);
    if (switched) app.finishes.pick('');
    if (switched && B.currentStyle(session.params).sheet) app.playback.scrub(1);
    if (old.kdhxin !== session.params.kdhxin && session.params.slian === 2 && session.params.zzhd2 >= 0.8 && [3, 4].includes(session.params.hegk3))
      notice('厚板吊孔已改用可闭合的右盖方向。');
    // During a conflict the cached model belongs to the last valid edit.
    // Revalidate the rebuilt controls even when only the surface changed.
    if (geometry || session.dirty || session.problem || !session.model ||
        old.fillLevel !== session.params.fillLevel || old.windowFilm !== session.params.windowFilm) app.render.refresh();
    else {
      // Tint/finish changes reuse the uploaded sheet and keep AI capture bound.
      const { model, params } = session;
      const seal = model.p.seal;
      model.p = { ...params };
      if (model.plate && model.pouch) {
        Object.assign(model.p, { bagW:model.dims[0], bagH:model.dims[2], seal, hang:0, zipper:0 });
      } else if (model.pouch?.fin) {
        Object.assign(model.p, { zipper:0, hang:0, tear:0, bagRadius:0 });
      }
      model.stock = B.stockOf(params);
      app.render.schedule();
    }
  }
  function travel(src, dst) {
    if (!src.length) return;
    dst.push(session.params);
    applyParameters(src.pop(), false);
    buttons();
  }
  $('undo').onclick = () => travel(history, future);
  $('redo').onclick = () => travel(future, history);
  $('reset').onclick = () => {
    // Reset the editable structure, not a different stock/dimension group or the artwork.
    const {sizePins,sized}=session.params;
    const next = { ...session.params, customWindow:null, sizePins:{...sizePins}, sized:{...sized}, autoSize:true },
      stock = B.stockOf(session.params);
    delete next.sized[B.dimensionKeys(next.slian,next)[0]];
    for (const input of document.querySelectorAll('aside [id^="opt-"]')) {
      const key = input.id.slice(4);
      if (key in B.defaults) next[key] = B.defaults[key];
      delete next.sizePins[key];
    }
    for (const suffix of ['Stock', 'Finish', 'Grain'])
      next[stock.key + suffix] = B.defaults[stock.key + suffix];
    const current=B.currentStyle(session.params);
    if (current.sheet) B.resetPlate(next,current);
    if (session.params.slian===9 || session.params.slian===10) next[B.styleKeys[session.params.slian]]=-1;
    applyParameters(B.selectStyle(next, B.currentStyle(session.params)), true, true);
  };
  return {
    clear() { history.length=future.length=0; buttons(); },
    checkpoint,
    buttons,
    applyParameters,
  };
};
