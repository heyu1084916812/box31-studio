window.Box31.ui.commands = function (app) {
  'use strict';
  const { $, B, host, notice, plan, session, view } = app;
  function menu(on) {
    $('menu').hidden = !on;
    $('export').setAttribute('aria-expanded', on);
  }
  $('export').onclick = () => menu($('menu').hidden);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#export')) menu(false);
  });
  window.onkeydown = (e) => {
    if ($('catalog').open || $('reference').open || $('guide').open) return;
    if (e.key === 'Escape') {
      if (app.finishes.cancelSelection()) return;
      menu(false);
      document.body.classList.remove('focus3d');
    }
    if (e.target.matches('input,select')) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z' || e.key === 'y') {
        e.preventDefault();
        $(e.key === 'y' || e.shiftKey ? 'redo' : 'undo').click();
      }
    }
  };
  async function save(kind) {
    try {
      if (session.dirty) app.render.paint();
      if (session.problem || !session.model) return;
      const name =
        (session.model.title || B.options.slian[session.params.slian]) + '_' + (session.model.printDims || session.model.dims).join('x') + '_' + kind;
      if (kind === '刀模') return await host.save(B.drawingSVG(session.model, plan), name + '.svg');
      if (!session.model.ready) return;
      let a;
      if (kind === '图稿') a = B.cropped(app.finishes.exportSheet());
      else {
        a = document.createElement('canvas');
        a.width = 2000;
        a.height = 2000;
        const shot = { ...view, ...B.fitFrame(session.model, a.width, a.height, view, session.progress) };
        B.folded(a.getContext('2d'), session.model, session.model.atlas, a.width, a.height, shot, session.progress, shot.z);
      }
      await host.save(a.toDataURL('image/png'), name + '.png');
    } catch (e) {
      notice(e.message);
    }
  }
  $('saveArt').onclick = () => save('图稿');
  $('save3D').onclick = () => save('折叠');
  $('saveSVG').onclick = () => save('刀模');
};
