window.Box31.ui.gestures = function (app) {
  'use strict';
  const { $, B, plan, session, view } = app;
  for (const id of ['plan', 'model']) {
    const el = $(id);
    let drag = null;
    el.onpointerdown = (e) => {
      const dolly = id === 'model' && e.altKey && e.button === 2;
      if (drag || (!dolly && e.button !== 0 && e.button !== 1)) return;
      if (id === 'model') app.viewport.takeOrbit();
      const area = el.getBoundingClientRect();
      e.preventDefault();
      const hit=id==='plan' && !e.button && app.drawing.measureHit(e);
      if(hit){
        const input=app.drawing.focusMeasure(hit.key);
        if(!input)return;
        drag={pointer:e.pointerId,measure:input,base:Number(input.value),vertical:hit.vertical,
          x:e.clientX,y:e.clientY,scale:plan.s};
        el.setPointerCapture(e.pointerId);
        return;
      }
      el.focus({ preventScroll: true });
      drag = {
        pointer: e.pointerId,
        dolly,
        ax: e.clientX - area.left - area.width / 2,
        ay: e.clientY - area.top - area.height / 2,
        x: e.clientX,
        y: e.clientY,
        pan: e.button === 1 || e.shiftKey || id === 'plan',
      };
      if(id==='model'&&!dolly&&!drag.pan&&!app.viewport.space&&!app.viewport.objectMode)
        drag.anchor={yaw:view.yaw,pitch:view.pitch,x:e.clientX,y:e.clientY};
      const leftPlan=id==='plan' && !session.held && !session.problem && session.model?.ready && !e.button && !e.shiftKey;
      if (leftPlan && app.finishes.beginSelection(e, el, area, drag)) {
        drag = null;
        return;
      }
      if (!app.finishes.marquee && id==='plan' && !session.held && !session.problem && session.model?.shift && !e.button && !e.shiftKey) {
        const ctx=el.getContext('2d');
        ctx.save();
        ctx.resetTransform();
        const hit=ctx.isPointInPath(new Path2D(B.path(session.model.windowCut)),
          (e.clientX-area.left-plan.tx)/plan.s,(e.clientY-area.top-plan.ty)/plan.s);
        ctx.restore();
        if(hit) drag.opening={ x:e.clientX,y:e.clientY,shift:session.model.shift,range:session.model.windowRange };
      }
      el.setPointerCapture(e.pointerId);
      el.style.cursor = dolly ? 'zoom-in' : drag.pan ? 'grabbing' : 'move';
    };
    el.onpointermove = (e) => {
      if(!drag && id==='plan'){
        const hit=app.drawing.measureHit(e);
        el.style.cursor=hit?(hit.vertical?'ns-resize':'ew-resize'):'';
        el.title=hit?'点击编辑，拖动调整尺寸':'';
      }
      if (!drag || drag.pointer !== e.pointerId) return;
      if(drag.measure){
        const input=drag.measure, delta=drag.vertical?e.clientY-drag.y:e.clientX-drag.x;
        if(!drag.moved && Math.abs(delta)<3)return;
        drag.moved=true;
        const step=+input.step;
        const value=drag.base+Math.round(delta/drag.scale/step)*step;
        input.value=B.fmt(Math.min(+input.max,Math.max(+input.min,value)));
        input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      if(id==='plan' && app.finishes.marquee){
        app.finishes.moveSelection(e, el);
        app.render.schedule();
      } else if (drag.opening) {
        const {x,y,shift,range}=drag.opening;
        const deltas=[e.clientX-x,e.clientY-y];
        for (const [i,key] of ['windowX','windowY'].entries()) {
          const val=Math.min(range[i][1],Math.max(range[i][0],Math.round((shift[i]+deltas[i]/plan.s)*10)/10));
          if(session.params[key]===val) continue;
          if (!drag.recorded) app.history.checkpoint();
          drag.recorded=true;
          session.params[key]=val;
          $('opt-'+key).value=B.fmt(val);
          app.render.refresh();
        }
      } else if(drag.anchor) app.viewport.orbitFromStart(drag,e);
      else if (drag.dolly)
        app.viewport.zoom(view, Math.exp((e.clientX - drag.x + drag.y - e.clientY) * 0.008), drag.ax, drag.ay);
      else app.viewport.move(id, e.clientX - drag.x, e.clientY - drag.y, drag.pan);
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    el.onlostpointercapture =
      el.onpointerup =
      el.onpointercancel =
        (e) => {
          if (drag?.pointer !== e.pointerId) return;
          if(drag.anchor){
            if(e.type==='pointerup' && (e.clientX!==drag.x||e.clientY!==drag.y)) app.viewport.orbitFromStart(drag,e);
            $('orbitReadout').hidden=true;
          }
          if(id==='plan') app.finishes.endSelection(e, el, drag);
          drag = null;
          el.style.cursor = '';
        };
    el.oncontextmenu = (e) => {
      if (id === 'model' && (e.altKey || drag?.dolly)) e.preventDefault();
    };
    el.onauxclick = (e) => {
      if (e.button === 1) e.preventDefault();
    };
    el.onwheel = (e) => {
      e.preventDefault();
      const box = el.getBoundingClientRect(),
        unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.height : 1;
      app.viewport.zoom(
        id === 'plan' ? plan : view,
        Math.exp(-e.deltaY * unit * 0.0015),
        e.clientX - box.left - box.width / 2,
        e.clientY - box.top - box.height / 2,
      );
    };
    el.onkeydown = (e) => {
      if (id === 'model' && e.code === 'KeyF' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat) $('frameAll').click();
        return;
      }
      const vec = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[
        e.key
      ];
      if (vec) {
        e.preventDefault();
        app.viewport.move(id, ...vec, e.shiftKey);
      }
    };
  }
};
