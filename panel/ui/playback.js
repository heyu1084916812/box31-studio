window.Box31.ui.playback = function (app) {
  'use strict';
  const { $, B, notice, session, view } = app;
  let playing = false, anim = 0;
  $('angle').onchange = () => {
    const a = $('angle').value;
    app.viewport.takeOrbit();
    Object.assign(view, B.preset(a));
    if (a === 'tuck') view.yaw += session.model?.rig?.tuckYaw || 0;
    if (view.wide) session.fitKey = {};
    app.render.schedule();
  };
  $('seeLock').onclick = () => {
    if (session.dirty) app.render.paint();
    if (session.problem || !session.model?.ready) return;
    const lid = session.model.lids.find((q) => q.lock);
    if (!lid) return notice('当前参数没有匹配的插锁舌与开口。');
    stop();
    app.viewport.resetView();
    app.viewport.framing(false);
    Object.assign(view, B.preset(lid.sign < 0 ? 'iso' : 'under'));
    if (lid.side === 0) view.yaw = Math.PI - view.yaw;
    $('angle').value = 'custom';
    if (session.mode === 'flat') app.viewport.setMode(app.viewport.narrow ? 'fold' : 'both');
    scrub(0.82);
    app.fields.identify('csk', true);
  };
  $('checkBottom').onclick = () => {
    $('angle').value = $('checkBottom').dataset.angle;
    $('angle').onchange();
  };
  function scrub(v) {
    session.progress = Math.max(0, Math.min(1, v));
    $('progress').value = session.progress * 100;
    $('percent').textContent = Math.round(session.progress * 100) + '%';
    $('progress').style.setProperty('--progress', session.progress * 100 + '%');
    app.render.schedule();
  }
  function pause() {
    playing = false;
    app.icons.icon($('play'), 'play');
    $('play').title = '播放折叠';
    $('play').setAttribute('aria-label', '播放折叠');
  }
  function stop() {
    pause();
    app.viewport.takeOrbit();
  }
  let last = 0;
  function run() {
    if (anim) return;
    last = performance.now();
    function tick(now) {
      const dt = Math.max(0, Math.min(70, now - last));
      last = now;
      if (playing) {
        const detailed =
          !!session.model.rig || !!session.model.kit || session.model.catchSide !== undefined || session.model.p.slian === 0 || session.model.lids.some((q) => q.lock);
        scrub(session.progress + dt / (detailed ? 7400 : 4800));
        if (session.progress >= 1) pause();
      }
      if (session.spinning) {
        view.yaw += dt * 0.00055;
        $('angle').value = 'custom';
        app.render.schedule();
      }
      anim = playing || session.spinning ? requestAnimationFrame(tick) : 0;
    }
    anim = requestAnimationFrame(tick);
  }
  $('play').onclick = () => {
    if (playing) return pause();
    if (session.progress >= 1) {
      if (!view.wide && view.z === 1 && !view.x && !view.y) app.viewport.framing(true);
      scrub(0);
    }
    playing = true;
    app.icons.icon($('play'), 'pause');
    $('play').title = '暂停';
    $('play').setAttribute('aria-label', '暂停');
    run();
  };
  $('spin').onclick = () => {
    $('spin').setAttribute('aria-pressed', (session.spinning = !session.spinning));
    run();
  };
  $('progress').oninput = (e) => {
    pause();
    scrub(+e.target.value / 100);
  };
  $('unfold').onclick = () => {
    pause();
    app.viewport.framing(true);
    scrub(0);
  };
  $('closeBox').onclick = () => {
    pause();
    if (view.wide) app.viewport.framing(false);
    scrub(1);
  };
  return {
    scrub,
    stop,
  };
};
