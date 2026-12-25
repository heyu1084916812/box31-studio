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
    if (document.querySelector('dialog[open]')) return;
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
      if ($('export').disabled || session.problem || !session.model) return;
      const name = B.exportName(session.model, kind, plan);
      if (kind === '刀模') {
        const model=session.model;
        const options=await app.validation.outputOptions(model,'导出 SVG');
        if(options)await host.save(B.drawingSVG(model,options), name + '.svg');
        return;
      }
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
